const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function rehearseMigration({ backend, checkpoints, schemaName, mysqlArgs, mysqlTool, env, dbPassword, legacyHash, command, prisma }) {
  assert.match(schemaName, /^bookstore_test_[a-f0-9]{12}$/);
  const credentials = { ...process.env, MYSQL_PWD: dbPassword };
  const dump = command(mysqlTool('mysqldump'), [
    ...mysqlArgs.filter(arg => !arg.startsWith('--connect-timeout=')),
    '--user=bookstore_test', '--single-transaction', '--no-tablespaces', '--set-gtid-purged=OFF', schemaName,
  ], { env: credentials });
  const migrationsDir = path.join(backend, 'prisma/migrations');
  const migrations = fs.readdirSync(migrationsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.equal(migrations.length, 5);
  const fixture = `
    SELECT COUNT(*) FROM users WHERE password = '${legacyHash}';
    SELECT price, stock FROM books WHERE slug = 'legacy-book';
    SELECT quantity FROM cart_items;
    SELECT orderCode, paymentMethod, paymentStatus, totalPrice FROM orders;
    SELECT quantity, price FROM order_items;
    SELECT toStatus FROM order_status_history;
  `;
  const sql = (schema, input) => command(mysqlTool('mysql'), [
    ...mysqlArgs, '--user=bookstore_test', '--batch', '--skip-column-names', schema,
  ], { input, env: credentials }).trim();
  const expected = sql(schemaName, fixture);
  for (const [offset, checkpoint] of checkpoints.entries()) {
    const schema = schemaName + '_' + checkpoint;
    const url = new URL(env.DATABASE_URL);
    url.pathname = '/' + schema;
    const options = { env: { ...env, DATABASE_URL: url.href } };
    const verify = name => command(process.execPath, ['scripts/verify-db-checkpoint.cjs', name], options);
    const migrate = (...args) => command(process.execPath, [prisma, 'migrate', ...args], options);
    sql(schema, dump);
    assert.equal(sql(schema, fixture), expected);
    const restoring = checkpoint === 'failed' || checkpoint === 'restored';
    const prefix = migrations.slice(0, restoring ? 1 : offset + 2);
    for (const migration of prefix.slice(1)) {
      sql(schema, fs.readFileSync(path.join(migrationsDir, migration, 'migration.sql'), 'utf8'));
    }
    verify(restoring ? 'baseline' : checkpoint);
    for (const migration of prefix) migrate('resolve', '--applied', migration);

    if (checkpoint === 'failed') {
      // Only this disposable schema simulates a partial DDL operation.
      sql(schema, 'ALTER TABLE books ADD COLUMN stockVersion INTEGER NOT NULL DEFAULT 0;');
      assert.throws(() => verify('baseline'));
      assert.throws(() => migrate('deploy'), /P3018|Duplicate column/);
      assert.equal(sql(schema, 'SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NULL;'), '1');
      console.log('Phase 6 migration: drift detected; simulated DDL failure recorded');
      continue;
    }
    migrate('deploy');
    migrate('status');
    verify('current');
    assert.equal(sql(schema, 'SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL;'), '5');
    assert.equal(sql(schema, fixture), expected);
    console.log('Phase 6 migration:', checkpoint, '→ current, 5 recorded migrations and fixture data retained');
  }
}

module.exports = { rehearseMigration };
