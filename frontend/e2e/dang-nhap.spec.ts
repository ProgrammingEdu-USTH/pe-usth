import { expect, test, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';

const token = (email: string, loai?: string) =>
  ['h', Buffer.from(JSON.stringify({ sub: 7, email, ...(loai ? { loai } : {}) })).toString('base64url'), 's'].join('.');
const KHACH = token('guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local');
const THAT = token('nguoi@dung.vn', 'nguoi-dung');

type Goi = { method: string; path: string; auth: string | null; body: unknown };

async function giaApi(page: Page, traLoi: (path: string, method: string) => { status: number; body: unknown }) {
  const goi: Goi[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Headers': 'authorization,content-type',
          'Access-Control-Allow-Methods': 'GET,POST',
        },
      });
    }
    goi.push({
      method: req.method(),
      path,
      auth: await req.headerValue('authorization'),
      body: req.method() === 'POST' ? req.postDataJSON() : null,
    });
    const r = path === '/auth/guest' || path === '/api/auth/upgrade'
      ? { status: 403, body: { error: { code: 'GUEST_DISABLED' } } }
      : /^[/](api[/])?auth[/]/.test(path)
        ? traLoi(path, req.method())
        : { status: 200, body: { ok: true } };
    return route.fulfill({ status: r.status, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  return goi;
}

const luuTru = (page: Page) => page.evaluate(() => localStorage.getItem('pe_access'));
const coPhien = (page: Page, access: string) => page.addInitScript((a) => localStorage.setItem('pe_access', a), access);

test('mở /login và /register KHÔNG gọi API; ô nhập đủ nhãn và đủ cỡ cho điện thoại', async ({ page }) => {
  const goi = await giaApi(page, () => ({ status: 500, body: {} }));
  for (const path of ['/login', '/register']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const o of await page.locator('input').all()) {
      const px = await o.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      const cao = await o.evaluate((el) => el.getBoundingClientRect().height);
      expect(px, `ô nhập ${path} dưới 16px: iOS tự phóng trang khi focus`).toBeGreaterThanOrEqual(16);
      expect(cao, `ô nhập ${path} thấp hơn 44px`).toBeGreaterThanOrEqual(44);
    }
  }
  await expect(page.getByLabel('Email hoặc số điện thoại')).toBeVisible();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible();
  for (const path of ['/login', '/register']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    for (const a of await page.locator('main a, main button').all()) {
      const cao = await a.evaluate((el) => (el as HTMLElement).offsetHeight);
      const ten = (await a.getAttribute('aria-label')) ?? (await a.innerText()).trim();
      expect(cao, `"${ten}" ở ${path} thấp hơn 44px`).toBeGreaterThanOrEqual(44);
    }
  }
  expect(goi.filter((g) => g.path !== '/api/auth/providers'), 'trang công khai mở ra mà đã gọi API khác').toEqual([]);
  expect(goi.every((g) => g.method === 'GET' && g.auth === null)).toBe(true);

  await page.goto('/#phone', { waitUntil: 'networkidle' });
  for (const path of ['/register', '/login']) {
    const lk = page.locator(`.act a[href="${path}"]`);
    await expect(lk).toBeVisible();
    const cao = await lk.evaluate((el: HTMLElement) => el.offsetHeight);
    expect(cao, `liên kết ${path} trong hồ sơ Góc học thấp hơn 44px`).toBeGreaterThanOrEqual(44);
  }
});

test('chờ đăng nhập quá 6 giây thì nói đang chờ gì; nhanh thì không, và có kết quả thì câu đó tự mất', async ({ page }) => {
  await page.clock.install();
  await giaApi(page, () => ({ status: 401, body: { error: 'Sai mật khẩu' } }));
  let tha!: () => void;
  const giu = new Promise<void>((r) => (tha = r));
  await page.route(`${API}/auth/login`, async (route) => {
    await giu;
    return route.fallback();
  });
  await page.goto('/login');
  await page.getByLabel('Email hoặc số điện thoại').fill('nguoi@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('form button[type=submit]')).toContainText('Đang gửi…');
  const cauCho = page.getByText('Máy chủ đang bận hoặc vừa thức dậy');
  await page.clock.fastForward(5000);
  await expect(cauCho).toBeHidden();
  await page.clock.fastForward(1500);
  await expect(cauCho).toBeInViewport({ ratio: 1 });
  tha();
  await expect(page.locator('main [role=alert]')).toContainText('mật khẩu không đúng');
  await expect(cauCho).toBeHidden();
});

test('trang chủ hiện "Đăng nhập" và "Tạo tài khoản" không cần bấm; đã đăng nhập thì ẩn', async ({ page }) => {
  await giaApi(page, () => ({ status: 200, body: { ok: true } }));
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    for (const ten of ['Đăng nhập', 'Tạo tài khoản']) {
      const lk = page.locator('#accRow').getByRole('link', { name: ten });
      await expect(lk, `${ten} không nằm trong màn ${width}px`).toBeInViewport({ ratio: 1, timeout: 10_000 });
      expect(await lk.evaluate((el: HTMLElement) => el.offsetHeight)).toBeGreaterThanOrEqual(44);
    }
  }
  await coPhien(page, THAT);
  await page.goto('/');
  await expect(page.locator('#accRow')).toBeHidden({ timeout: 10_000 });
});

test('thẻ hồ sơ trên Góc học CHỈ hiện với tài khoản thật: chưa có phiên và token khách cũ đều ẩn', async ({ browser }) => {
  for (const [ten, access, hien] of [
    ['chưa có phiên', null, false],
    ['phiên khách', KHACH, false],
    ['tài khoản thật', THAT, true],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await giaApi(page, () => ({ status: 200, body: { ok: true } }));
    await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
    if (access) await coPhien(page, access);
    await page.goto('/');
    await expect(page.locator('#side')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#accRow'))[hien ? 'toBeHidden' : 'toBeVisible']({ timeout: 10_000 });
    if (hien) await expect(page.locator('#profile'), ten).toBeVisible();
    else await expect(page.locator('#profile'), ten).toBeHidden();
    await context.close();
  }
});

test('/ide: tài khoản thật chạy trên máy chủ; khách dùng được ngay, chạy trong trình duyệt và không gọi máy chủ; máy chủ lỗi thì chạy trong trình duyệt', async ({ browser }) => {
  test.setTimeout(180_000);
  for (const [ten, access, mayChu] of [
    ['tài khoản thật, máy chủ chạy', THAT, 200],
    ['tài khoản thật, máy chủ tắt', THAT, 503],
    ['khách', null, 200],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await giaApi(page, () => ({ status: 200, body: { ok: true } }));
    let goiMayChu = 0;
    const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
    await page.route(`${API}/api/python/run`, (route) => {
      if (route.request().method() === 'POST') goiMayChu++;
      return route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'POST' } })
        : route.fulfill({
            status: mayChu,
            contentType: 'application/json',
            headers: cors,
            body: JSON.stringify(
              mayChu === 200
                ? { stdout: 'từ máy chủ\n', stderr: '', exitCode: 0, timedOut: false, outputTruncated: false, durationMs: 21 }
                : { error: { status: 503, message: 'tắt', code: 'GRADER_OFFLINE' } },
            ),
          });
    });
    if (access) await coPhien(page, access);
    await page.goto('/ide', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Chạy/ }).first().click();
    if (ten === 'tài khoản thật, máy chủ chạy') {
      await expect(page.getByText('từ máy chủ')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/Chạy trên máy chủ · Python 3\.12/)).toBeVisible();
    } else {
      await expect(page.getByRole('region', { name: 'Kết quả' }).getByText('Mỗi bạn trả 30000.0 đồng')).toBeVisible({ timeout: 120_000 });
      await expect(page.getByText(/Chạy trên máy chủ/)).toHaveCount(0);
      await expect(page.getByText(/chưa sẵn sàng, nên mã này đã chạy trong trình duyệt/)).toHaveCount(access ? 1 : 0);
    }
    expect(goiMayChu, 'chỉ tài khoản thật mới thử máy chủ, đúng một lần').toBe(access ? 1 : 0);
    if (!access) {
      await expect(page.locator('[data-loi-moi-dang-nhap]')).toHaveCount(0);
      const tren = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
      expect(tren.filter((k) => /ide|ho-so|du-an/.test(k)), 'mã của khách nằm lại trên máy').toEqual([]);
    }
    await context.close();
  }
});

test('đăng nhập SAI: hiện câu của backend và KHÔNG lưu phiên', async ({ page }) => {
  await giaApi(page, () => ({ status: 401, body: { error: { message: 'Email/số điện thoại hoặc mật khẩu không đúng' } } }));
  await page.goto('/login');
  await page.getByLabel('Email hoặc số điện thoại').fill('nguoi@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau-sai');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('main').getByRole('alert')).toContainText('không đúng');
  await expect(page).toHaveURL(/\/login$/);
  expect(await luuTru(page)).toBeNull();
});

test('đăng nhập ĐÚNG: gửi một định danh ở field email, lưu phiên, về trang chủ', async ({ page }) => {
  const goi = await giaApi(page, () => ({ status: 200, body: { ok: true, access: THAT, refreshExpiresIn: 3600 } }));
  await page.goto('/login');
  await page.getByLabel('Email hoặc số điện thoại').fill('0912345678');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  const login = goi.find((g) => g.path === '/auth/login');
  expect(login?.method).toBe('POST');
  expect(login?.body).toEqual({ email: '0912345678', password: 'matkhau123' });
  expect(await luuTru(page)).toBe(THAT);
});

test('đổi tab giữ nguyên thứ đã gõ và đổi địa chỉ; khách không thấy dòng "tài khoản khách"; nút mắt hiện mật khẩu', async ({ page }) => {
  await coPhien(page, KHACH);
  const goi = await giaApi(page, () => ({ status: 500, body: {} }));
  await page.goto('/login', { waitUntil: 'networkidle' });
  const dd = page.getByLabel('Email hoặc số điện thoại');
  const mk = page.getByLabel('Mật khẩu', { exact: true });
  await dd.fill('lan@dung.vn');
  await mk.fill('matkhau123');
  await expect(page.locator('main')).not.toContainText(/tài khoản khách/i);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page).toHaveURL(`${ORIGIN}/register`);
  await expect(page.locator('form button[type=submit]')).toHaveText(/Tạo tài khoản/);
  await expect(dd).toHaveValue('lan@dung.vn');
  await expect(mk).toHaveValue('matkhau123');
  await expect(page.locator('main')).not.toContainText(/tài khoản khách/i);
  await expect(mk).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
  await expect(mk).toHaveAttribute('type', 'text');
  await page.locator('main').getByRole('button', { name: 'Đăng nhập', exact: true }).first().click();
  await expect(page).toHaveURL(`${ORIGIN}/login`);
  expect(goi.filter((g) => g.path !== '/api/auth/providers'), 'đổi tab mà đã gọi API').toEqual([]);
});

test('KHÁCH đăng ký: request đi /auth/register, KHÔNG Bearer, không đụng /auth/guest hay upgrade; token khách cũ bị xoá', async ({ page }) => {
  await coPhien(page, KHACH);
  const goi = await giaApi(page, () => ({ status: 200, body: { ok: true, access: THAT, refreshExpiresIn: 3600 } }));
  await page.goto('/register');
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('lan@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page, 'vừa tạo tài khoản mà chưa trả lời khảo sát thì mở khảo sát; bỏ qua được bằng "Để sau"').toHaveURL(new RegExp(`^${ORIGIN}/khao-sat`));
  const dk = goi.find((g) => g.path === '/auth/register');
  expect(dk, 'đăng ký không đi /auth/register').toBeTruthy();
  expect(dk?.auth).toBeNull();
  expect(dk?.body).toEqual({ name: 'Lan', password: 'matkhau123', email: 'lan@dung.vn' });
  expect(goi.some((g) => g.path === '/api/auth/upgrade' || g.path === '/auth/guest')).toBe(false);
  expect(await luuTru(page)).toBe(THAT);
});

test('đăng ký trùng email (409): hiện câu backend, KHÔNG lưu phiên (token khách cũ đã bị xoá từ lúc nạp trang)', async ({ page }) => {
  await coPhien(page, KHACH);
  await giaApi(page, () => ({ status: 409, body: { error: { message: 'Email đã được sử dụng. Hãy đăng nhập bằng tài khoản đó.' } } }));
  await page.goto('/register');
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('co-san@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('main').getByRole('alert')).toContainText('đã được sử dụng');
  expect(await luuTru(page)).toBeNull();
});

test('?next=: đăng nhập xong quay đúng chỗ; next ngoài site (//evil.com, http…) bị bỏ và về trang chủ', async ({ page }) => {
  await giaApi(page, () => ({ status: 200, body: { ok: true, access: THAT, refreshExpiresIn: 3600 } }));
  for (const [next, dich] of [
    ['/ide', /\/ide$/],
    ['//evil.com', /localhost:3000\/$/],
    ['https://evil.com/x', /localhost:3000\/$/],
  ] as const) {
    await page.evaluate(() => localStorage.removeItem('pe_access')).catch(() => {});
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page.getByLabel('Email hoặc số điện thoại').fill('nguoi@dung.vn');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
    await page.locator('form button[type=submit]').click();
    await expect(page).toHaveURL(dich);
    expect(new URL(page.url()).origin).toBe(ORIGIN);
  }
});

test('người ĐÃ đăng nhập vào /login: thấy Đăng xuất (không có form); bấm thì thu hồi phiên và xoá access', async ({ page }) => {
  await coPhien(page, THAT);
  const goi = await giaApi(page, () => ({ status: 200, body: { ok: true } }));
  await page.goto('/login');
  await expect(page.getByText('nguoi@dung.vn')).toBeVisible();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  expect(goi.some((g) => g.path === '/auth/logout' && g.method === 'POST')).toBe(true);
  expect(await luuTru(page)).toBeNull();
});

const BAT_HET = { ok: true, google: true, facebook: true, ghiNho: true, quenMatKhau: true };
const giaCong = (page: Page, khac: (path: string) => { status: number; body: unknown } = () => ({ status: 200, body: { ok: true } })) =>
  giaApi(page, (path) => (path === '/api/auth/providers' ? { status: 200, body: BAT_HET } : khac(path)));

test('máy chủ chưa bật gì: không nút Google/Facebook, không "Quên mật khẩu?", không ô ghi nhớ', async ({ page }) => {
  await giaApi(page, () => ({ status: 404, body: {} }));
  await page.goto('/login', { waitUntil: 'networkidle' });
  await expect(page.getByRole('link', { name: /Google|Facebook/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Quên mật khẩu?' })).toHaveCount(0);
  await expect(page.getByLabel('Ghi nhớ phiên học')).toHaveCount(0);
});

for (const rong of [390, 1440]) {
  test(`bật hết (${rong}px): đủ nút ≥ 44px, trỏ đúng máy chủ; bỏ ghi nhớ gửi remember:false`, async ({ page }) => {
    await page.setViewportSize({ width: rong, height: 860 });
    const goi = await giaCong(page, () => ({ status: 200, body: { ok: true, access: THAT, refreshExpiresIn: 3600 } }));
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByRole('link', { name: 'Google' })).toHaveAttribute('href', `${API}/auth/google`);
    await expect(page.getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', `${API}/auth/facebook`);
    for (const el of await page.locator('main a, main button, main label:has(input[type=checkbox])').all()) {
      const cao = await el.evaluate((e) => (e as HTMLElement).offsetHeight);
      expect(cao, (await el.innerText()).trim() || 'nút').toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(rong);
    await page.getByLabel('Ghi nhớ phiên học').uncheck();
    await page.getByLabel('Email hoặc số điện thoại').fill('nguoi@dung.vn');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
    await page.locator('form button[type=submit]').click();
    await expect(page).toHaveURL(`${ORIGIN}/`);
    expect(goi.find((g) => g.path === '/auth/login')?.body).toEqual({ email: 'nguoi@dung.vn', password: 'matkhau123', remember: false });
    expect(await page.evaluate(() => localStorage.getItem('pe_tam'))).toBe('1');
  });
}

test('quên mật khẩu → gửi email → đặt lại bằng token trong liên kết', async ({ page }) => {
  const goi = await giaCong(page, (path) =>
    path === '/api/auth/forgot-password' ? { status: 200, body: { ok: true, message: 'Nếu email này có tài khoản, liên kết đã được gửi.' } } : { status: 200, body: { ok: true } },
  );
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Quên mật khẩu?' }).click();
  await page.getByLabel('Email đã đăng ký').fill('lan@dung.vn');
  await page.getByRole('button', { name: 'Gửi liên kết đặt lại' }).click();
  await expect(page.getByRole('status')).toContainText('đã được gửi');
  expect(goi.find((g) => g.path === '/api/auth/forgot-password')?.body).toEqual({ email: 'lan@dung.vn' });

  await page.goto('/reset-password#token=5.999.abc');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('matkhau-moi-1');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau-moi-1');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByRole('status')).toContainText('Đã đổi mật khẩu');
  expect(goi.find((g) => g.path === '/api/auth/reset-password')?.body).toEqual({ token: '5.999.abc', password: 'matkhau-moi-1' });

  await page.goto('/reset-password');
  await expect(page.locator('main').getByRole('alert')).toContainText('thiếu mã');
});

test('quay về từ Google: lấy phiên bằng cookie, KHÔNG nhận token trong địa chỉ', async ({ page }) => {
  const goi = await giaCong(page, () => ({ status: 200, body: { ok: true, access: THAT, refreshExpiresIn: 3600 } }));
  await page.goto(`/auth/callback#access=${token('ke-xau@x.vn')}`);
  await expect(page).toHaveURL(`${ORIGIN}/`);
  expect(goi.some((g) => g.path === '/auth/refresh' && g.method === 'POST')).toBe(true);
  expect(await luuTru(page)).toBe(THAT);
});

test('đăng nhập mạng xã hội hỏng: câu theo mã, KHÔNG hiện chữ lấy từ địa chỉ', async ({ page }) => {
  await giaCong(page);
  for (const duong of [
    '/auth/callback#error=oauth_failed&reason=co_mat_khau&message=Goi%200900',
    '/login?error=facebook_failed&reason=co_mat_khau&message=Goi%200900',
  ]) {
    await page.goto(duong, { waitUntil: 'networkidle' });
    const loi = page.locator('main').getByRole('alert');
    await expect(loi).toContainText('đã đăng ký bằng mật khẩu');
    await expect(page.locator('main')).not.toContainText('0900');
  }
  expect(await luuTru(page)).toBeNull();
});

const BON_MAN = ['/login', '/register', '/reset-password#token=5.999.abc', '/auth/callback#error=oauth_failed'];
const chonDai = (page: Page) => page.addInitScript(() => localStorage.setItem('pe-giao-dien', 'thien-van'));
const nenCua = (page: Page) => page.locator('main').evaluate((el) => getComputedStyle(el).backgroundImage);

test('Đài thiên văn CHƯA mở (lofi, hoặc đã chọn mà không có cookie xem trước): giữ cảnh lofi, không tải tệp nào của đài', async ({ browser }) => {
  for (const chon of [false, true]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const cuaDai: string[] = [];
    page.on('request', (r) => {
      if (/\/dai-thien-van\/|eb-garamond/.test(r.url())) cuaDai.push(r.url());
    });
    await giaCong(page);
    if (chon) await chonDai(page);
    for (const duong of BON_MAN) {
      await page.goto(duong, { waitUntil: 'networkidle' });
      expect(await nenCua(page), duong).toContain('room-blur');
    }
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Mở cửa vào Bàn học');
    await expect(page.getByRole('button', { name: 'Hiện mật khẩu' })).toHaveText('🙈', { useInnerText: true });
    await expect(page.locator('form button[type=submit]')).toContainText('🔑', { useInnerText: true });
    expect(cuaDai, `đã chọn=${chon}`).toEqual([]);
    await context.close();
  }
});

test('Đài thiên văn MỞ (cookie xem trước): bốn màn đổi cảnh, giữ sàn 16px và 44px ở 390 và 1440; điện thoại ngang không đẩy nút gửi xuống như khi thiếu khối @media', async ({ browser }) => {
  const mo = async (rong: number, cao: number, xemTruoc: boolean) => {
    const context = await browser.newContext({ viewport: { width: rong, height: cao } });
    if (xemTruoc) await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: ORIGIN }]);
    const page = await context.newPage();
    await giaCong(page);
    if (xemTruoc) await chonDai(page);
    return { context, page };
  };

  for (const rong of [390, 1440]) {
    const { context, page } = await mo(rong, 860, true);
    for (const duong of BON_MAN) {
      const o = `${duong} ${rong}px`;
      await page.goto(duong, { waitUntil: 'networkidle' });
      await expect(page.locator('html'), o).toHaveAttribute('data-tv-dot', '2');
      await expect(page.locator('main'), o).toHaveAttribute('data-tv-surface', '2');
      expect(await nenCua(page), o).toContain('phong-mo.webp');
      expect(await page.locator('main > div').evaluate((el) => getComputedStyle(el).backgroundColor), o).toBe('rgb(251, 245, 227)');
      for (const el of await page.locator('main input:not([type=checkbox])').all()) {
        const [px, h] = await el.evaluate((e: HTMLElement) => [parseFloat(getComputedStyle(e).fontSize), e.offsetHeight]);
        expect(px, `ô nhập ${o}`).toBeGreaterThanOrEqual(16);
        expect(h, `ô nhập ${o}`).toBeGreaterThanOrEqual(44);
      }
      const dich = await page.locator('main a, main button, main label:has(input[type=checkbox])').all();
      expect(dich.length, o).toBeGreaterThan(0);
      for (const el of dich) {
        const [h, w] = await el.evaluate((e: HTMLElement) => [e.offsetHeight, e.offsetWidth]);
        expect(Math.min(h, w), `đích bấm "${(await el.innerText()).trim()}" ở ${o}`).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), o).toBeLessThanOrEqual(rong);
    }
    await page.goto('/login', { waitUntil: 'networkidle' });
    const tieuDe = page.getByRole('heading', { level: 1 });
    await expect(tieuDe).toHaveAccessibleName('Mở cửa Đài thiên văn');
    expect(await tieuDe.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('EB Garamond');
    await expect(page.locator('form button[type=submit]')).toHaveText('Đăng nhập', { useInnerText: true });
    const mat = page.getByRole('button', { name: /mật khẩu$/ });
    await expect(mat).toHaveText('Hiện', { useInnerText: true });
    await mat.click();
    await expect(mat).toHaveText('Ẩn', { useInnerText: true });
    await context.close();
  }

  const day: number[] = [];
  for (const xemTruoc of [false, true]) {
    const { context, page } = await mo(844, 390, xemTruoc);
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByLabel('Ghi nhớ phiên học')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    day.push(await page.locator('form button[type=submit]').evaluate((e: HTMLElement) => e.getBoundingClientRect().bottom));
    await context.close();
  }
  expect(day[1], `đáy nút gửi: lofi ${day[0]}, đài ${day[1]}`).toBeLessThanOrEqual(day[0] + 6);
});

test('khách mở bài 4 của khoá Python, một khoá tĩnh và dự án lớn: lời mời đăng nhập đọc được, có next, KHÔNG gọi API nội dung', async ({ page }) => {
  const goi = await giaApi(page, () => ({ status: 403, body: { error: { code: 'LOGIN_REQUIRED' } } }));
  for (const [duong, tinhNang] of [
    ['/lesson/python_advanced?lesson=3', 'bai-tiep'],
    ['/lesson/database?lesson=0', 'khoa-tinh'],
    ['/du-an/bao-cao-doanh-thu', 'du-an'],
  ] as const) {
    await page.goto(duong);
    const moi = page.locator(`[data-loi-moi-dang-nhap="${tinhNang}"]`);
    await expect(moi, duong).toBeVisible({ timeout: 30_000 });
    const dangNhap = moi.getByRole('link', { name: 'Đăng nhập' });
    await expect(dangNhap).toHaveAttribute('href', `/login?next=${encodeURIComponent(duong)}`);
    await expect(moi.getByRole('link', { name: 'Tạo tài khoản' })).toHaveAttribute('href', `/register?next=${encodeURIComponent(duong)}`);
    expect((await dangNhap.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  const tuongPhan = await page.locator('[data-loi-moi-dang-nhap="du-an"] h2').evaluate((el) => {
    const so = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const sang = ([r, g, b]: number[]) => [r, g, b].map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
    let nen: Element | null = el;
    while (nen && so(getComputedStyle(nen).backgroundColor)[3] === 0) nen = nen.parentElement;
    const [a, b] = [sang(so(getComputedStyle(el).color)), sang(so(getComputedStyle(nen ?? document.body).backgroundColor))];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(tuongPhan, 'chữ của lời mời chìm vào nền tối').toBeGreaterThanOrEqual(4.5);
  const noiDung = goi.filter((g) => /\/(lessons|hoc-thu|user|enrolled|enroll)\b/.test(g.path));
  expect(noiDung, 'khách bị chặn mà vẫn gọi API nội dung / hồ sơ').toEqual([]);
  expect(goi.some((g) => g.path === '/auth/guest' || g.method !== 'GET' && g.path.startsWith('/api/'))).toBe(false);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'theme' && k !== 'pe-da-chao' && !k.startsWith('pe-giao-dien') && !k.startsWith('pe-goc-hoc')))).toEqual([]);
});
