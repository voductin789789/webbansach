const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { after, before, describe, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { PrismaClient } = require('@prisma/client');

const secret = () => randomBytes(32).toString('hex');
const adminAccount = { email: 'inventory-admin@example.test', name: 'Inventory Admin', password: secret() };
const adminEnv = {
  ADMIN_EMAIL: adminAccount.email, ADMIN_NAME: adminAccount.name, ADMIN_PASSWORD: adminAccount.password,
};
let prisma;
let categoryId;
let admin;
let customerA;
let customerB;

async function api(route, { method = 'GET', token, body } = {}) {
  const response = await fetch(process.env.TEST_BASE_URL + route, {
    method, signal: AbortSignal.timeout(10000),
    headers: {
      // This suite runs synchronous subprocess checks between API calls.
      // Use a fresh connection after those checks can outlast server keep-alive.
      Connection: 'close',
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function run(args, overrides) {
  const result = spawnSync(process.execPath, args, {
    env: { ...process.env, ...overrides }, encoding: 'utf8', windowsHide: true, timeout: 10000,
  });
  if (result.error) throw result.error;
  return result;
}

function mysql(sql) {
  const url = new URL(process.env.DATABASE_URL);
  // MySQL does not support trigger DDL through Prisma's prepared statements.
  const result = spawnSync(process.env.TEST_MYSQL_CLIENT, [
    '--no-defaults', '--protocol=TCP', '--host=127.0.0.1', '--port=' + url.port,
    '--user=' + url.username, url.pathname.slice(1),
  ], {
    input: sql, env: { ...process.env, MYSQL_PWD: url.password },
    encoding: 'utf8', windowsHide: true, timeout: 10000,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
}

async function login(account, role) {
  const { status, body } = await api('/auth/login', { method: 'POST', body: account });
  assert.equal(status, 200);
  assert.equal(body.data.user.role, role);
  return body.data.token;
}

async function register(label) {
  const account = { email: `inventory-${label}@example.test`, password: secret(), name: 'Inventory Customer' };
  const result = await api('/auth/register', { method: 'POST', body: account });
  assert.equal(result.status, 201);
  return { account, token: result.body.data.token };
}

const inventory = id => prisma.book.findUniqueOrThrow({ where: { id }, select: { stock: true, stockVersion: true } });
const create = fields => api('/books', {
  method: 'POST', token: admin,
  body: { title: 'Inventory ' + randomUUID(), author: 'Test', price: 100, categoryId, ...fields },
});
const update = (id, body) => api('/books/' + id, { method: 'PUT', token: admin, body });
const orderInput = items => ({
  clientRequestId: randomUUID(), recipientName: 'Inventory Customer', recipientPhone: '0900000000',
  shippingAddress: 'Test shipping address', paymentMethod: 'COD',
  items: items.map(item => ({ expectedUnitPrice: 100, ...item })),
});
const buy = (token, body) => api('/orders', { method: 'POST', token, body });

async function book(fields) {
  const result = await create(fields);
  assert.equal(result.status, 201);
  return result.body.data;
}

describe('Inventory and Phase 1 regressions on isolated MySQL', {
  skip: process.env.TEST_ISOLATED_MYSQL !== '1' && 'Run npm run test:mysql',
}, () => {
  before(async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(url.port && url.port !== '3306');
    assert.match(url.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);
    assert.match(process.env.TEST_BASE_URL, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
    prisma = new PrismaClient();
    const provision = run(['--import', 'tsx', 'scripts/create-admin.ts'], adminEnv);
    assert.equal(provision.status, 0, provision.stderr);
    admin = await login(adminAccount, 'ADMIN');
    customerA = await register('a');
    customerB = await register('b');
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: 'legacy-inventory' } });
    categoryId = category.id;
  });

  after(async () => prisma?.$disconnect());

  test('TC01 create without stock defaults to 0', async () => {
    const created = await book();
    assert.equal(created.stock, 0);
    assert.deepEqual(await inventory(created.id), { stock: 0, stockVersion: 0 });
  });

  test('TC02 title-only update preserves stock and other fields', async () => {
    const created = await book({ stock: 50, description: 'original description' });
    const updateResult = await update(created.id, { title: 'Updated title' });
    assert.equal(updateResult.status, 200);
    assert.equal(updateResult.body.data.title, 'Updated title');
    assert.equal(updateResult.body.data.price, created.price);
    assert.equal(updateResult.body.data.description, created.description);
    assert.deepEqual(await inventory(created.id), { stock: 50, stockVersion: 0 });
  });

  test('TC03 price-only update preserves stock', async () => {
    const created = await book({ stock: 25 });
    const updateResult = await update(created.id, { price: 145 });
    assert.equal(updateResult.status, 200);
    assert.equal(updateResult.body.data.price, 145);
    assert.deepEqual(await inventory(created.id), { stock: 25, stockVersion: 0 });
  });

  test('TC04 explicit zero succeeds with a version and requires a version', async () => {
    const created = await book({ stock: 5 });
    assert.equal((await update(created.id, { stock: 0 })).status, 400);
    const updateResult = await update(created.id, { stock: 0, stockVersion: created.stockVersion });
    assert.equal(updateResult.status, 200);
    assert.deepEqual(await inventory(created.id), { stock: 0, stockVersion: 1 });
  });

  test('TC05 negative stock is rejected on create and update', async () => {
    const created = await book({ stock: 6 });
    assert.equal((await create({ stock: -1 })).status, 400);
    assert.equal((await update(created.id, { stock: -1, stockVersion: 0 })).status, 400);
    assert.deepEqual(await inventory(created.id), { stock: 6, stockVersion: 0 });
  });

  test('TC06 fractional, invalid, and out-of-range stock are rejected', async () => {
    const created = await book({ stock: 6 });
    assert.equal((await create({ stock: 1.5 })).status, 400);
    for (const stock of [1.5, '1.5', 'bad', ' ', '', null, true, [], 2147483648]) {
      assert.equal((await update(created.id, { stock, stockVersion: 0 })).status, 400, JSON.stringify(stock));
    }
    assert.deepEqual(await inventory(created.id), { stock: 6, stockVersion: 0 });
  });

  test('TC07 metadata saved from an open Admin form preserves the Customer purchase', async t => {
    const created = await book({ stock: 50 });
    const snapshot = (await api('/books/' + created.id)).body.data;
    assert.equal(snapshot.stock, 50);
    assert.equal((await buy(customerA.token, orderInput([{ bookId: created.id, quantity: 5 }]))).status, 201);
    assert.equal((await inventory(created.id)).stock, 45);
    const saved = await update(snapshot.id, { title: 'Admin title after order' });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.data.title, 'Admin title after order');
    assert.deepEqual(await inventory(created.id), { stock: 45, stockVersion: 1 });
    t.diagnostic('stock opening form 50 → after purchase 45 → after title save 45');
  });

  test('TC08 stale inventory edit returns 409, including after stock returns to the original count', async t => {
    const created = await book({ stock: 50 });
    const snapshot = (await api('/books/' + created.id)).body.data;
    const purchase = await buy(customerA.token, orderInput([{ bookId: created.id, quantity: 5 }]));
    assert.equal(purchase.status, 201);
    const stale = { title: 'Must not be saved', stock: 55, stockVersion: snapshot.stockVersion };
    assert.equal((await update(created.id, stale)).status, 409);
    assert.deepEqual(await inventory(created.id), { stock: 45, stockVersion: 1 });
    assert.equal((await api('/books/' + created.id)).body.data.title, created.title);
    const cancel = await api('/orders/' + purchase.body.data.id + '/status', {
      method: 'PATCH', token: admin, body: { status: 'CANCELLED' },
    });
    assert.equal(cancel.status, 200);
    assert.deepEqual(await inventory(created.id), { stock: 50, stockVersion: 2 });
    assert.equal((await update(created.id, stale)).status, 409);
    const refreshed = await update(created.id, { stock: 55, stockVersion: 2 });
    assert.equal(refreshed.status, 200);
    assert.deepEqual(await inventory(created.id), { stock: 55, stockVersion: 3 });
    t.diagnostic('stock 50 → purchase 45 → stale save 409 (45) → cancellation 50 → stale save 409 → fresh save 55');
  });

  test('TC09 two Customer requests wait on the same MySQL inventory lock and cannot oversell', async t => {
    const created = await book({ stock: 7 });
    const orderA = orderInput([{ bookId: created.id, quantity: 5 }]);
    const orderB = orderInput([{ bookId: created.id, quantity: 5 }]);
    const locked = Promise.withResolvers();
    const blocker = prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM books WHERE id = ${created.id} FOR UPDATE`;
      locked.resolve();
      for (let attempt = 0; attempt < 60; attempt++) {
        const [query] = await tx.$queryRaw`
          SELECT COUNT(DISTINCT waits.REQUESTING_ENGINE_TRANSACTION_ID) AS waiting
          FROM performance_schema.data_lock_waits AS waits
          JOIN performance_schema.data_locks AS locks
            ON locks.ENGINE_LOCK_ID = waits.REQUESTING_ENGINE_LOCK_ID
          WHERE locks.OBJECT_SCHEMA = DATABASE() AND locks.OBJECT_NAME = 'books'
            AND locks.LOCK_TYPE = 'RECORD'
        `;
        if (Number(query.waiting) >= 2) return;
        await delay(50);
      }
      assert.fail('Both HTTP requests must reach the MySQL row lock before release');
    }, { timeout: 8000 });
    await Promise.race([locked.promise, blocker]);
    const [results] = await Promise.all([
      Promise.all([buy(customerA.token, orderA), buy(customerB.token, orderB)]),
      blocker,
    ]);
    assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
    assert.deepEqual(await inventory(created.id), { stock: 2, stockVersion: 1 });
    const orders = await prisma.order.findMany({
      where: { clientRequestId: { in: [orderA.clientRequestId, orderB.clientRequestId] } }, include: { items: true },
    });
    assert.equal(orders.length, 1);
    assert.equal(orders[0].items.length, 1);
    assert.equal(orders[0].items[0].quantity, 5);
    t.diagnostic(`two confirmed row-lock waiters; HTTP ${results.map(result => result.status).join('/')}; stock 7 → 2; one order for 5`);
  });

  test('TC10 order, order items, and inventory commit together', async () => {
    const [first, second] = await Promise.all([book({ stock: 10, price: 150 }), book({ stock: 8, price: 200 })]);
    const input = orderInput([{ bookId: first.id, quantity: 2, expectedUnitPrice: 150 }, { bookId: second.id, quantity: 3, expectedUnitPrice: 200 }]);
    assert.equal((await buy(customerB.token, input)).status, 201);
    const order = await prisma.order.findFirstOrThrow({
      where: { clientRequestId: input.clientRequestId }, include: { items: true, statusHistory: true },
    });
    assert.equal(order.totalPrice, 900);
    assert.deepEqual(order.items.map(({ bookId, quantity, price }) => ({ bookId, quantity, price }))
      .sort((a, b) => a.bookId - b.bookId), [
      { bookId: first.id, quantity: 2, price: 150 }, { bookId: second.id, quantity: 3, price: 200 },
    ].sort((a, b) => a.bookId - b.bookId));
    assert.deepEqual(order.statusHistory.map(event => event.toStatus), ['PENDING']);
    assert.deepEqual(await inventory(first.id), { stock: 8, stockVersion: 1 });
    assert.deepEqual(await inventory(second.id), { stock: 5, stockVersion: 1 });
  });

  test('TC11 order item insert failure rolls back order and inventory writes', async t => {
    const [first, second] = await Promise.all([book({ stock: 9 }), book({ stock: 4 })]);
    const input = orderInput([{ bookId: first.id, quantity: 2 }, { bookId: second.id, quantity: 1 }]);
    const counts = await Promise.all([prisma.order.count(), prisma.orderItem.count(), prisma.orderStatusHistory.count()]);
    mysql(`
      CREATE TRIGGER phase2_reject_order_item BEFORE INSERT ON order_items
      FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'inventory integration rollback test';
    `);
    try {
      assert.equal((await buy(customerA.token, input)).status, 500);
    } finally {
      mysql('DROP TRIGGER phase2_reject_order_item;');
    }
    assert.deepEqual(await inventory(first.id), { stock: 9, stockVersion: 0 });
    assert.deepEqual(await inventory(second.id), { stock: 4, stockVersion: 0 });
    assert.deepEqual(await Promise.all([prisma.order.count(), prisma.orderItem.count(), prisma.orderStatusHistory.count()]), counts);
    t.diagnostic('forced order item insert failure; stock 9/4 → 9/4; no order, item, or history added');
  });

  test('TC12 Phase 1 startup, readiness, authentication, and Admin provisioning regressions', async () => {
    assert.equal((await api('/health')).status, 200);
    assert.deepEqual(await api('/ready'), { status: 200, body: { status: 'READY' } });
    assert.equal((await api('/orders')).status, 401);
    const customer = await login(customerA.account, 'CUSTOMER');
    assert.equal((await api('/orders', { token: customer })).status, 403);
    assert.equal((await api('/orders', { token: admin })).status, 200);
    assert.equal((await api('/contact', { method: 'POST', body: {} })).status, 400);

    for (const overrides of [
      { JWT_SECRET: '' }, { JWT_SECRET: 'short' }, { JWT_SECRET: 'replace-with-a-random-secret-example' },
      { DATABASE_URL: '' }, { DATABASE_URL: 'postgresql://test@localhost/test' },
    ]) {
      const result = run(['dist/server.js'], overrides);
      assert.equal(result.status, 1);
      assert.ok(result.stderr.includes(Object.keys(overrides)[0]));
    }

    const command = ['--import', 'tsx', 'scripts/create-admin.ts'];
    const duplicate = run(command, { ...adminEnv, ADMIN_PASSWORD: secret() });
    assert.equal(duplicate.status, 1);
    assert.match(duplicate.stderr, /Email đã tồn tại/);
    const existingCustomer = run(command, { ...adminEnv, ADMIN_EMAIL: customerA.account.email });
    assert.equal(existingCustomer.status, 1);
    assert.match(existingCustomer.stderr, /Email đã tồn tại/);
    assert.equal((await api('/orders', { token: await login(customerA.account, 'CUSTOMER') })).status, 403);
    await login(adminAccount, 'ADMIN');
    assert.equal(run(command, { ...adminEnv, ADMIN_PASSWORD: 'short' }).status, 1);

    const demo = ['--import', 'tsx', 'scripts/reset-default-admin.ts'];
    const demoPassword = secret();
    const env = { DEMO_ADMIN_PASSWORD: demoPassword, ENABLE_DEMO_ACCOUNTS: 'true' };
    const production = run(demo, { ...env, NODE_ENV: 'production' });
    assert.equal(production.status, 1);
    assert.match(production.stderr, /NODE_ENV=development/);
    const disabled = run(demo, { ...env, NODE_ENV: 'development', ENABLE_DEMO_ACCOUNTS: 'false' });
    assert.equal(disabled.status, 1);
    assert.match(disabled.stderr, /ENABLE_DEMO_ACCOUNTS=true/);
    const enabled = run(demo, { ...env, NODE_ENV: 'development' });
    assert.equal(enabled.status, 0, enabled.stderr);
    await login({ email: 'admin@example.com', password: demoPassword }, 'ADMIN');
  });
});
