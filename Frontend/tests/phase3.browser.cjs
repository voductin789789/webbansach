const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { after, before, describe, test } = require('node:test');

const root = path.resolve(process.env.TEST_FRONTEND_DIR || path.resolve(__dirname, '../.phase3-dist'));
const backend = path.resolve(__dirname, '../../Backend');
const apiUrl = process.env.TEST_BASE_URL;
const password = randomBytes(24).toString('hex');
let browser, server, site, admin, categoryId;

async function api(route, { token, method = 'GET', data } = {}) {
  const response = await fetch(apiUrl + route, {
    method, signal: AbortSignal.timeout(10000),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(data && { 'Content-Type': 'application/json' }) },
    body: data && JSON.stringify(data),
  });
  return { status: response.status, body: await response.json() };
}

async function account(label) {
  const email = `browser-${label}-${randomUUID()}@example.test`;
  const result = await api('/auth/register', { method: 'POST', data: { email, password, name: 'Browser Customer' } });
  assert.equal(result.status, 201);
  return { email, ...result.body.data };
}

async function book(prefix, fields = {}) {
  const title = prefix + ' ' + randomUUID();
  const result = await api('/books', {
    token: admin.token, method: 'POST', data: { title, author: 'Test', price: 10000, stock: 5, categoryId, ...fields },
  });
  assert.equal(result.status, 201);
  return result.body.data;
}

async function add(account, item) {
  assert.equal((await api('/cart/items', { method: 'POST', token: account.token, data: { bookId: item.id, quantity: 1 } })).status, 200);
}

async function openCart(page) {
  await page.locator('a[href="/cart"]').first().click();
  await page.locator('main.cart-shell').waitFor();
}

async function login(page, user) {
  const form = page.locator('form:has(input[type=email])');
  await form.locator('input[type=email]').fill(user.email);
  await form.locator('input[type=password]').fill(password);
  await form.locator('button[type=submit]').click();
  await page.waitForFunction(email => JSON.parse(sessionStorage.getItem('auth_user') || 'null')?.email === email, user.email);
}

async function profileAndCheckout(page, user, item) {
  await add(user, item);
  assert.equal((await api('/auth/profile', {
    method: 'PUT', token: user.token, data: { phone: '0900000000', address: 'Browser test address' },
  })).status, 200);
  await page.goto(site + '/checkout', { waitUntil: 'commit' });
  await login(page, user);
  const button = page.locator('form:has(input[type=tel]) button[type=submit]');
  await page.getByText(item.title, { exact: false }).first().waitFor();
  await page.waitForFunction(() => document.querySelector('form input[type=tel]')?.value === '0900000000');
  return button;
}

async function withPage(action) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.route('https://**/*', route => route.abort());
  try { await action(page); }
  finally { await context.close(); }
}

function fetchThroughTestProxy(route, options) {
  const url = new URL(route.request().url());
  // Playwright's Node HTTP client does not use Chromium's hostname resolver rules.
  url.hostname = '127.0.0.1';
  return route.fetch({ ...options, url: url.href, timeout: 10000 });
}

async function cartRace(page, mode, t) {
  const a = await account('a');
  const b = await account('b');
  const [first, queued, other] = await Promise.all([book('First A'), book('Queued A'), book('Only B')]);
  await add(a, first);
  await add(a, queued);
  await add(b, other);
  await page.goto(site + '/login', { waitUntil: 'commit' });
  await login(page, a);
  await openCart(page);
  const remove = item => page.locator('article').filter({ hasText: item.title }).locator('button.cart-remove');
  const tokenA = await page.evaluate(() => sessionStorage.getItem('access_token'));
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  const dispatched = [];
  const responseDelivered = Promise.withResolvers();
  await page.route('**/api/cart/items/*', async route => {
    if (route.request().method() !== 'DELETE') { await route.continue(); return; }
    const authorization = route.request().headers().authorization;
    dispatched.push({ path: new URL(route.request().url()).pathname, authorization });
    if (dispatched.length > 1) { await route.continue(); return; }
    const response = await fetchThroughTestProxy(route, mode === 401
      ? { headers: { ...route.request().headers(), authorization: 'Bearer expired-test-token' } }
      : {});
    assert.equal(response.status(), mode);
    held.resolve();
    await release.promise;
    await route.fulfill({ response });
    responseDelivered.resolve();
  });
  try {
    await remove(first).click();
    await held.promise;
    await remove(queued).click();
    await page.locator('button[title="\u0110\u0103ng xu\u1ea5t"]').first().click();
    await page.locator('a[href="/login"]').first().click();
    assert.equal((await api('/auth/me', { token: tokenA })).status, 401);
    await login(page, b);
    await openCart(page);
    await page.getByText(other.title, { exact: true }).waitFor();
    const response = page.waitForResponse(res => res.url().endsWith('/cart/items/' + first.id) && res.status() === mode);
    release.resolve();
    await responseDelivered.promise;
    await (await response).finished();
    // Wait for the browser to process the delayed Axios response and any queued follow-up.
    await page.waitForLoadState('networkidle');
    assert.deepEqual(dispatched, [{ path: '/api/cart/items/' + first.id, authorization: 'Bearer ' + tokenA }]);
    assert.equal(await page.getByText(other.title, { exact: true }).count(), 1);
    assert.equal(await page.getByText(queued.title, { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('auth_user')).email), b.email);
    assert.deepEqual((await api('/cart', { token: b.token })).body.data.map(line => Number(line.bookId)), [other.id]);
    assert.ok((await api('/cart', { token: a.token })).body.data.some(line => Number(line.bookId) === queued.id));
    t.diagnostic(`delivered late HTTP ${mode}; only A's initial DELETE dispatched; B authenticated with only B's item`);
  } finally { release.resolve(); }
}

describe('BookStore browser with real API and isolated MySQL', { timeout: 120000 }, () => {
  before(async () => {
    assert.equal(process.env.TEST_ISOLATED_MYSQL, '1');
    assert.match(apiUrl, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
    const db = new URL(process.env.DATABASE_URL);
    assert.equal(db.hostname, '127.0.0.1');
    assert.ok(db.port && db.port !== '3306');
    assert.match(db.pathname, /^\/bookstore_test_[a-f0-9]{12}$/);

    const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
    const email = 'phase3-browser-admin@example.test';
    const provision = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/create-admin.ts'], {
      cwd: backend, encoding: 'utf8', env: { ...process.env, ADMIN_EMAIL: email, ADMIN_NAME: 'Browser Admin', ADMIN_PASSWORD: password },
    });
    assert.equal(provision.status, 0, provision.stderr);
    admin = { email, ...(await api('/auth/login', { method: 'POST', data: { email, password } })).body.data };
    categoryId = (await api('/categories')).body.data[0].id;
    assert.ok(fs.existsSync(path.join(root, 'index.html')), 'Build Frontend with VITE_API_URL=/api into .phase3-dist');
    server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) {
        const upstream = http.request(new URL(req.url, apiUrl), { method: req.method, headers: req.headers }, reply => {
          res.writeHead(reply.statusCode, reply.headers);
          reply.pipe(res);
        });
        upstream.on('error', () => res.writeHead(502).end());
        req.pipe(upstream);
        return;
      }
      const file = path.join(root, url.pathname.startsWith('/assets/') ? url.pathname : 'index.html');
      const type = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' }[path.extname(file)];
      if (!type || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': type });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    site = 'http://bookstore.localhost:' + server.address().port;
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || (process.platform === 'win32'
        ? path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe') : undefined),
      args: ['--host-resolver-rules=MAP bookstore.localhost 127.0.0.1'],
      headless: true,
    });
  });
  after(async () => {
    await browser?.close();
    server?.closeAllConnections();
    server?.close();
  });

  test('TC02 shows old and new price before allowing a second confirmation', () => withPage(async page => {
    const user = await account('price');
    const item = await book('Price confirmation');
    const submit = await profileAndCheckout(page, user, item);
    let posts = 0;
    await page.route('**/api/orders', async route => {
      if (route.request().method() === 'POST') posts++;
      await route.continue();
    });
    assert.equal((await api('/books/' + item.id, { method: 'PUT', token: admin.token, data: { price: 20000.125 } })).status, 200);
    await submit.click();
    await page.getByText(/10[.\s]000.*20[.\s]000,125/).waitFor();
    await page.getByText(/^20[.\s]000,125\s+₫$/).waitFor();
    assert.equal(posts, 0);
    await submit.click();
    await page.waitForURL(/\/my-orders\/\d+$/);
    assert.equal(posts, 1);
    assert.equal((await api('/orders/my-orders', { token: user.token })).body.data[0].totalPrice, 20000.125);
  }));

  test('TC03 browser requires confirmation again after the transactional price check rejects a race', () => withPage(async page => {
    const user = await account('price-race');
    const item = await book('Price race');
    const submit = await profileAndCheckout(page, user, item);
    let changed = false;
    await page.route('**/api/orders', async route => {
      if (route.request().method() === 'POST' && !changed) {
        changed = true;
        assert.equal((await api('/books/' + item.id, { method: 'PUT', token: admin.token, data: { price: 30000 } })).status, 200);
      }
      await route.continue();
    });
    await submit.click();
    await page.getByText(/10[.\s]000.*30[.\s]000/).waitFor();
    assert.equal((await api('/orders/my-orders', { token: user.token })).body.data.length, 0);
    assert.equal((await api('/books/' + item.id)).body.data.stock, 5);
    await submit.click();
    await page.waitForURL(/\/my-orders\/\d+$/);
    assert.equal((await api('/orders/my-orders', { token: user.token })).body.data[0].totalPrice, 30000);
  }));

  test('TC07 reload retries exact persisted checkout after committed response is lost', () => withPage(async page => {
    const user = await account('retry');
    const item = await book('Lost response', { stock: 1 });
    const submit = await profileAndCheckout(page, user, item);
    const payloads = [];
    await page.route('**/api/orders', async route => {
      if (route.request().method() !== 'POST') { await route.continue(); return; }
      payloads.push(route.request().postDataJSON());
      const response = await fetchThroughTestProxy(route);
      assert.equal(response.status(), 201);
      if (payloads.length === 1) await route.abort('connectionreset');
      else await route.fulfill({ response });
    });
    await submit.click();
    const retry = page.getByRole('button', { name: /Th\u1eed l\u1ea1i y\u00eau c\u1ea7u/ });
    await retry.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button =>
      button.textContent.includes('Th\u1eed l\u1ea1i y\u00eau c\u1ea7u') && !button.disabled));
    assert.equal((await api('/books/' + item.id)).body.data.stock, 0);
    await page.reload({ waitUntil: 'commit' });
    await retry.click();
    await page.waitForURL(/\/my-orders\/\d+$/);
    assert.equal(payloads.length, 2);
    assert.deepEqual(payloads[0], payloads[1]);
    assert.equal((await api('/orders/my-orders', { token: user.token })).body.data.length, 1);
    assert.equal((await api('/books/' + item.id)).body.data.stockVersion, 1);
  }));

  test('TC13 browser Admin explicitly confirms collection after delivery', () => withPage(async page => {
    const user = await account('cod');
    const item = await book('COD browser');
    const result = await api('/orders', {
      method: 'POST', token: user.token,
      data: {
        recipientName: 'Browser Customer', recipientPhone: '0900000000', shippingAddress: 'Browser address',
        items: [{ bookId: item.id, quantity: 1, expectedUnitPrice: item.price }],
      },
    });
    assert.equal(result.status, 201);
    const order = result.body.data;
    for (const status of ['PROCESSING', 'SHIPPED', 'DELIVERED']) {
      assert.equal((await api(`/orders/${order.id}/status`, { method: 'PATCH', token: admin.token, data: { status } })).status, 200);
    }
    await page.goto(site + '/login', { waitUntil: 'commit' });
    await login(page, admin);
    await page.goto(site + '/admin/orders', { waitUntil: 'commit' });
    const row = page.locator('tr').filter({ hasText: order.orderCode });
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: /thu COD/i }).click();
    await row.getByText(/\u0110\u00e3 thanh to\u00e1n/).waitFor();
    assert.equal((await api('/orders/' + order.id, { token: user.token })).body.data.paymentStatus, 'PAID');
  }));

  test('TC17/TC20 browser hides inactive category from storefront and retains Admin visibility', () => withPage(async page => {
    const name = 'Inactive Browser Category ' + randomUUID();
    const result = await api('/categories', {
      method: 'POST', token: admin.token, data: { name, slug: 'browser-category-' + randomUUID() },
    });
    assert.equal(result.status, 201);
    const category = result.body.data;
    const item = await book('Inactive Browser Book', { categoryId: category.id });
    assert.equal((await api(`/categories/${category.id}/status`, {
      method: 'PATCH', token: admin.token, data: { isActive: false },
    })).status, 200);
    await page.goto(site + '/books?categoryId=' + category.id, { waitUntil: 'commit' });
    await page.locator('.catalog-select select option').nth(1).waitFor({ state: 'attached' });
    await page.locator('.empty-state').waitFor();
    assert.equal(await page.getByText(item.title, { exact: true }).count(), 0);
    assert.equal(await page.locator(`.catalog-select option[value="${category.id}"]`).count(), 0);
    await page.goto(site + '/login', { waitUntil: 'commit' });
    await login(page, admin);
    await page.goto(site + '/admin/categories', { waitUntil: 'commit' });
    await page.getByText(name, { exact: true }).waitFor();
  }));

  test('TC22 queued A request never dispatches after account switches', t => withPage(page => cartRace(page, 200, t)));
  test('TC23 late A success does not overwrite B cart', t => withPage(page => cartRace(page, 200, t)));
  test('TC24 late real API 401 from A does not log B out', t => withPage(page => cartRace(page, 401, t)));

  test('TC25 guest cart merges on login, logout isolates it, and B cart survives reload', () => withPage(async page => {
    const a = await account('guest-a');
    const b = await account('guest-b');
    const guest = await book('Guest item');
    const other = await book('Separate B item');
    await add(b, other);
    await page.goto(site + '/books/' + guest.id, { waitUntil: 'commit' });
    await page.getByRole('button', { name: /Th\u00eam v\u00e0o gi\u1ecf/i }).click();
    await openCart(page);
    await page.getByText(guest.title, { exact: true }).waitFor();
    await page.locator('a[href="/login"]').first().click();
    await login(page, a);
    await openCart(page);
    await page.getByText(guest.title, { exact: true }).waitFor();
    assert.equal((await api('/cart', { token: a.token })).body.data[0].quantity, 1);
    await page.locator('button[title="\u0110\u0103ng xu\u1ea5t"]').first().click();
    await page.getByText(/Gi\u1ecf h\u00e0ng \u0111ang tr\u1ed1ng/).waitFor();
    await page.locator('a[href="/login"]').first().click();
    await login(page, b);
    await openCart(page);
    await page.getByText(other.title, { exact: true }).waitFor();
    await page.reload({ waitUntil: 'commit' });
    await page.getByText(other.title, { exact: true }).waitFor();
    assert.equal(await page.getByText(guest.title, { exact: true }).count(), 0);
  }));

  test('Phase 4 TC08 Chrome renders an existing SVG cover served by the API', () => withPage(async page => {
    const item = await book('Legacy SVG browser', { coverImage: process.env.TEST_LEGACY_COVER });
    await page.goto(site + '/books/' + item.id, { waitUntil: 'commit' });
    await page.waitForFunction(expected =>
      [...document.images].some(img => img.src.endsWith(expected) && img.complete && img.naturalWidth > 0),
    process.env.TEST_LEGACY_COVER);
  }));

  test('Phase 4 TC13/TC14 Chrome enforces UTF-8 password length before submitting', () => withPage(async page => {
    await page.goto(site + '/register', { waitUntil: 'commit' });
    const form = page.locator('form:has(input[type=password])');
    await form.locator('input[autocomplete=name]').fill('Browser policy');
    const email = 'policy-' + randomUUID() + '@example.test';
    await form.locator('input[type=email]').fill(email);
    const fields = form.locator('input[type=password]');
    let submits = 0;
    await page.route('**/api/auth/register', async route => { submits++; await route.continue(); });
    const boundary = '😀'.repeat(18);
    await fields.nth(0).fill(boundary + 'a');
    await fields.nth(1).fill(boundary + 'a');
    await form.locator('button[type=submit]').click();
    await page.getByText(/72 byte UTF-8/).waitFor();
    assert.equal(submits, 0);
    await fields.nth(0).fill(boundary);
    await fields.nth(1).fill(boundary);
    await form.locator('button[type=submit]').click();
    await page.waitForFunction(email => JSON.parse(sessionStorage.getItem('auth_user') || 'null')?.email === email, email);
    assert.equal(submits, 1);
  }));

  test('Phase 4 TC20 Chrome password change revokes both the browser and the other device', () => withPage(async page => {
    const user = await account('password-change');
    await page.goto(site + '/profile', { waitUntil: 'commit' });
    await login(page, user);
    await page.waitForURL(/\/profile$/);
    const browserToken = await page.evaluate(() => sessionStorage.getItem('access_token'));
    await page.locator('details:has(input[autocomplete=new-password]) summary').click();
    const form = page.locator('form:has(input[autocomplete=new-password])');
    const newPassword = randomBytes(22).toString('hex');
    await form.locator('input[autocomplete=current-password]').fill(password);
    await form.locator('input[autocomplete=new-password]').fill(newPassword);
    await form.locator('button[type=submit]').click();
    await page.waitForURL(/\/login$/);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('access_token')), null);
    for (const token of [browserToken, user.token]) assert.equal((await api('/auth/me', { token })).status, 401);
    assert.equal((await api('/auth/login', { method: 'POST', data: { email: user.email, password: newPassword } })).status, 200);
  }));

  test('Phase 5 TC05/TC06/TC08/TC09 production entry, same-origin API, uploads and SPA reload', () => withPage(async page => {
    const item = await book('Deployment cover', { coverImage: process.env.TEST_LEGACY_COVER });
    const response = page.waitForResponse(res => res.url() === site + '/api/books/' + item.id && res.status() === 200);
    await page.goto(site + '/books/' + item.id, { waitUntil: 'commit' });
    await response;
    await page.getByRole('heading', { name: item.title }).waitFor();
    assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'), /script-src 'self'/);
    await page.waitForFunction(expected =>
      [...document.images].some(img => img.src === expected && img.complete && img.naturalWidth > 0),
    site + process.env.TEST_LEGACY_COVER);
    await page.reload({ waitUntil: 'commit' });
    await page.getByRole('heading', { name: item.title }).waitFor();
    assert.ok((await page.locator('script[type=module]').getAttribute('src')).startsWith('/assets/'));
  }));

  test('Phase 5 TC16/TC18 Dashboard renders database totals and COD receipts', () => withPage(async page => {
    const stats = (await api('/admin/dashboard', { token: admin.token })).body.data;
    assert.ok(stats.orders > 100);
    await page.goto(site + '/admin/dashboard', { waitUntil: 'commit' });
    await login(page, admin);
    await page.waitForFunction(expected => [...document.querySelectorAll('.admin-kpi')].some(card =>
      card.textContent.includes('Tổng đơn hàng') && card.querySelector('strong')?.textContent === expected),
    stats.orders.toLocaleString('vi-VN'));
    await page.getByText('Giá trị đơn đã giao', { exact: true }).waitFor();
    await page.getByText('COD đã thực thu', { exact: true }).waitFor();
  }));

  test('Phase 5 TC21–TC23 authors search opens only public books and survives reload', () => withPage(async page => {
    const author = 'Browser Author ' + randomUUID();
    const active = await book('Visible author book', { author });
    const result = await api('/categories', {
      method: 'POST', token: admin.token, data: { name: 'Hidden ' + randomUUID(), slug: randomUUID(), isActive: false },
    });
    assert.equal(result.status, 201);
    const hidden = await book('Hidden author book', { author, categoryId: result.body.data.id });
    await page.goto(site + '/authors', { waitUntil: 'commit' });
    const search = page.locator('main form.catalog-tools');
    await search.locator('input').fill(author);
    await search.locator('button').click();
    await page.getByRole('link', { name: author, exact: true }).click();
    await page.getByRole('heading', { name: active.title, exact: true }).waitFor();
    assert.equal(await page.getByRole('heading', { name: hidden.title, exact: true }).count(), 0);
    await page.reload({ waitUntil: 'commit' });
    await page.getByRole('heading', { name: author, exact: true }).waitFor();
    await page.getByRole('heading', { name: active.title, exact: true }).waitFor();
  }));

  test('Phase 5 TC24–TC26 Admin search, lock and unlock through the user interface', () => withPage(async page => {
    const user = await account('management');
    await page.goto(site + '/admin/users', { waitUntil: 'commit' });
    await login(page, admin);
    const search = page.locator('.admin-dashboard form.catalog-tools');
    await search.locator('input').fill(user.email);
    await search.locator('button[type=submit]').click();
    const row = page.locator('tr').filter({ hasText: user.email });
    await row.getByRole('cell', { name: 'CUSTOMER', exact: true }).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Khóa', exact: true }).click();
    await row.getByText('Đã khóa', { exact: true }).waitFor();
    assert.equal((await api('/auth/me', { token: user.token })).status, 401);
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Mở khóa', exact: true }).click();
    await row.getByText('Hoạt động', { exact: true }).waitFor();
    assert.equal((await api('/auth/login', { method: 'POST', data: { email: user.email, password } })).status, 200);
  }));

  test('Phase 5 TC31 settings save real visibility and read it again after reload', () => withPage(async page => {
    const name = 'Browser settings ' + randomUUID();
    const result = await api('/categories', { method: 'POST', token: admin.token, data: { name, slug: randomUUID() } });
    assert.equal(result.status, 201);
    await page.goto(site + '/admin/settings', { waitUntil: 'commit' });
    await login(page, admin);
    const row = page.locator('.admin-dashboard li').filter({ hasText: name });
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Tạm ẩn', exact: true }).click();
    await row.getByText(/Đã ẩn/).waitFor();
    await page.reload({ waitUntil: 'commit' });
    await row.getByText(/Đã ẩn/).waitFor();
    assert.equal((await api('/categories/' + result.body.data.id)).status, 404);
  }));

  test('login opens password recovery, carries the email and explains unavailable delivery', () => withPage(async page => {
    const email = 'browser-recovery@example.test';
    await page.goto(site + '/login', { waitUntil: 'commit' });
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
    await page.getByRole('heading', { name: 'Quên mật khẩu', exact: true }).waitFor();
    assert.equal(await page.getByLabel('Email tài khoản').inputValue(), email);
    const rejected = page.waitForResponse(response => response.url().endsWith('/api/auth/forgot-password'));
    await page.getByRole('button', { name: 'Gửi liên kết đặt lại' }).click();
    assert.equal((await rejected).status(), 503);
    await page.getByText('Gửi liên kết đặt lại mật khẩu hiện chưa được cấu hình.', { exact: true }).waitFor();
    await page.goto(site + '/reset-password', { waitUntil: 'commit' });
    await page.getByRole('alert').filter({ hasText: /Liên kết đặt lại mật khẩu còn thiếu/ }).waitFor();
    await page.getByRole('link', { name: 'Yêu cầu liên kết mới' }).click();
    await page.waitForURL('**/forgot-password');
  }));

  require('./phase6.browser-suite.cjs').registerReleaseCases({
    test, withPage, login, api, openCart, account, getSite: () => site, getAdmin: () => admin, password,
    PrismaClient: require(require.resolve('@prisma/client', { paths: [backend] })).PrismaClient,
    sharp: require(require.resolve('sharp', { paths: [backend] })),
  });
});
