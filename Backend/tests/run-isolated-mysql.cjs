const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { rehearseMigration } = require('./phase6-migration.cjs');

const backend = path.resolve(__dirname, '..');
const windows = process.platform === 'win32';
const bin = path.resolve(process.env.MYSQL_BIN_DIR ||
  (windows ? path.join(process.env.ProgramFiles || process.env['ProgramW6432'] || '', 'MySQL/MySQL Server 8.0/bin') : '/usr/bin'));
const mysqlTool = name => name === 'mysqld' && process.env.MYSQL_SERVER_BIN
  ? path.resolve(process.env.MYSQL_SERVER_BIN)
  : path.join(bin, name + (windows ? '.exe' : ''));
const node = process.execPath;
const prisma = 'node_modules/prisma/build/index.js';
const secret = () => randomBytes(32).toString('hex');

async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

async function waitFor(probe, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await probe()) return;
    await delay(150);
  }
  throw new Error(label + ' did not become available');
}

function command(file, args, options = {}) {
  const result = spawnSync(file, args, {
    cwd: backend, windowsHide: true, encoding: 'utf8', timeout: 120000, ...options,
  });
  if (result.status !== 0) {
    throw new Error((result.error || result.stderr || path.basename(file) + ' exited with ' + result.status).toString());
  }
  return result.stdout;
}

async function stop(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

async function main() {
  for (const tool of ['mysqld', 'mysql', 'mysqladmin', 'mysqldump']) {
    assert.ok(fs.existsSync(mysqlTool(tool)), 'Set MYSQL_BIN_DIR to the MySQL 8 bin directory');
  }
  assert.ok(fs.existsSync(path.join(backend, 'dist/server.js')), 'Run npm run build first');

  const scratch = fs.mkdtempSync(path.join(backend, '.mysql-test-'));
  const rootPassword = secret();
  const dbPassword = secret();
  const mysqlPort = await freePort();
  assert.notEqual(mysqlPort, 3306);
  const apiPort = await freePort();
  const schemaName = 'bookstore_test_' + randomBytes(6).toString('hex');
  const freshSchema = schemaName + '_fresh';
  const checkpoints = ['inventory', 'orders', 'sessions', 'failed', 'restored'];
  const env = {
    ...process.env, NODE_ENV: 'production', JWT_SECRET: secret(), PORT: String(apiPort),
    DATABASE_URL: `mysql://bookstore_test:${dbPassword}@127.0.0.1:${mysqlPort}/${schemaName}?connect_timeout=2&socket_timeout=4`,
    TEST_BASE_URL: `http://127.0.0.1:${apiPort}/api`,
    TEST_ISOLATED_MYSQL: '1',
    TEST_MYSQL_CLIENT: mysqlTool('mysql'),
    UPLOAD_DIRECTORY: path.join(scratch, 'uploads'),
    TEST_API_LOG: path.join(scratch, 'api.stderr'),
    RATE_LIMIT_LOGIN: '250', RATE_LIMIT_REGISTER: '250', RATE_LIMIT_CONTACT: '250',
    JWT_CUSTOMER_TTL_SECONDS: '86400', JWT_ADMIN_TTL_SECONDS: '3600',
    TRUSTED_PROXY_CIDRS: '',
    CLIENT_URL: 'https://bookstore.allowed.test,https://second.allowed.test',
    RESEND_API_KEY: '',
    PASSWORD_RESET_FROM: '',
  };
  const dbArgs = ['--no-defaults', '--basedir=' + (process.env.MYSQL_BASE_DIR || path.dirname(bin)), '--datadir=' + path.join(scratch, 'data')];
  const errorLog = path.join(scratch, 'mysql.log');
  const initFile = path.join(scratch, 'init.sql');
  const mysqlArgs = ['--no-defaults', '--protocol=TCP', '--host=127.0.0.1', '--port=' + mysqlPort, '--connect-timeout=1'];
  const mysql = (sql, user = 'bookstore_test', password = dbPassword) =>
    command(mysqlTool('mysql'), [...mysqlArgs, '--user=' + user, '--batch', '--skip-column-names', schemaName], {
      input: sql, env: { ...process.env, MYSQL_PWD: password },
    }).trim();
  const request = route => fetch(env.TEST_BASE_URL + route, { signal: AbortSignal.timeout(8000) });
  let mysqld;
  let api;

  async function shutdownMysql() {
    if (!mysqld?.pid || mysqld.exitCode !== null || mysqld.signalCode !== null) return;
    const exited = once(mysqld, 'exit');
    command(mysqlTool('mysqladmin'), [...mysqlArgs, '--user=root', 'shutdown'], {
      env: { ...process.env, MYSQL_PWD: rootPassword },
    });
    await Promise.race([exited, delay(5000, undefined, { ref: false })]);
    await stop(mysqld);
  }

  try {
    command(mysqlTool('mysqld'), [...dbArgs, '--initialize-insecure', '--log-error=' + errorLog]);
    fs.writeFileSync(initFile, [
      `ALTER USER 'root'@'localhost' IDENTIFIED BY '${rootPassword}';`,
      `CREATE DATABASE ${schemaName};`,
      `CREATE DATABASE ${freshSchema};`,
      `CREATE USER 'bookstore_test'@'127.0.0.1' IDENTIFIED BY '${dbPassword}';`,
      `GRANT ALL ON ${schemaName}.* TO 'bookstore_test'@'127.0.0.1';`,
      `GRANT ALL ON ${freshSchema}.* TO 'bookstore_test'@'127.0.0.1';`,
      ...checkpoints.flatMap(checkpoint => [
        `CREATE DATABASE ${schemaName}_${checkpoint};`,
        `GRANT ALL ON ${schemaName}_${checkpoint}.* TO 'bookstore_test'@'127.0.0.1';`,
      ]),
      "GRANT SELECT ON performance_schema.* TO 'bookstore_test'@'127.0.0.1';",
    ].join('\n') + '\n', { mode: 0o600 });
    mysqld = spawn(mysqlTool('mysqld'), [
      ...dbArgs, '--bind-address=127.0.0.1', '--port=' + mysqlPort, '--mysqlx=OFF',
      '--performance-schema=ON', '--skip-log-bin', '--log-error=' + errorLog, '--init-file=' + initFile,
    ], { windowsHide: true, stdio: 'ignore' });
    mysqld.on('error', error => console.error(error.message));
    await waitFor(() => {
      if (mysqld.exitCode !== null) throw new Error('Isolated MySQL exited during startup');
      try { return mysql('SELECT 1;') === '1'; } catch { return false; }
    }, 'isolated MySQL');
    fs.unlinkSync(initFile);
    console.log('MySQL', mysql('SELECT VERSION();'));

    const freshUrl = new URL(env.DATABASE_URL);
    freshUrl.pathname = '/' + freshSchema;
    const freshEnv = { ...env, DATABASE_URL: freshUrl.href };
    command(node, [prisma, 'migrate', 'deploy'], { env: freshEnv });
    command(node, ['scripts/verify-db-checkpoint.cjs', 'current'], { env: freshEnv });
    assert.equal(mysql(`SELECT COUNT(*) FROM ${freshSchema}._prisma_migrations WHERE finished_at IS NOT NULL;`), '5');
    console.log('Phase 5 TC11: empty database applied 5 migrations and matches Prisma schema');

    const baseline = '20261124000000_baseline';
    mysql(fs.readFileSync(path.join(backend, 'prisma/migrations', baseline, 'migration.sql'), 'utf8'));
    const legacyHash = require('bcrypt').hashSync(randomBytes(20).toString('hex'), 10);
    mysql(`
      INSERT INTO categories (name, slug, updatedAt) VALUES ('Legacy inventory', 'legacy-inventory', NOW(3));
      INSERT INTO books (title, slug, author, price, stock, categoryId, updatedAt)
      VALUES ('Legacy book', 'legacy-book', 'Test', 100, 50, LAST_INSERT_ID(), NOW(3));
      INSERT INTO users (email, password, name, updatedAt)
      VALUES ('legacy-migration@example.test', '${legacyHash}', 'Legacy customer', NOW(3));
      SET @legacy_user = LAST_INSERT_ID();
      INSERT INTO carts (userId, updatedAt) VALUES (@legacy_user, NOW(3));
      INSERT INTO cart_items (cartId, bookId, quantity, updatedAt)
      VALUES (LAST_INSERT_ID(), (SELECT id FROM books WHERE slug = 'legacy-book'), 3, NOW(3));
      INSERT INTO orders
        (orderCode, clientRequestId, userId, recipientName, recipientPhone, shippingAddress,
         paymentMethod, paymentStatus, totalPrice, updatedAt)
      VALUES ('LEGACY-PAID', 'legacy-key', @legacy_user, 'Legacy customer', '0900000000',
              'Legacy address', 'VNPAY', 'PAID', 100.125, NOW(3));
      SET @legacy_order = LAST_INSERT_ID();
      INSERT INTO order_items (orderId, bookId, quantity, price)
      VALUES (@legacy_order, (SELECT id FROM books WHERE slug = 'legacy-book'), 1, 100.125);
      INSERT INTO order_status_history (orderId, toStatus, changedByRole)
      VALUES (@legacy_order, 'PENDING', 'CUSTOMER');
    `);
    assert.equal(mysql("SELECT stock FROM books WHERE slug = 'legacy-book';"), '50');
    command(node, ['scripts/verify-db-checkpoint.cjs', 'baseline'], { env });
    rehearseMigration({ backend, checkpoints, schemaName, mysqlArgs, mysqlTool, env, dbPassword, legacyHash, command, prisma });
    command(node, [prisma, 'migrate', 'resolve', '--applied', baseline], { env });
    command(node, [prisma, 'migrate', 'deploy'], { env });
    command(node, [prisma, 'migrate', 'status'], { env });
    assert.equal(mysql("SELECT stock, stockVersion FROM books WHERE slug = 'legacy-book';"), '50\t0');
    assert.equal(mysql(`SELECT o.clientRequestId, o.paymentMethod, o.paymentStatus, o.requestHash,
      o.totalPrice, o.totalPriceExact, i.price, i.priceExact
      FROM orders o JOIN order_items i ON i.orderId = o.id WHERE o.orderCode = 'LEGACY-PAID';`),
    'legacy-key\tVNPAY\tPAID\tNULL\t100.125\tNULL\t100.125\tNULL');
    assert.equal(mysql("SELECT password, lockedAt FROM users WHERE email='legacy-migration@example.test';"), legacyHash + '\tNULL');
    assert.equal(mysql('SELECT quantity FROM cart_items;'), '3');
    assert.equal(mysql('SELECT toStatus FROM order_status_history;'), 'PENDING');
    assert.equal(mysql('SELECT COUNT(*) FROM auth_sessions;'), '0');
    command(node, ['scripts/verify-db-checkpoint.cjs', 'current'], { env });
    console.log('Phase 5 TC12–TC15/TC34: 5 recorded migrations; password hash, cart quantity 3, stock 50, order history and VNPAY PAID 100.125 retained; no drift');

    command(node, ['--import', 'tsx', 'src/data/seed.ts'], { env });
    assert.equal(mysql('SELECT COUNT(*) FROM users;'), '1');
    const example = fs.readdirSync(path.join(backend, 'upload/covers')).find(name => name.endsWith('.svg'));
    assert.ok(example);
    fs.mkdirSync(path.join(env.UPLOAD_DIRECTORY, 'covers'), { recursive: true });
    fs.copyFileSync(path.join(backend, 'upload/covers', example), path.join(env.UPLOAD_DIRECTORY, 'covers', example));
    env.TEST_LEGACY_COVER = '/uploads/covers/' + example;
    const logFd = fs.openSync(env.TEST_API_LOG, 'w');
    try {
      api = spawn(node, ['dist/server.js'], { cwd: backend, env, windowsHide: true, stdio: ['ignore', 'ignore', logFd] });
    } finally {
      fs.closeSync(logFd);
    }
    api.on('error', error => console.error(error.message));
    await waitFor(() => request('/health').then(response => response.status === 200, () => false), 'compiled Backend');
    const customer = { email: 'orders-regression@example.test', name: 'Order Regression', password: secret() };
    const registration = await fetch(env.TEST_BASE_URL + '/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(customer),
      signal: AbortSignal.timeout(8000),
    });
    assert.equal(registration.status, 201);
    const { data: { token: probeToken } } = await registration.json();
    Object.assign(env, {
      TEST_CONFIRM: '1', TEST_EMAIL: customer.email, TEST_PASSWORD: customer.password,
      TEST_BOOK_ID: mysql("SELECT id FROM books WHERE slug = 'legacy-book';"),
    });
    command(node, [
      '--test', '--test-concurrency=1', 'tests/inventory.integration.test.cjs', 'tests/orders.integration.test.cjs',
      'tests/phase3.integration.test.cjs',
      'tests/security.integration.test.cjs',
      'tests/phase5.integration.test.cjs',
      'tests/phase6.integration.test.cjs',
      'tests/password-reset.integration.test.cjs',
    ], { env, stdio: 'inherit' });
    if (env.TEST_BROWSER === '1') {
      command(node, ['--test', '../Frontend/tests/phase3.browser.cjs'], { env, stdio: 'inherit' });
    }

    await shutdownMysql();
    const offline = await request('/ready');
    assert.equal(offline.status, 503);
    assert.deepEqual(await offline.json(), { status: 'NOT_READY', message: 'Database unavailable' });
    assert.equal((await request('/health')).status, 200);
    for (const [route, headers] of [['/books', {}], ['/auth/me', { Authorization: 'Bearer ' + probeToken }]]) {
      const response = await fetch(env.TEST_BASE_URL + route, { headers, signal: AbortSignal.timeout(8000) });
      assert.equal(response.status, 503);
      const error = await response.json();
      assert.equal(error.code, 'DATABASE_UNAVAILABLE');
      assert.ok(error.requestId);
      assert.deepEqual(Object.keys(error).sort(), ['code', 'message', 'requestId', 'success']);
    }
    console.log('Phase 4 TC29 outage: public catalog and protected profile returned a sanitized 503');
    console.log('TC12 outage regression: /ready 503, /health 200');
  } catch (error) {
    throw new Error(error.message.replaceAll(rootPassword, '[redacted]').replaceAll(dbPassword, '[redacted]'));
  } finally {
    await stop(api);
    try {
      await shutdownMysql();
    } catch {
      await stop(mysqld);
    }
    const resolved = fs.realpathSync(scratch);
    assert.equal(path.dirname(resolved), fs.realpathSync(backend));
    assert.ok(path.basename(resolved).startsWith('.mysql-test-'));
    fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
