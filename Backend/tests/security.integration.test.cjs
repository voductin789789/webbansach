const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { after, before, describe, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const sharp = require('sharp');

const base = process.env.TEST_BASE_URL;
const password = randomBytes(24).toString('hex');
const imageDir = path.join(process.env.UPLOAD_DIRECTORY || '.', 'images');
let db, admin, customer, category, png, rateServer, rateOrigin;

async function request(route, { origin = base, method = 'GET', token, data, headers = {} } = {}) {
  const json = data && !(data instanceof FormData);
  const response = await fetch(origin + route, {
    method, signal: AbortSignal.timeout(10000),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(json && { 'Content-Type': 'application/json' }), ...headers },
    body: json ? JSON.stringify(data) : data,
  });
  const body = response.headers.get('content-type')?.includes('application/json')
    ? await response.json() : Buffer.from(await response.arrayBuffer());
  return { status: response.status, headers: response.headers, body };
}
const post = (route, data, token, origin, headers) => request(route, { method: 'POST', data, token, origin, headers });
const login = (account, value = password, origin) => post('/auth/login', { email: account.email, password: value }, undefined, origin);
const profile = token => request('/auth/me', { token });

async function register(value = password) {
  const result = await post('/auth/register', { email: `${randomUUID()}@example.test`, name: 'Security Customer', password: value });
  assert.equal(result.status, 201);
  return { ...result.body.data, email: result.body.data.user.email };
}

async function provision() {
  const email = `admin-${randomUUID()}@example.test`;
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/create-admin.ts'], {
    env: { ...process.env, ADMIN_EMAIL: email, ADMIN_NAME: 'Security Admin', ADMIN_PASSWORD: password },
    encoding: 'utf8', timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  const session = await login({ email });
  assert.equal(session.status, 200);
  return { ...session.body.data, email };
}

function form(bytes, type = 'image/png', filename = 'fixture.png', fields = {}) {
  const formData = new FormData();
  const book = { title: 'Security fixture ' + randomUUID(), author: 'Test', price: 125, categoryId: category.id, ...fields };
  for (const [key, value] of Object.entries(book)) formData.append(key, String(value));
  formData.append('coverImage', new Blob([bytes], { type }), filename);
  return formData;
}

async function apiBook(data = {}) {
  const result = await post('/books', {
    title: 'Security book ' + randomUUID(), author: 'Test', price: 125, stock: 9, categoryId: category.id, ...data,
  }, admin.token);
  assert.equal(result.status, 201);
  return result.body.data;
}

const listing = () => fs.existsSync(imageDir) ? fs.readdirSync(imageDir).sort() : [];

function mysql(sql) {
  const url = new URL(process.env.DATABASE_URL);
  const result = spawnSync(process.env.TEST_MYSQL_CLIENT, [
    '--no-defaults', '--protocol=TCP', '--host=127.0.0.1', '--port=' + url.port,
    '--user=' + url.username, url.pathname.slice(1),
  ], {
    input: sql, env: { ...process.env, MYSQL_PWD: url.password }, encoding: 'utf8', timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
}

async function startRateServer() {
  const listener = net.createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  rateOrigin = `http://127.0.0.1:${port}/api`;
  rateServer = spawn(process.execPath, ['dist/server.js'], {
    env: { ...process.env, PORT: String(port), RATE_LIMIT_LOGIN: '2', RATE_LIMIT_REGISTER: '2', RATE_LIMIT_CONTACT: '2' },
    windowsHide: true, stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 40; attempt++) {
    try { if ((await request('/health', { origin: rateOrigin })).status === 200) return; }
    catch { /* wait for startup */ }
    await delay(150);
  }
  assert.fail('Rate-limited API did not start');
}

describe('Phase 4 security on isolated MySQL', { skip: process.env.TEST_ISOLATED_MYSQL !== '1' }, () => {
  before(async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(url.port && url.port !== '3306');
    assert.match(url.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
    assert.match(path.resolve(process.env.UPLOAD_DIRECTORY), /[\\/]\.mysql-test-[^\\/]+[\\/]uploads$/);
    db = new PrismaClient();
    category = await db.category.findUniqueOrThrow({ where: { slug: 'legacy-inventory' } });
    admin = await provision();
    customer = await register();
    png = await sharp({ create: { width: 16, height: 20, channels: 3, background: 'red' } }).png().toBuffer();
    await startRateServer();
  });
  after(async () => {
    if (rateServer?.pid && rateServer.exitCode === null && rateServer.signalCode === null) {
      const exited = once(rateServer, 'exit');
      rateServer.kill();
      await exited;
    }
    await db?.$disconnect();
  });

  test('TC01 Admin upload stores and serves decoded WebP', async () => {
    const response = await post('/books', form(png), admin.token);
    assert.equal(response.status, 201);
    const asset = await fetch(new URL(response.body.data.coverImage, base));
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get('content-type'), /^image\/webp/);
    assert.equal(asset.headers.get('x-content-type-options'), 'nosniff');
    assert.match(asset.headers.get('content-security-policy'), /sandbox/);
    assert.equal((await sharp(Buffer.from(await asset.arrayBuffer())).metadata()).format, 'webp');
  });
  test('TC02 Customer upload is forbidden', async () => {
    const before = listing();
    assert.equal((await post('/books', form(png), customer.token)).status, 403);
    assert.deepEqual(listing(), before);
  });
  test('TC03 rejects non-image content', async () => {
    assert.equal((await post('/books', form(Buffer.from('plain text')), admin.token)).status, 400);
  });
  test('TC04 accepts only truthful raster type', async () => {
    assert.equal((await post('/books', form(png, 'image/jpeg'), admin.token)).status, 400);
  });
  test('TC05 rejects byte, dimension and pixel violations', async () => {
    assert.equal((await post('/books', form(Buffer.alloc(5 * 1024 * 1024 + 1)), admin.token)).status, 413);
    for (const [width, height] of [[4097, 1], [3500, 3500]]) {
      const large = await sharp({ create: { width, height, channels: 3, background: 'blue' } }).png().toBuffer();
      assert.equal((await post('/books', form(large), admin.token)).status, 400);
    }
  });
  test('TC06 stored filename is a generated UUID with the encoded extension', async () => {
    const result = await post('/books', form(png, 'image/png', 'original-name.txt'), admin.token);
    assert.equal(result.status, 201);
    assert.match(result.body.data.coverImage, /^\/uploads\/images\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.webp$/);
    assert.ok(listing().includes(path.basename(result.body.data.coverImage)));
  });
  test('TC07 failed database update removes the new upload and preserves the old cover', async () => {
    const initial = await post('/books', form(png), admin.token);
    assert.equal(initial.status, 201);
    const existing = initial.body.data;
    const before = listing();
    const result = await request('/books/' + existing.id, {
      token: admin.token, method: 'PUT', data: form(png, 'image/png', 'new.png', { categoryId: 2_147_483_647 }),
    });
    assert.equal(result.status, 409);
    assert.deepEqual(listing(), before);
    assert.equal((await request('/books/' + existing.id)).body.data.coverImage, existing.coverImage);
    assert.equal((await fetch(new URL(existing.coverImage, base))).status, 200);
  });
  test('TC08 existing SVG covers remain servable with restrictive headers', async () => {
    const response = await fetch(new URL(process.env.TEST_LEGACY_COVER, base));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /image\/svg\+xml/);
    assert.match(response.headers.get('content-security-policy'), /sandbox/);
    assert.ok((await response.text()).includes('<svg'));
  });
  test('TC09 normal login succeeds', async () => {
    assert.equal((await login(customer, password, rateOrigin)).status, 200);
  });
  test('TC10 login quota ignores user-supplied forwarded IP on direct API', async () => {
    const data = { email: customer.email, password: 'invalid-fixture' };
    assert.equal((await post('/auth/login', data, undefined, rateOrigin, { 'X-Forwarded-For': '192.0.2.1' })).status, 401);
    const limited = await post('/auth/login', data, undefined, rateOrigin, { 'X-Forwarded-For': '192.0.2.2' });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'RATE_LIMITED');
    assert.ok(limited.headers.get('retry-after'));
    assert.equal((await request('/books', { origin: rateOrigin })).status, 200);
  });
  test('TC11 registration quota returns 429', async () => {
    for (const expected of [400, 400, 429]) assert.equal((await post('/auth/register', {}, undefined, rateOrigin)).status, expected);
  });
  test('TC12 contact quota returns 429', async () => {
    for (const expected of [400, 400, 429]) assert.equal((await post('/contact', {}, undefined, rateOrigin)).status, expected);
  });
  test('TC13 new password rejects fewer than 15 Unicode code points', async () => {
    const data = { email: 'weak-security@example.test', name: 'Weak Test', password: '😀'.repeat(14) };
    assert.equal((await post('/auth/register', data)).status, 400);
    assert.equal((await register('😀'.repeat(15))).user.role, 'CUSTOMER');
  });
  test('TC14 bcrypt UTF-8 boundary accepts 72 bytes and rejects inputs beyond it', async () => {
    const value = '😀'.repeat(18);
    const account = await register(value);
    assert.equal((await login(account, value)).status, 200);
    assert.equal((await login(account, value + 'a')).status, 400);
    assert.equal((await post('/auth/register', { email: 'bytes-security@example.test', name: 'Byte Test', password: value + 'a' })).status, 400);
  });
  test('TC15 an existing short password still authenticates', async () => {
    const existing = await db.user.create({
      data: { email: 'legacy-short-security@example.test', name: 'Legacy Security', password: await bcrypt.hash('old-ok', 10) },
    });
    assert.equal((await login(existing, 'old-ok')).status, 200);
  });
  test('TC16 fresh sessions enforce live role and shorter Admin TTL', async () => {
    assert.equal((await request('/orders', { token: admin.token })).status, 200);
    assert.equal((await request('/orders', { token: customer.token })).status, 403);
    const adminJwt = jwt.decode(admin.token);
    const customerJwt = jwt.decode(customer.token);
    assert.equal(adminJwt.exp - adminJwt.iat, 3600);
    assert.equal(customerJwt.exp - customerJwt.iat, 86400);
    assert.equal(adminJwt.role, undefined);
    assert.equal(adminJwt.email, undefined);
  });
  test('TC17 logout revokes the presented session', async () => {
    const account = await register();
    assert.equal((await post('/auth/logout', undefined, account.token)).status, 204);
    assert.equal((await profile(account.token)).status, 401);
  });
  test('TC18 revoked Admin role is read live without waiting for JWT expiry', async () => {
    const former = await provision();
    assert.equal((await request('/orders', { token: former.token })).status, 200);
    await db.user.update({ where: { id: former.user.id }, data: { role: 'CUSTOMER' } });
    assert.equal((await request('/orders', { token: former.token })).status, 403);
    assert.equal((await profile(former.token)).body.data.role, 'CUSTOMER');
    const promoted = await register();
    await db.user.update({ where: { id: promoted.user.id }, data: { role: 'ADMIN' } });
    assert.equal((await request('/orders', { token: promoted.token })).status, 401);
    const newAdmin = (await login(promoted)).body.data.token;
    assert.equal((await request('/orders', { token: newAdmin })).status, 200);
    assert.equal(jwt.decode(newAdmin).adminSession, true);
  });
  test('TC19 lock denies login and revokes sessions across unlock', async () => {
    const account = await register();
    const lock = data => request('/auth/accounts/' + account.user.id + '/lock', { method: 'PATCH', token: admin.token, data });
    assert.equal((await lock({ locked: true })).status, 200);
    assert.equal((await profile(account.token)).status, 401);
    assert.equal((await login(account)).status, 401);
    assert.equal((await lock({ locked: false })).status, 200);
    assert.equal((await profile(account.token)).status, 401);
    assert.equal((await login(account)).status, 200);
  });
  test('TC20 password change revokes every session, including the initiating one', async () => {
    const account = await register();
    const second = await login(account);
    const newPassword = randomBytes(22).toString('hex');
    const result = await request('/auth/password', {
      method: 'PUT', token: account.token, data: { currentPassword: password, newPassword },
    });
    assert.equal(result.status, 204);
    assert.equal((await profile(account.token)).status, 401);
    assert.equal((await profile(second.body.data.token)).status, 401);
    assert.equal((await login(account)).status, 401);
    assert.equal((await login(account, newPassword)).status, 200);
  });
  test('TC21 multiple devices get independent sessions', async () => {
    const account = await register();
    const second = (await login(account)).body.data.token;
    assert.notEqual(jwt.decode(account.token).jti, jwt.decode(second).jti);
    assert.equal((await profile(second)).status, 200);
    assert.equal((await post('/auth/logout', undefined, account.token)).status, 204);
    assert.equal((await profile(account.token)).status, 401);
    assert.equal((await profile(second)).status, 200);
  });
  test('TC22 expired and malformed JWTs return 401', async () => {
    const claims = jwt.decode(customer.token);
    const expired = jwt.sign({ ...claims, exp: Math.floor(Date.now() / 1000) - 1 }, process.env.JWT_SECRET, { algorithm: 'HS256' });
    assert.equal((await profile(expired)).status, 401);
    assert.equal((await profile('invalid-local-fixture')).status, 401);
  });
  test('TC24 invalid login has the same response for missing account and wrong password', async () => {
    const wrong = await login(customer, 'wrong-fixture');
    const absent = await login({ email: 'missing-fixture@example.test' });
    assert.equal(wrong.status, 401);
    assert.equal(absent.status, 401);
    assert.deepEqual(wrong.body, absent.body);
  });
  test('TC25 missing book returns canonical 404', async () => {
    const response = await request('/books/2147483647');
    assert.equal(response.status, 404);
    assert.equal(response.body.code, 'NOT_FOUND');
  });
  test('TC26 stock conflict retains 409', async () => {
    const book = await apiBook();
    const write = stock => request('/books/' + book.id, {
      method: 'PUT', token: admin.token, data: { stock, stockVersion: book.stockVersion },
    });
    assert.equal((await write(8)).status, 200);
    const conflict = await write(7);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'STOCK_CONFLICT');
  });
  test('TC27 price conflict retains PRICE_CHANGED', async () => {
    const book = await apiBook();
    const result = await post('/orders', {
      recipientName: 'Test Buyer', recipientPhone: '0900000000', shippingAddress: 'Test address here',
      clientRequestId: randomUUID(), items: [{ bookId: book.id, quantity: 1, expectedUnitPrice: 1 }],
    }, customer.token);
    assert.equal(result.status, 409);
    assert.equal(result.body.code, 'PRICE_CHANGED');
  });
  test('TC28 unexpected database error is sanitized in both response and logs', async () => {
    const canary = 'FIXTURE_INTERNAL_CANARY';
    mysql(`CREATE TRIGGER security_reject_contact BEFORE INSERT ON contact_messages
      FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '${canary}';`);
    try {
      const result = await post('/contact', {
        name: 'Contact Test', email: 'contact-fixture@example.test',
        subject: 'G\u00f3p \u00fd website', message: 'Local security regression only',
      });
      assert.equal(result.status, 500);
      assert.equal(result.body.code, 'INTERNAL_ERROR');
      assert.deepEqual(Object.keys(result.body).sort(), ['code', 'message', 'requestId', 'success']);
      const logs = fs.readFileSync(process.env.TEST_API_LOG, 'utf8');
      assert.ok(logs.includes(result.body.requestId));
      assert.ok(!logs.includes(canary));
      assert.ok(!logs.includes('contact-fixture@example.test'));
      assert.ok(!logs.includes(process.env.JWT_SECRET));
    } finally { mysql('DROP TRIGGER security_reject_contact;'); }
  });
});
