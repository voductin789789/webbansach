const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { after, before, describe, test } = require('node:test');
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

describe('Password recovery with isolated MySQL', { skip: process.env.TEST_ISOLATED_MYSQL !== '1' }, () => {
  const emails = [];
  const initialPassword = randomBytes(24).toString('hex');
  const nextPassword = randomBytes(24).toString('hex');
  const adminEmail = 'reset-admin-' + randomUUID() + '@example.test';
  let db, server, base, fetchMock;

  before(async () => {
    const database = new URL(process.env.DATABASE_URL);
    assert.equal(database.hostname, '127.0.0.1');
    assert.ok(database.port && database.port !== '3306');
    assert.match(database.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);

    Object.assign(process.env, {
      RESEND_API_KEY: 'fixture-mail-key',
      PASSWORD_RESET_FROM: 'store@example.test',
      PASSWORD_RESET_SITE_URL: 'http://localhost:5173',
      PASSWORD_RESET_ADMIN_EMAILS: adminEmail,
      RATE_LIMIT_FORGOT_PASSWORD: '50',
      RATE_LIMIT_RESET_PASSWORD: '50',
    });
    db = new PrismaClient();
    const realFetch = globalThis.fetch;
    fetchMock = require('node:test').mock.method(globalThis, 'fetch', (url, options) => {
      if (url !== 'https://api.resend.com/emails') return realFetch(url, options);
      emails.push(JSON.parse(options.body));
      return Promise.resolve(new Response(null, { status: 200 }));
    });
    server = require('../dist/app').default.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port + '/api/auth';
  });

  after(async () => {
    fetchMock?.mock.restore();
    if (server) {
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
    await db?.$disconnect();
  });

  const post = (route, data, headers = {}) => fetch(base + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data), signal: AbortSignal.timeout(10000),
  });

  async function account(role = 'CUSTOMER', email = randomUUID() + '@example.test', lockedAt = null) {
    return db.user.create({
      data: { role, email, lockedAt, name: 'Recovery Fixture', password: await bcrypt.hash(initialPassword, 10) },
    });
  }

  async function requestLink(email) {
    const before = emails.length;
    const reply = await post('/forgot-password', { email }, { Host: 'untrusted.example.test' });
    assert.equal(reply.status, 202);
    assert.equal(reply.headers.get('cache-control'), 'no-store');
    assert.equal(emails.length, before + 1);
    assert.deepEqual(emails.at(-1).to, [email]);
    const link = new URL(emails.at(-1).text.split('\n').find(line => line.startsWith('http')));
    assert.equal(link.origin, 'http://localhost:5173');
    assert.equal(link.pathname, '/reset-password');
    assert.equal(link.search, '');
    assert.ok(link.hash);
    return { reply, token: link.hash.slice(1) };
  }

  test('configured lookup gives the same response for unknown, locked and unapproved Admin addresses', async () => {
    const active = await account();
    const locked = await account('CUSTOMER', undefined, new Date());
    const unapproved = await account('ADMIN');
    const { reply } = await requestLink(active.email);
    const expected = await reply.json();
    const before = emails.length;
    for (const email of [randomUUID() + '@example.test', locked.email, unapproved.email]) {
      const response = await post('/forgot-password', { email });
      assert.equal(response.status, 202);
      assert.deepEqual(await response.json(), expected);
    }
    assert.equal(emails.length, before);
  });

  test('reset revokes sessions, rejects a changed signature and succeeds only once for concurrent requests', async () => {
    const user = await account();
    const login = await post('/login', { email: user.email, password: initialPassword });
    assert.equal(login.status, 200);
    const { data } = await login.json();
    const { token } = await requestLink(user.email);
    const replacement = token.endsWith('a') ? 'b' : 'a';
    const wrong = await post('/reset-password', { token: token.slice(0, -1) + replacement, newPassword: nextPassword });
    assert.equal(wrong.status, 400);
    const results = await Promise.all([1, 2].map(() => post('/reset-password', { token, newPassword: nextPassword })));
    assert.deepEqual(results.map(result => result.status).sort(), [204, 400]);
    assert.equal((await fetch(base + '/me', { headers: { Authorization: 'Bearer ' + data.token } })).status, 401);
    assert.equal((await post('/login', { email: user.email, password: initialPassword })).status, 401);
    assert.equal((await post('/login', { email: user.email, password: nextPassword })).status, 200);
  });

  test('expired links and weak Admin passwords are rejected', async t => {
    await account('ADMIN', adminEmail);
    const { token } = await requestLink(adminEmail);
    assert.equal((await post('/reset-password', { token, newPassword: 'admin123' })).status, 400);
    assert.equal((await post('/reset-password', { token, newPassword: 'letterswithoutdigits' })).status, 400);
    const expiredTime = Date.now() + 16 * 60 * 1000;
    const now = t.mock.method(Date, 'now', () => expiredTime);
    try {
      assert.equal((await post('/reset-password', { token, newPassword: nextPassword })).status, 400);
    } finally {
      now.mock.restore();
    }
    assert.equal((await post('/reset-password', { token, newPassword: nextPassword })).status, 204);
  });

  test('missing mail configuration returns 503 without delivering email', async () => {
    process.env.RESEND_API_KEY = '';
    const response = await post('/forgot-password', { email: adminEmail });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, 'PASSWORD_RESET_UNAVAILABLE');
  });
});
