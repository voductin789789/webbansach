const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { after, before, describe, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { Prisma, PrismaClient } = require('@prisma/client');

const base = process.env.TEST_BASE_URL;
const password = randomBytes(24).toString('hex');
let db, admins, buyers, category;

async function api(route, method = 'GET', token, data) {
  const res = await fetch(base + route, {
    method, signal: AbortSignal.timeout(10000),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(data && { 'Content-Type': 'application/json' }) },
    body: data && JSON.stringify(data),
  });
  return { status: res.status, ...(await res.json()) };
}

async function account(admin) {
  const email = `phase6-${randomUUID()}@example.test`;
  if (admin) {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/create-admin.ts'], {
      env: { ...process.env, ADMIN_EMAIL: email, ADMIN_NAME: 'Release Admin', ADMIN_PASSWORD: password },
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, 0, result.stderr);
  }
  const response = await api(admin ? '/auth/login' : '/auth/register', 'POST', undefined, { email, password, name: 'Release Customer' });
  assert.equal(response.status, admin ? 200 : 201, response.code || response.message);
  return response.data;
}

async function book() {
  return db.book.create({ data: { title: 'Release fixture', slug: randomUUID(), author: 'Release author', categoryId: category.id, stock: 20, price: 25.125 } });
}

function purchase(item) {
  return { clientRequestId: randomUUID(), recipientName: 'Fixture buyer', recipientPhone: '0900000000',
    shippingAddress: 'Release checkout fixture', paymentMethod: 'COD',
    items: [{ bookId: item.id, quantity: 3, expectedUnitPrice: item.price }] };
}

async function whileRowsLocked(table, acquire, actions, beforeRelease = async () => {}) {
  const locked = Promise.withResolvers();
  const blocker = db.$transaction(async tx => {
    await acquire(tx);
    locked.resolve();
    for (let attempt = 0; attempt < 75; attempt++) {
      const [row] = await tx.$queryRaw`
        SELECT COUNT(DISTINCT w.REQUESTING_ENGINE_TRANSACTION_ID) AS count
        FROM performance_schema.data_lock_waits w
        JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
        WHERE l.OBJECT_SCHEMA = DATABASE() AND l.OBJECT_NAME = ${table} AND l.LOCK_TYPE = 'RECORD'
      `;
      if (Number(row.count) >= actions.length) { await beforeRelease(tx); return; }
      await delay(40);
    }
    assert.fail('Expected live concurrent requests waiting on ' + table);
  }, { timeout: 8000 });
  await Promise.race([locked.promise, blocker]);
  const [responses] = await Promise.all([Promise.all(actions.map(action => action())), blocker]);
  return responses;
}

describe('Phase 6 release integration on isolated MySQL', { skip: process.env.TEST_ISOLATED_MYSQL !== '1' }, () => {
  before(async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(url.port && url.port !== '3306');
    assert.match(url.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);
    db = new PrismaClient();
    category = await db.category.create({ data: { name: 'Release integration category', slug: randomUUID() } });
    admins = await Promise.all([account(true), account(true)]);
    buyers = await Promise.all([account(false), account(false)]);
  });
  after(() => db?.$disconnect());

  test('R01 simultaneous Admin writes use one version and produce exactly one inventory mutation', async t => {
    const item = await book();
    const results = await whileRowsLocked('books',
      tx => tx.$queryRaw`SELECT id FROM books WHERE id = ${item.id} FOR UPDATE`,
      admins.map((admin, index) => () => api('/books/' + item.id, 'PUT', admin.token, { stock: 30 + index, stockVersion: item.stockVersion })));
    assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
    const saved = await db.book.findUniqueOrThrow({ where: { id: item.id } });
    assert.equal(saved.stock, results.find(result => result.status === 200).data.stock);
    assert.equal(saved.stockVersion, item.stockVersion + 1);
    t.diagnostic(`2 MySQL waiters; 20 → ${saved.stock}; version ${item.stockVersion} → ${saved.stockVersion}`);
  });

  test('R02 checkout sees category disabled while it waits and persists no order or stock change', async t => {
    const item = await book();
    const payload = purchase(item);
    const [result] = await whileRowsLocked('categories',
      tx => tx.$queryRaw`SELECT id FROM categories WHERE id = ${category.id} FOR UPDATE`,
      [() => api('/orders', 'POST', buyers[0].token, payload)],
      tx => tx.category.update({ where: { id: category.id }, data: { isActive: false } }));
    try {
      assert.equal(result.status, 409);
      const saved = await db.book.findUniqueOrThrow({ where: { id: item.id } });
      assert.deepEqual([saved.stock, saved.stockVersion], [20, item.stockVersion]);
      assert.equal(await db.order.count({ where: { clientRequestId: payload.clientRequestId } }), 0);
      t.diagnostic('checkout waited on category; 409; stock 20 → 20 and no order');
    } finally {
      await db.category.update({ where: { id: category.id }, data: { isActive: true } });
    }
  });

  test('R03 Customer ownership and simultaneous COD confirmation preserve one receipt', async t => {
    const item = await book();
    const placed = await api('/orders', 'POST', buyers[0].token, purchase(item));
    assert.equal(placed.status, 201);
    const id = placed.data.id;
    assert.equal((await api('/orders/' + id, 'GET', buyers[1].token)).status, 403);
    assert.equal((await api('/orders/' + id + '/cancel', 'PATCH', buyers[1].token)).status, 404);
    assert.ok(!(await api('/orders/my-orders', 'GET', buyers[1].token)).data.some(order => order.id === id));
    for (const status of ['PROCESSING', 'SHIPPED', 'DELIVERED']) {
      assert.equal((await api('/orders/' + id + '/status', 'PATCH', admins[0].token, { status })).status, 200);
    }
    const revenue = async () => new Prisma.Decimal((await api('/admin/dashboard', 'GET', admins[0].token)).data.collectedRevenue);
    const before = await revenue();
    const receipts = await whileRowsLocked('orders',
      tx => tx.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR UPDATE`,
      admins.map(admin => () => api('/orders/' + id + '/payment', 'PATCH', admin.token, { confirmed: true })));
    assert.deepEqual(receipts.map(receipt => receipt.status).sort(), [200, 409]);
    const saved = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true, statusHistory: true } });
    assert.equal(saved.paymentStatus, 'PAID');
    assert.equal(saved.codCollectedById, receipts.find(receipt => receipt.status === 200).data.codCollectedById);
    assert.equal(saved.items[0].quantity, 3);
    assert.equal(saved.statusHistory.length, 4);
    assert.equal((await revenue()).minus(before).toFixed(), '75.375');
    t.diagnostic('2 order-row waiters; HTTP 200/409; exact revenue +75.375 once');
  });

  test('R04 catalog, search and admin lists return bounded pages with 1000+ books', async t => {
    assert.ok(await db.book.count() >= 1000);
    for (const [route, token, expectedMax] of [
      ['/books?limit=12&page=1', undefined, 12], ['/books?search=Release&limit=12&page=1', undefined, 12],
      ['/books?limit=12&page=2', undefined, 12], ['/admin/users?limit=10', admins[0].token, 10],
      ['/orders?limit=10', admins[0].token, 10], ['/admin/dashboard', admins[0].token],
    ]) {
      const durations = [];
      for (let i = 0; i < 12; i++) {
        const start = performance.now();
        const res = await api(route, 'GET', token);
        durations.push(performance.now() - start);
        assert.equal(res.status, 200);
        if (expectedMax) { assert.ok(res.data.length > 0 && res.data.length <= expectedMax); assert.ok(res.pagination.total >= res.data.length); }
      }
      durations.sort((a, b) => a - b);
      t.diagnostic(`${route}: p50 ${durations[5].toFixed(1)}ms, p95 ${durations[11].toFixed(1)}ms (12 local samples)`);
    }
    const plans = await Promise.all([
      db.$queryRaw`EXPLAIN FORMAT=JSON SELECT id FROM books WHERE categoryId = ${category.id} ORDER BY createdAt DESC LIMIT 12`,
      db.$queryRaw`EXPLAIN FORMAT=JSON SELECT id FROM books WHERE title LIKE '%Release%' ORDER BY createdAt DESC LIMIT 12`,
      db.$queryRaw`EXPLAIN FORMAT=JSON SELECT id FROM orders WHERE orderStatus = 'PENDING' ORDER BY createdAt DESC LIMIT 10`,
      db.$queryRaw`EXPLAIN FORMAT=JSON SELECT id FROM users ORDER BY id DESC LIMIT 20`,
    ]);
    for (const [index, rows] of plans.entries()) {
      const value = Object.values(rows[0] ?? {})[0];
      const query = (typeof value === 'string' ? JSON.parse(value) : value).query_block;
      const table = (query.ordering_operation ?? query).table;
      assert.ok(table?.table_name);
      t.diagnostic('EXPLAIN ' + ['category page', 'contains search', 'pending orders', 'users'][index] + ': '
        + `${table.table_name} ${table.access_type} key=${table.key ?? 'none'} rows=${table.rows_examined_per_scan}`);
    }
  });

  test('R08 checkout subtracts from the current cart quantity after a concurrent write', async t => {
    const item = await book();
    const userId = buyers[0].user.id;
    const added = await api('/cart/items', 'POST', buyers[0].token, { bookId: item.id, quantity: 3 });
    assert.equal(added.status, 200);
    const line = await db.cartItem.findFirstOrThrow({ where: { bookId: item.id, cart: { userId } } });
    const [placed] = await whileRowsLocked('cart_items',
      tx => tx.$queryRaw`SELECT id FROM cart_items WHERE id = ${line.id} FOR UPDATE`,
      [() => api('/orders', 'POST', buyers[0].token, purchase(item))],
      tx => tx.cartItem.update({ where: { id: line.id }, data: { quantity: 5 } }));
    assert.equal(placed.status, 201);
    assert.equal((await db.cartItem.findUniqueOrThrow({ where: { id: line.id } })).quantity, 2);
    assert.equal((await db.book.findUniqueOrThrow({ where: { id: item.id } })).stock, 17);
    t.diagnostic('cart 3 → concurrent edit 5 → checkout leaves 2; inventory 20 → 17');
  });

  test('R09 cart write endpoints reject a missing request body without changing the cart', async () => {
    const token = buyers[1].token;
    for (const [method, route] of [['POST', '/cart/items'], ['PATCH', '/cart/items/1'], ['POST', '/cart/merge']]) {
      assert.equal((await api(route, method, token)).status, 400);
    }
    assert.deepEqual((await api('/cart', 'GET', token)).data, []);
  });
});
