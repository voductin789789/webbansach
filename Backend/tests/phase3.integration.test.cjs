const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { after, before, describe, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { PrismaClient } = require('@prisma/client');

const base = process.env.TEST_BASE_URL;
const password = randomBytes(24).toString('hex');
let db, admin, a, b, category;

async function api(path, { method = 'GET', token, data } = {}) {
  const response = await fetch(base + path, {
    method, signal: AbortSignal.timeout(12000),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(data && { 'Content-Type': 'application/json' }) },
    body: data && JSON.stringify(data),
  });
  return { status: response.status, body: await response.json() };
}
const post = (path, token, data) => api(path, { method: 'POST', token, data });
const patch = (path, token, data) => api(path, { method: 'PATCH', token, data });
const buy = (account, data) => post('/orders', account.token, data);
const payload = (book, extra = {}) => ({
  recipientName: 'Phase Three', recipientPhone: '0900000000', shippingAddress: 'Phase three address',
  paymentMethod: 'COD', clientRequestId: randomUUID(),
  items: [{ bookId: book.id, quantity: 2, expectedUnitPrice: book.discountPrice ?? book.price }],
  ...extra,
});
const status = (id, value) => patch(`/orders/${id}/status`, admin.token, { status: value });
const payment = (id, token = admin.token, confirmed = true) => patch(`/orders/${id}/payment`, token, { confirmed });
const inventory = id => db.book.findUniqueOrThrow({ where: { id }, select: { stock: true, stockVersion: true } });
const keyCount = key => db.order.count({ where: { clientRequestId: key } });

async function book(fields = {}) {
  const result = await post('/books', admin.token, {
    title: 'Phase Three ' + randomUUID(), author: 'Phase Three', price: 125, stock: 20, categoryId: category.id, ...fields,
  });
  assert.equal(result.status, 201);
  return result.body.data;
}
async function newOrder() {
  const result = await buy(a, payload(await book()));
  assert.equal(result.status, 201);
  return result.body.data;
}
async function categoryFixture() {
  const hidden = await db.category.create({ data: { name: unique('Category'), slug: unique('category') } });
  const title = unique('HiddenBook');
  const item = await book({ title, categoryId: hidden.id });
  return { hidden, item, title };
}
const unique = prefix => `${prefix}-${randomUUID()}`;
async function visibility(id, isActive) {
  assert.equal((await patch(`/categories/${id}/status`, admin.token, { isActive })).status, 200);
}

describe('Phase 3 on isolated MySQL', { skip: process.env.TEST_ISOLATED_MYSQL !== '1' }, () => {
  before(async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(url.port && url.port !== '3306');
    assert.match(url.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
    db = new PrismaClient();
    const ADMIN_EMAIL = 'phase3-admin@example.test';
    const provision = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/create-admin.ts'], {
      env: { ...process.env, ADMIN_EMAIL, ADMIN_NAME: 'Phase Three Admin', ADMIN_PASSWORD: password },
      encoding: 'utf8',
    });
    assert.equal(provision.status, 0, provision.stderr);
    admin = (await post('/auth/login', undefined, { email: ADMIN_EMAIL, password })).body.data;
    a = (await post('/auth/register', undefined, { email: 'phase3-a@example.test', name: 'Phase Three A', password })).body.data;
    b = (await post('/auth/register', undefined, { email: 'phase3-b@example.test', name: 'Phase Three B', password })).body.data;
    category = await db.category.findUniqueOrThrow({ where: { slug: 'legacy-inventory' } });
  });
  after(() => db?.$disconnect());

  test('TC01 checkout uses unchanged effective price', async () => {
    const item = await book({ discountPrice: 90 });
    const result = await buy(a, payload(item));
    assert.equal(result.status, 201);
    assert.equal(result.body.data.totalPrice, 180);
    assert.equal(result.body.data.items[0].price, 90);
  });
  test('TC03 price changes after confirmation, no order or stock mutation', async () => {
    const item = await book();
    const request = payload(item);
    assert.equal((await api('/books/' + item.id, { method: 'PUT', token: admin.token, data: { price: 160 } })).status, 200);
    const result = await buy(a, request);
    assert.equal(result.status, 409);
    assert.equal(result.body.code, 'PRICE_CHANGED');
    assert.deepEqual(await inventory(item.id), { stock: 20, stockVersion: 0 });
    assert.equal(await keyCount(request.clientRequestId), 0);
  });
  test('TC04 client-supplied total has no effect', async () => {
    const result = await buy(a, payload(await book(), { totalPrice: 1 }));
    assert.equal(result.status, 201);
    assert.equal(result.body.data.totalPrice, 250);
  });
  test('TC05 retry with the same payload returns the original id', async () => {
    const request = payload(await book());
    const first = await buy(a, request);
    const retry = await buy(a, request);
    assert.equal(first.status, 201);
    assert.equal(retry.status, 201);
    assert.equal(retry.body.data.id, first.body.data.id);
  });
  test('TC06 retry succeeds even when no stock remains', async () => {
    const item = await book({ stock: 2 });
    const request = payload(item);
    const first = await buy(a, request);
    assert.equal(first.status, 201);
    assert.deepEqual(await inventory(item.id), { stock: 0, stockVersion: 1 });
    assert.equal((await buy(a, request)).body.data.id, first.body.data.id);
    assert.deepEqual(await inventory(item.id), { stock: 0, stockVersion: 1 });
  });
  test('TC08 same account and key reject a different payload', async () => {
    const item = await book();
    const request = payload(item);
    assert.equal((await buy(a, request)).status, 201);
    for (const changed of [{ shippingAddress: 'Different address' }, { items: [{ ...request.items[0], expectedUnitPrice: 50 }] }]) {
      assert.equal((await buy(a, { ...request, ...changed })).status, 409);
    }
    assert.equal(await keyCount(request.clientRequestId), 1);
  });
  test('TC09 concurrent same-key requests only decrement stock once', async t => {
    const item = await book({ stock: 2 });
    const request = payload(item);
    const locked = Promise.withResolvers();
    const lock = db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${a.user.id} FOR UPDATE`;
      locked.resolve();
      for (let attempt = 0; attempt < 60; attempt++) {
        const [counts] = await tx.$queryRaw`
          SELECT COUNT(DISTINCT w.REQUESTING_ENGINE_TRANSACTION_ID) AS waiting
          FROM performance_schema.data_lock_waits w
          JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
          WHERE l.OBJECT_SCHEMA = DATABASE() AND l.OBJECT_NAME = 'users' AND l.LOCK_TYPE = 'RECORD'
        `;
        if (Number(counts.waiting) === 2) return;
        await delay(50);
      }
      assert.fail('Both checkouts must reach the same account lock');
    }, { timeout: 8000 });
    await Promise.race([lock, locked.promise]);
    const [[first, retry]] = await Promise.all([Promise.all([buy(a, request), buy(a, request)]), lock]);
    assert.deepEqual([first.status, retry.status], [201, 201]);
    assert.equal(first.body.data.id, retry.body.data.id);
    assert.equal(await keyCount(request.clientRequestId), 1);
    assert.deepEqual(await inventory(item.id), { stock: 0, stockVersion: 1 });
    t.diagnostic('2 account-lock waiters; same order ID; stock 2 -> 0; stockVersion 0 -> 1');
  });
  test('TC10 accounts may reuse a key without access to the other result', async () => {
    const request = payload(await book());
    const one = await buy(a, request);
    const two = await buy(b, request);
    assert.equal(one.status, 201);
    assert.equal(two.status, 201);
    assert.notEqual(one.body.data.id, two.body.data.id);
    assert.equal((await api('/orders/' + one.body.data.id, { token: b.token })).status, 403);
    assert.equal((await buy(a, request)).body.data.id, one.body.data.id);
    assert.equal((await buy(b, request)).body.data.id, two.body.data.id);
  });
  test('TC11 COD starts unpaid', async () => {
    const order = await newOrder();
    assert.equal(order.paymentMethod, 'COD');
    assert.equal(order.paymentStatus, 'UNPAID');
    assert.equal(order.codCollectedAt, null);
  });
  test('TC12 payment methods without implementation are rejected', async () => {
    const item = await book();
    for (const paymentMethod of ['VNPAY', 'MOMO', 'BANKING', 'CARD']) {
      assert.equal((await buy(a, payload(item, { paymentMethod }))).status, 400);
    }
    assert.deepEqual(await inventory(item.id), { stock: 20, stockVersion: 0 });
  });
  test('TC13 explicit Admin confirmation records COD collection after delivery', async () => {
    const order = await newOrder();
    for (const next of ['PROCESSING', 'SHIPPED', 'DELIVERED']) {
      assert.equal((await status(order.id, next)).status, 200);
    }
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus, 'UNPAID');
    const result = await payment(order.id);
    assert.equal(result.status, 200);
    assert.equal(result.body.data.paymentStatus, 'PAID');
    assert.equal(result.body.data.codCollectedById, admin.user.id);
    assert.ok(result.body.data.codCollectedAt);
    assert.equal((await payment(order.id)).status, 409);
  });
  test('TC14 cancelled orders cannot be marked paid', async () => {
    const order = await newOrder();
    assert.equal((await status(order.id, 'CANCELLED')).status, 200);
    assert.equal((await payment(order.id)).status, 409);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus, 'UNPAID');
  });
  test('TC15 customers cannot confirm collection', async () => {
    const order = await newOrder();
    assert.equal((await payment(order.id, a.token)).status, 403);
  });
  test('TC16 invalid order and COD transitions are rejected', async () => {
    const order = await newOrder();
    assert.equal((await status(order.id, 'DELIVERED')).status, 409);
    assert.equal((await payment(order.id)).status, 409);
    assert.equal((await payment(order.id, admin.token, false)).status, 400);
    assert.equal((await status(order.id, 'PROCESSING')).status, 200);
    assert.equal((await status(order.id, 'SHIPPED')).status, 200);
    assert.equal((await payment(order.id)).status, 409);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus, 'UNPAID');
    const legacy = await db.order.findUniqueOrThrow({ where: { orderCode: 'LEGACY-PAID' } });
    assert.equal((await payment(legacy.id)).status, 409);
    assert.equal(legacy.paymentStatus, 'PAID');
  });
  test('TC17 inactive categories disappear from public list and detail', async () => {
    const { hidden } = await categoryFixture();
    await visibility(hidden.id, false);
    assert.ok(!(await api('/categories')).body.data.some(category => category.id === hidden.id));
    assert.equal((await api('/categories/' + hidden.id)).status, 404);
  });
  test('TC18 inactive books disappear from search, filters and detail', async () => {
    const { hidden, item, title } = await categoryFixture();
    await visibility(hidden.id, false);
    assert.deepEqual((await api('/books?search=' + title)).body.data, []);
    assert.deepEqual((await api('/books?categoryId=' + hidden.id)).body.data, []);
    assert.equal((await api('/books/' + item.id)).status, 404);
    assert.equal((await api('/books/slug/' + item.slug)).status, 404);
  });
  test('TC19 checkout and add-to-cart reject inactive books', async () => {
    const { hidden, item } = await categoryFixture();
    await visibility(hidden.id, false);
    assert.equal((await buy(a, payload(item))).status, 409);
    assert.equal((await post('/cart/items', a.token, { bookId: item.id, quantity: 1 })).status, 404);
    assert.deepEqual(await inventory(item.id), { stock: 20, stockVersion: 0 });
  });
  test('TC20 Admin still manages inactive categories and books', async () => {
    const { hidden, item } = await categoryFixture();
    await visibility(hidden.id, false);
    assert.equal((await api('/categories/admin', { token: a.token })).status, 403);
    assert.ok((await api('/categories/admin', { token: admin.token })).body.data.some(category => category.id === hidden.id));
    assert.equal((await api('/books/admin/' + item.id, { token: admin.token })).status, 200);
    assert.equal((await api('/categories/' + hidden.id, { method: 'PUT', token: admin.token, data: { description: 'Updated' } })).status, 200);
  });
  test('TC21 reactivation restores public stock and old orders remain visible', async () => {
    const { hidden, item } = await categoryFixture();
    const first = await buy(a, payload(item));
    assert.equal(first.status, 201);
    await visibility(hidden.id, false);
    assert.equal((await api('/orders/' + first.body.data.id, { token: a.token })).body.data.items[0].book.id, item.id);
    await visibility(hidden.id, true);
    assert.equal((await api('/books/' + item.id)).body.data.stock, 18);
    assert.equal((await buy(a, payload(item))).status, 201);
  });
});
