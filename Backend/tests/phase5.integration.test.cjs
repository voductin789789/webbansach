const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { after, before, describe, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { Prisma, PrismaClient } = require('@prisma/client');

let db, admin, customer, categoryId;
const base = process.env.TEST_BASE_URL;
const password = randomBytes(24).toString('hex');

async function api(route, { token, method = 'GET', data, headers = {} } = {}) {
  const res = await fetch(base + route, {
    method, signal: AbortSignal.timeout(10000),
    headers: { ...headers, ...(token && { Authorization: 'Bearer ' + token }),
      ...(data && { 'Content-Type': 'application/json' }) },
    body: data && JSON.stringify(data),
  });
  return { status: res.status, headers: res.headers, body: res.status === 204 ? null : await res.json() };
}
const write = (method, route, token, data) => api(route, { method, token, data });
const lock = (actor, target, locked) => write('PATCH', '/auth/accounts/' + target.user.id + '/lock', actor.token, { locked });
const role = (actor, target, value) => write('PATCH', '/admin/users/' + target.user.id + '/role', actor.token, { role: value });
const stats = async () => (await api('/admin/dashboard', { token: admin.token })).body.data;

async function login(email) {
  const result = await write('POST', '/auth/login', undefined, { email, password });
  assert.equal(result.status, 200);
  return result.body.data;
}

async function provision(kind, label) {
  const email = `phase5-${label}-${randomUUID()}@example.test`;
  if (kind === 'ADMIN') {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/create-admin.ts'], {
      env: { ...process.env, ADMIN_EMAIL: email, ADMIN_NAME: 'Phase Five Admin', ADMIN_PASSWORD: password },
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, 0, result.stderr);
    return login(email);
  }
  const result = await write('POST', '/auth/register', undefined, { email, password, name: 'Phase Five ' + label });
  assert.equal(result.status, 201);
  return result.body.data;
}

async function book(fields = {}) {
  const result = await write('POST', '/books', admin.token, {
    title: 'Phase Five ' + randomUUID(), author: 'Fixture author', categoryId, price: 100, stock: 10, ...fields,
  });
  assert.equal(result.status, 201);
  return result.body.data;
}

function orderInput(item, quantity = 1) {
  return {
    clientRequestId: randomUUID(), recipientName: 'Test Buyer', recipientPhone: '0900000000',
    shippingAddress: 'Test address here', totalPrice: 1,
    items: [{ bookId: item.id, quantity, expectedUnitPrice: item.discountPrice ?? item.price }],
  };
}

describe('Phase 5 against the isolated MySQL runner', { skip: process.env.TEST_ISOLATED_MYSQL !== '1' }, () => {
  before(async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(url.port && url.port !== '3306');
    assert.match(url.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
    db = new PrismaClient();
    categoryId = (await db.category.findUniqueOrThrow({ where: { slug: 'legacy-inventory' } })).id;
    admin = await provision('ADMIN', 'admin');
    customer = await provision('CUSTOMER', 'customer');
  });
  after(() => db?.$disconnect());

  test('TC07 CORS permits configured origins and omits access for other origins', async () => {
    for (const origin of ['https://bookstore.allowed.test', 'https://second.allowed.test']) {
      const res = await api('/books', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' } });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('access-control-allow-origin'), origin);
    }
    const denied = await api('/books', { headers: { Origin: 'https://unlisted.example.test' } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
  });

  test('TC16–TC19 Dashboard totals cover more than one page and retain different accounting buckets', async t => {
    const before = await stats();
    const group = [
      { state: 'DELIVERED', status: 'PAID', method: 'COD', count: 65, amount: 10.125, receipt: true },
      { state: 'DELIVERED', status: 'UNPAID', method: 'COD', count: 45, amount: 20, receipt: false },
      { state: 'PENDING', status: 'UNPAID', method: 'COD', count: 3, amount: 9, receipt: false },
      { state: 'PROCESSING', status: 'UNPAID', method: 'COD', count: 4, amount: 9, receipt: false },
      { state: 'SHIPPED', status: 'UNPAID', method: 'COD', count: 5, amount: 9, receipt: false },
      { state: 'CANCELLED', status: 'PAID', method: 'COD', count: 7, amount: 100, receipt: true },
      { state: 'DELIVERED', status: 'PAID', method: 'VNPAY', count: 1, amount: 40, receipt: false },
    ];
    const orders = group.flatMap(row => Array.from({ length: row.count }, () => ({
      orderCode: randomUUID(), userId: customer.user.id, orderStatus: row.state,
      paymentStatus: row.status, paymentMethod: row.method, recipientName: 'Fixture',
      recipientPhone: '0900000000', shippingAddress: 'Isolated address',
      totalPrice: row.amount, totalPriceExact: row.receipt ? String(row.amount) : null,
      codCollectedAt: row.receipt ? new Date() : null,
    })));
    assert.equal(orders.length, 130);
    await db.order.createMany({ data: orders });
    const current = await stats();
    assert.equal(current.orders - before.orders, 130);
    assert.equal(current.recent.length, 8);
    for (const state of ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) {
      assert.equal(current.orderStatuses[state] - before.orderStatuses[state],
        group.filter(row => row.state === state).reduce((sum, row) => sum + row.count, 0));
    }
    assert.equal(current.codStatuses.PAID - before.codStatuses.PAID, 65);
    assert.equal(current.codStatuses.UNPAID - before.codStatuses.UNPAID, 57);
    const delta = key => new Prisma.Decimal(current[key]).minus(before[key]).toFixed();
    assert.equal(delta('deliveredValue'), '1598.125');
    assert.equal(delta('collectedRevenue'), '658.125');
    assert.equal(delta('historicalPaidValue'), '40');
    t.diagnostic('130 added; 8 recent; delivered +1598.125; collected +658.125; historical paid +40; 7 cancelled excluded');
  });

  test('TC20 Customer cannot see Dashboard', async () => {
    assert.equal((await api('/admin/dashboard', { token: customer.token })).status, 403);
  });

  test('TC21–TC23 author lookup uses visible books, name search and exact author filtering', async () => {
    const prefix = 'Author-' + randomUUID();
    const name = prefix + ' A';
    const hidden = await db.category.create({ data: { name: prefix, slug: randomUUID(), isActive: false } });
    const visible = await book({ author: name });
    await book({ author: name, categoryId: hidden.id });
    await book({ author: prefix + ' B', categoryId: hidden.id });
    const search = new URLSearchParams({ search: prefix }).toString();
    const results = await api('/authors?' + search);
    assert.equal(results.status, 200);
    assert.deepEqual(results.body.data.authors, [{ name, books: 1 }]);
    const narrowed = await api('/books?' + new URLSearchParams({ author: name }).toString());
    assert.deepEqual(narrowed.body.data.map(item => item.id), [visible.id]);
    assert.ok((await api('/authors')).body.data.authors.length > 0);
  });

  test('TC24/TC30 Admin lists, searches, filters and paginates only safe user fields', async () => {
    const result = await api('/admin/users?' + new URLSearchParams({
      search: customer.user.email, role: 'CUSTOMER', state: 'ACTIVE', page: '1', limit: '1',
    }), { token: admin.token });
    assert.equal(result.status, 200);
    assert.equal(result.body.pagination.total, 1);
    assert.equal(result.body.data[0].id, customer.user.id);
    assert.deepEqual(Object.keys(result.body.data[0]).sort(), ['createdAt', 'email', 'id', 'lockedAt', 'name', 'role']);
    assert.deepEqual((await api('/admin/users?page=2&limit=1&search=' + encodeURIComponent(customer.user.email),
      { token: admin.token })).body.data, []);
  });

  test('TC25–TC27 account lock revokes sessions, unlock permits login, self-lock is denied', async () => {
    assert.equal((await lock(admin, admin, true)).status, 409);
    const person = await provision('CUSTOMER', 'lock');
    assert.equal((await lock(admin, person, true)).status, 200);
    assert.equal((await api('/auth/me', { token: person.token })).status, 401);
    const list = await api('/admin/users?state=LOCKED&search=' + encodeURIComponent(person.user.email), { token: admin.token });
    assert.equal(list.body.data[0].id, person.user.id);
    assert.equal((await lock(admin, person, false)).status, 200);
    assert.equal((await api('/auth/me', { token: person.token })).status, 401);
    assert.equal((await login(person.user.email)).user.id, person.user.id);
  });

  test('TC28 concurrent cross-lock and demotion never leave zero active Admins', async t => {
    const other = await provision('ADMIN', 'other');
    const ids = [admin.user.id, other.user.id];
    const previous = await db.user.findMany({ where: { role: 'ADMIN', id: { notIn: ids } }, select: { id: true, lockedAt: true } });
    await db.user.updateMany({ where: { id: { in: previous.map(user => user.id) } }, data: { lockedAt: new Date() } });
    const locked = Promise.withResolvers();
    const txLock = db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE`;
      locked.resolve();
      for (let attempt = 0; attempt < 80; attempt++) {
        const [row] = await tx.$queryRaw`SELECT COUNT(DISTINCT w.REQUESTING_ENGINE_TRANSACTION_ID) AS count
          FROM performance_schema.data_lock_waits w
          JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
          WHERE l.OBJECT_SCHEMA = DATABASE() AND l.OBJECT_NAME = 'users' AND l.LOCK_TYPE = 'RECORD'`;
        if (Number(row.count) >= 2) return;
        await delay(40);
      }
      assert.fail('both management requests must reach a row lock');
    }, { timeout: 8000 });
    try {
      await Promise.race([locked.promise, txLock]);
      const [[one, two]] = await Promise.all([Promise.all([lock(admin, other, true), role(other, admin, 'CUSTOMER')]), txLock]);
      assert.deepEqual([one.status, two.status].sort(), [200, 403]);
      const active = await db.user.findMany({ where: { role: 'ADMIN', lockedAt: null }, select: { id: true, email: true } });
      assert.equal(active.length, 1);
      const survivor = await login(active[0].email);
      assert.equal((await role(survivor, survivor, 'CUSTOMER')).status, 409);
      t.diagnostic('two real MySQL waiters; HTTP 200/403; one active Admin; final demotion rejected');
    } finally {
      await db.user.updateMany({ where: { id: { in: ids } }, data: { role: 'ADMIN', lockedAt: null } });
      await db.$transaction(previous.map(user => db.user.update({ where: { id: user.id }, data: { lockedAt: user.lockedAt } })));
      admin = await login(admin.user.email);
    }
  });

  test('TC29 Customer cannot list or modify users', async () => {
    assert.equal((await api('/admin/users', { token: customer.token })).status, 403);
    assert.equal((await lock(customer, admin, true)).status, 403);
    assert.equal((await role(customer, customer, 'ADMIN')).status, 403);
  });

  test('TC31/TC32 visibility settings persist and reject unauthorized or malformed writes', async () => {
    const category = await db.category.create({ data: { name: 'Settings ' + randomUUID(), slug: randomUUID() } });
    const route = '/categories/' + category.id + '/status';
    assert.equal((await write('PATCH', route, customer.token, { isActive: false })).status, 403);
    assert.equal((await write('PATCH', route, admin.token, { isActive: 'false' })).status, 400);
    assert.equal((await write('PATCH', route, admin.token, { isActive: false })).status, 200);
    assert.equal((await api('/categories/admin/' + category.id, { token: admin.token })).body.data.isActive, false);
    assert.equal((await api('/categories/' + category.id)).status, 404);
    assert.equal((await write('PATCH', route, admin.token, { isActive: true })).status, 200);
    assert.equal((await api('/categories/' + category.id)).body.data.isActive, true);
  });

  test('TC33 decimal discount, rounding, large amount, and idempotency agree', async () => {
    const discounted = await book({ price: 1, discountPrice: 0.3345 });
    assert.equal(discounted.discountPrice, 0.335);
    const request = orderInput(discounted, 3);
    const first = await write('POST', '/orders', customer.token, request);
    assert.equal(first.status, 201);
    assert.equal(first.body.data.totalPrice, 1.005);
    assert.equal(first.body.data.totalPriceExact, '1.005');
    assert.equal(first.body.data.items[0].priceExact, '0.335');
    assert.equal((await write('POST', '/orders', customer.token, request)).body.data.id, first.body.data.id);
    const expensive = await book({ price: 1_000_000_000_000.125 });
    const large = await write('POST', '/orders', customer.token, orderInput(expensive, 3));
    assert.equal(large.status, 201);
    assert.equal(large.body.data.totalPriceExact, '3000000000000.375');
    assert.equal((await write('POST', '/orders', customer.token, orderInput(expensive, 5))).status, 422);
    assert.equal((await db.book.findUniqueOrThrow({ where: { id: expensive.id } })).stock, 7);
  });
});
