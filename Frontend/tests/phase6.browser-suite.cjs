const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

function responseFor(page, route, method, status) {
  return page.waitForResponse(res => new URL(res.url()).pathname === '/api' + route
    && res.request().method() === method).then(res => {
    assert.equal(res.status(), status, method + ' ' + route);
    return res;
  });
}

async function confirm(page, button) {
  page.once('dialog', dialog => dialog.accept());
  await button.click();
}

function registerReleaseCases({ test, withPage, login, api, openCart, account, getSite, getAdmin, password, PrismaClient, sharp }) {
  test('R05 Chrome customer and Admin scenario from multipart cover to COD, cancellation and visibility', { timeout: 80000 }, t => withPage(async buyer => {
    const site = getSite();
    const suffix = randomUUID().slice(0, 8);
    const title = 'Release book ' + suffix;
    const categoryName = 'Release catalog ' + suffix;
    const email = 'release-' + suffix + '@example.test';
    const db = new PrismaClient();
    const issues = [];
    const monitor = page => {
      page.on('pageerror', error => issues.push(error.message));
      page.on('console', msg => { if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) issues.push(msg.text()); });
      page.on('requestfailed', req => {
        if (req.url().startsWith(site) && !/ERR_ABORTED/.test(req.failure()?.errorText || '')) issues.push(req.url());
      });
    };
    monitor(buyer);
    try {
      await withPage(async operator => {
        monitor(operator);
        await operator.goto(site + '/admin/categories');
        await login(operator, getAdmin());
        await operator.getByRole('button', { name: 'Thêm Danh Mục Mới' }).click();
        await operator.getByPlaceholder('Ví dụ: Kinh tế - Quản trị').fill(categoryName);
        const createdCategory = responseFor(operator, '/categories', 'POST', 201);
        await operator.getByRole('button', { name: 'Tạo Danh Mục' }).click();
        const category = (await (await createdCategory).json()).data;
        assert.equal((await db.category.findUniqueOrThrow({ where: { id: category.id } })).isActive, true);

        await operator.goto(site + '/admin/books');
        await operator.getByRole('button', { name: 'Thêm sách mới' }).click();
        const form = operator.locator('form').filter({ has: operator.locator('input[type=file]') });
        await form.getByLabel('Tên sách', { exact: true }).fill(title);
        await form.getByLabel(/Tác giả/).fill('Release author ' + suffix);
        await form.getByLabel('Giá', { exact: true }).fill('14000.125');
        await form.getByLabel('Tồn kho', { exact: true }).fill('20');
        await form.getByRole('combobox').selectOption(String(category.id));
        const png = await sharp({ create: { width: 4, height: 6, channels: 3, background: 'red' } }).png().toBuffer();
        await form.locator('input[type=file]').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: png });
        const createdBook = responseFor(operator, '/books', 'POST', 201);
        await form.getByRole('button', { name: 'Lưu', exact: true }).click();
        const item = (await (await createdBook).json()).data;
        assert.match(item.coverImage, /^\/uploads\/images\/[\w-]+\.webp$/);
        const row = operator.getByRole('row').filter({ hasText: title });
        await row.getByRole('button', { name: 'Sửa', exact: true }).click();
        await form.getByLabel('Giá', { exact: true }).fill('15000.125');
        await form.getByLabel('Mô tả').fill('Release scenario description');
        const edited = responseFor(operator, '/books/' + item.id, 'PUT', 200);
        await form.getByRole('button', { name: 'Lưu', exact: true }).click();
        await edited;
        const inventory = () => db.book.findUniqueOrThrow({ where: { id: item.id } });
        const start = await inventory();
        assert.deepEqual([start.price, start.stock, start.description], [15000.125, 20, 'Release scenario description']);
        // Leave the editor open for the stale stock test after the customer buys.
        await row.getByRole('button', { name: 'Sửa', exact: true }).click();
        await form.getByLabel('Tồn kho', { exact: true }).fill('22');

        await buyer.goto(site + '/');
        await buyer.locator('.book-card').first().waitFor();
        await buyer.goto(site + '/register');
        const registration = buyer.locator('form.auth-form');
        await registration.locator('input[autocomplete=name]').fill('Release Customer');
        await registration.locator('input[type=email]').fill(email);
        for (const field of await registration.locator('input[autocomplete=new-password]').all()) await field.fill(password);
        const registered = responseFor(buyer, '/auth/register', 'POST', 201);
        await registration.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
        const user = (await (await registered).json()).data.user;
        assert.ok((await db.user.findUniqueOrThrow({ where: { id: user.id } })).password.startsWith('$2'));
        const firstLogout = responseFor(buyer, '/auth/logout', 'POST', 204);
        await buyer.locator('button[title="Đăng xuất"]').first().click();
        await firstLogout;
        await buyer.waitForFunction(() => !sessionStorage.getItem('access_token'));
        await buyer.goto(site + '/login');
        await login(buyer, { email });

        await buyer.goto(site + '/profile');
        const profile = buyer.locator('.profile-details-form');
        await profile.getByPlaceholder('Số điện thoại').fill('0900000000');
        await profile.getByPlaceholder('Địa chỉ').fill('Audit shipping address');
        const savedProfile = responseFor(buyer, '/auth/profile', 'PUT', 200);
        await profile.getByRole('button', { name: 'Lưu thay đổi' }).click();
        await savedProfile;
        await buyer.waitForFunction(id => {
          const session = JSON.parse(sessionStorage.getItem('auth_user') || 'null');
          return session?.id === String(id) && session.role === 'customer';
        }, user.id);
        const saved = await db.user.findUniqueOrThrow({ where: { id: user.id } });
        assert.deepEqual([saved.address, saved.phone], ['Audit shipping address', '0900000000']);

        await buyer.goto(site + '/books');
        await buyer.getByLabel('Tìm sách', { exact: true }).fill(title);
        await buyer.getByLabel('Danh mục sách').selectOption(String(category.id));
        await buyer.getByRole('heading', { name: title, exact: true }).click();
        await buyer.waitForURL('**/books/' + item.id);
        await buyer.waitForFunction(src => [...document.images].some(img => img.src === src && img.naturalWidth > 0), site + item.coverImage);
        await buyer.goBack();
        await buyer.getByRole('heading', { name: title, exact: true }).waitFor();
        await buyer.goto(site + '/categories/' + category.slug);
        await buyer.getByRole('heading', { name: title, exact: true }).click();
        await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).click();
        await openCart(buyer);
        const checkCart = quantity => db.cartItem.findFirst({ where: { cart: { userId: user.id }, bookId: item.id } })
          .then(line => assert.equal(line?.quantity ?? 0, quantity));
        const cartQuantity = buyer.getByLabel('Nhập số lượng ' + title);
        await cartQuantity.fill('3');
        const setQuantity = responseFor(buyer, '/cart/items/' + item.id, 'PATCH', 200);
        await cartQuantity.press('Tab');
        await setQuantity;
        await checkCart(3);
        const deleted = responseFor(buyer, '/cart/items/' + item.id, 'DELETE', 200);
        await buyer.getByRole('button', { name: 'Xóa ' + title }).click();
        await deleted;
        await checkCart(0);
        await buyer.goto(site + '/books/' + item.id);
        for (let i = 0; i < 2; i++) await buyer.getByRole('button', { name: 'Tăng số lượng' }).click();
        const added = responseFor(buyer, '/cart/items', 'POST', 200);
        await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).click();
        await added;
        await checkCart(3);
        await openCart(buyer);
        await buyer.getByRole('link', { name: /Tiến hành đặt hàng/ }).click();
        const place = async () => {
          await buyer.waitForFunction(() => document.querySelector('form input[type=tel]')?.value === '0900000000');
          const placed = responseFor(buyer, '/orders', 'POST', 201);
          await buyer.getByRole('button', { name: 'XÁC NHẬN ĐẶT HÀNG', exact: true }).click();
          const order = (await (await placed).json()).data;
          await buyer.waitForURL('**/my-orders/' + order.id);
          return order;
        };
        const first = await place();
        const loadOrder = id => db.order.findUniqueOrThrow({
          where: { id }, include: { items: true, statusHistory: { orderBy: { id: 'asc' } } },
        });
        const pending = await loadOrder(first.id);
        assert.deepEqual([pending.paymentMethod, pending.paymentStatus, pending.items[0].quantity, pending.totalPriceExact.toFixed()], ['COD', 'UNPAID', 3, '45000.375']);
        assert.deepEqual([(await inventory()).stock, (await inventory()).stockVersion], [17, start.stockVersion + 1]);
        await checkCart(0);
        const conflict = responseFor(operator, '/books/' + item.id, 'PUT', 409);
        await form.getByRole('button', { name: 'Lưu', exact: true }).click();
        await conflict;
        await form.getByRole('button', { name: 'Tải tồn kho mới' }).click();
        await operator.waitForFunction(() => [...document.querySelectorAll('form input[type=number]')].some(input => input.value === '17'));

        await operator.goto(site + '/admin/orders');
        const orderRow = operator.getByRole('row').filter({ hasText: first.orderCode });
        await orderRow.getByRole('link', { name: 'Lịch sử' }).click();
        await operator.getByRole('link', { name: 'Quản lý đơn hàng' }).waitFor();
        assert.equal(await operator.getByRole('button', { name: 'Hủy đơn hàng', exact: true }).count(), 0);
        await operator.getByRole('link', { name: 'Quản lý đơn hàng' }).click();
        for (const [status, label] of [['PROCESSING', 'Đang chuẩn bị hàng'], ['SHIPPED', 'Đang giao hàng'], ['DELIVERED', 'Đã giao hàng']]) {
          const moved = responseFor(operator, '/orders/' + first.id + '/status', 'PATCH', 200);
          await confirm(operator, orderRow.getByRole('button', { name: label, exact: true }));
          await moved;
          assert.equal((await loadOrder(first.id)).orderStatus, status);
        }
        const revenue = () => api('/admin/dashboard', { token: getAdmin().token }).then(result => result.body.data.collectedRevenue);
        const before = await revenue();
        const paid = responseFor(operator, '/orders/' + first.id + '/payment', 'PATCH', 200);
        await confirm(operator, orderRow.getByRole('button', { name: 'Xác nhận đã thu COD' }));
        await paid;
        const delivered = await loadOrder(first.id);
        assert.deepEqual(delivered.statusHistory.map(event => event.toStatus), ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
        assert.equal(delivered.paymentStatus, 'PAID');
        assert.ok(delivered.codCollectedAt);
        assert.equal(Number(await revenue()) - Number(before), 45000.375);
        await buyer.reload();
        await buyer.getByText(/Thanh toán khi nhận hàng.*Đã thanh toán/).waitFor();
        await buyer.getByRole('link', { name: 'Đơn hàng của tôi' }).click();
        await buyer.getByText(first.orderCode, { exact: false }).first().waitFor();

        await buyer.goto(site + '/books/' + item.id);
        await buyer.getByRole('button', { name: 'Tăng số lượng' }).click();
        await buyer.getByRole('button', { name: 'Mua ngay' }).click();
        const second = await place();
        assert.equal((await loadOrder(second.id)).items[0].quantity, 2);
        assert.equal((await inventory()).stock, 15);
        const cancelled = responseFor(buyer, '/orders/' + second.id + '/cancel', 'PATCH', 200);
        await confirm(buyer, buyer.getByRole('button', { name: 'Hủy đơn hàng', exact: true }));
        await cancelled;
        assert.equal((await inventory()).stock, 17);
        assert.equal((await inventory()).stockVersion, start.stockVersion + 3);
        assert.equal((await loadOrder(second.id)).orderStatus, 'CANCELLED');

        await operator.goto(site + '/admin/settings');
        const settings = operator.locator('li').filter({ hasText: categoryName });
        const toggle = async (name, active) => {
          const changed = responseFor(operator, '/categories/' + category.id + '/status', 'PATCH', 200);
          await confirm(operator, settings.getByRole('button', { name, exact: true }));
          await changed;
          assert.equal((await db.category.findUniqueOrThrow({ where: { id: category.id } })).isActive, active);
        };
        await toggle('Tạm ẩn', false);
        await buyer.goto(site + '/books/' + item.id);
        await buyer.getByText(/Không (thể tải|tìm thấy)/).first().waitFor();
        assert.equal(await buyer.getByRole('button', { name: 'Mua ngay' }).count(), 0);
        await buyer.goto(site + '/my-orders/' + first.id);
        await buyer.getByText(/Thanh toán khi nhận hàng.*Đã thanh toán/).waitFor();
        await toggle('Hiển thị', true);
        await buyer.goto(site + '/books/' + item.id);
        await buyer.getByRole('button', { name: 'Mua ngay' }).waitFor();

        await buyer.goto(site + '/contact');
        const contact = buyer.locator('form.contact-form');
        await contact.getByPlaceholder('Nhập họ và tên').fill('Release Customer');
        await contact.locator('input[type=email]').fill(email);
        await contact.locator('textarea').fill('Release scenario real MySQL message');
        const sent = responseFor(buyer, '/contact', 'POST', 201);
        await contact.getByRole('button', { name: 'Gửi liên hệ' }).click();
        await sent;
        assert.equal(await db.contactMessage.count({ where: { email, message: 'Release scenario real MySQL message' } }), 1);

        for (const page of [operator, buyer]) {
          const revoked = responseFor(page, '/auth/logout', 'POST', 204);
          await page.getByRole('button', { name: 'Đăng xuất', exact: true }).first().click();
          await revoked;
          await page.waitForFunction(() => !sessionStorage.getItem('access_token'));
        }
        assert.deepEqual(issues, []);
        t.diagnostic('stock 20 → 17 → 15 → 17; version +3; first DELIVERED/PAID +45000.375 VND; second CANCELLED; visibility on → off → on');
      });
    } finally { await db.$disconnect(); }
  }));

  test('R06 direct routes and responsive controls in four Chrome viewports', { timeout: 45000 }, t => withPage(async page => {
    const site = getSite();
    const customer = await account('responsive');
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const book = (await api('/books?limit=12')).body.data.find(item => item.stock > 0);
    assert.ok(book);
    assert.equal((await api('/cart/items', {
      method: 'POST', token: customer.token, data: { bookId: book.id, quantity: 1 },
    })).status, 200);
    await page.goto(site + '/login');
    await login(page, customer);
    for (const [width, height] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height });
      for (const [route, selector] of [
        ['/', '.book-card'], ['/books', '.book-card'], ['/categories', 'h1'], ['/authors', 'h1'],
        ['/books/' + book.id, 'h1'], ['/cart', '.cart-book'], ['/checkout', 'form:has(input[type=tel])'],
        ['/profile', '.profile-details-form'], ['/my-orders', 'h1'], ['/about', 'h1'],
        ['/contact', 'form.contact-form'], ['/release-page-missing', 'h1'],
      ]) {
        await page.goto(site + route, { waitUntil: 'commit' });
        await page.locator(selector).first().waitFor();
        const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(widths[0] <= widths[1] + 1, `${route} scrollWidth ${widths[0]} at ${width}x${height}`);
      }
    }
    await page.getByRole('button', { name: 'Mở điều hướng' }).click();
    await page.getByRole('link', { name: 'Tác giả', exact: true }).click();
    await page.waitForURL('**/authors');
    assert.deepEqual(errors, []);
    t.diagnostic('12 routes at desktop, laptop, tablet and mobile without document overflow');
  }));

  test('R07 Admin responsive tables, category modal and role change with session revocation', { timeout: 45000 }, t => withPage(async page => {
    const site = getSite();
    const customer = await account('release-role');
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(site + '/admin');
    await login(page, getAdmin());
    await page.getByRole('link', { name: 'Người dùng', exact: true }).click();
    const form = page.locator('form.catalog-tools');
    await form.getByRole('textbox').fill(customer.email);
    await form.getByRole('button', { name: 'Tìm kiếm' }).click();
    await form.getByLabel('Vai trò').selectOption('CUSTOMER');
    const row = page.getByRole('row').filter({ hasText: customer.email });
    await row.getByRole('cell', { name: 'CUSTOMER', exact: true }).waitFor();
    const promoted = responseFor(page, '/admin/users/' + customer.user.id + '/role', 'PATCH', 200);
    await confirm(page, row.getByRole('button', { name: 'Đổi vai trò' }));
    await promoted;
    assert.equal((await api('/auth/me', { token: customer.token })).status, 401);
    await form.getByLabel('Vai trò').selectOption('ADMIN');
    await row.getByRole('cell', { name: 'ADMIN', exact: true }).waitFor();
    const restored = responseFor(page, '/admin/users/' + customer.user.id + '/role', 'PATCH', 200);
    await confirm(page, row.getByRole('button', { name: 'Đổi vai trò' }));
    await restored;
    for (const [width, height] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height });
      for (const route of ['dashboard', 'books', 'orders', 'users', 'categories', 'settings']) {
        await page.goto(site + '/admin/' + route, { waitUntil: 'commit' });
        await page.locator('h1').first().waitFor();
        if (['books', 'orders', 'users', 'categories'].includes(route)) await page.locator('tbody tr').first().waitFor();
        const dimensions = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(dimensions[0] <= dimensions[1] + 1, `${route} scrollWidth ${dimensions[0]} at ${width}x${height}`);
        if (route === 'categories') {
          await page.getByRole('button', { name: 'Thêm Danh Mục Mới' }).click();
          await page.getByRole('button', { name: 'Tạo Danh Mục' }).waitFor();
          await page.getByRole('button', { name: 'Hủy Bỏ' }).click();
        }
      }
    }
    await page.getByRole('button', { name: 'Mở menu' }).click();
    await page.getByRole('link', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('heading', { name: 'Cài đặt cửa hàng' }).waitFor();
    assert.deepEqual(errors, []);
    t.diagnostic('6 Admin routes at 4 viewport sizes; category modal and role change on real API');
  }));
}

module.exports = { registerReleaseCases };
