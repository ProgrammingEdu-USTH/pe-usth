// Đăng nhập / đăng ký / đăng xuất trên trình duyệt THẬT, API giả bằng page.route — không cần backend hay DB.
//
// Canh những thứ mà unit test (lõi `auth-session.ts`) không thấy được:
//  · trang CÔNG KHAI mở ra KHÔNG gọi một lời nào tới API (bot quét web rơi vào đây; `apiFetch` gặp 401 là tự tạo khách);
//  · luồng thật: điền form → đúng request → lưu phiên → về trang chủ;
//  · khách bấm Đăng ký thì request đi `/api/auth/upgrade` KÈM Bearer của khách (giữ tiến độ), không phải `/auth/register`;
//  · người đã đăng nhập vào `/login` thấy nút Đăng xuất chứ không thấy form, và bấm thì phiên ở máy bị xoá.
import { expect, test, type Page, type Route } from '@playwright/test';

import { PHONG_CU } from '../src/lib/dai-thien-van/cau-hinh';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';

const token = (email: string) =>
  ['h', Buffer.from(JSON.stringify({ sub: 7, email })).toString('base64url'), 's'].join('.');
const KHACH = token('guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local');
const THAT = token('nguoi@dung.vn');

type Goi = { method: string; path: string; auth: string | null; body: unknown };

/** Giả API; `traLoi` quyết định phản hồi riêng cho /auth/*, còn lại trả 200 rỗng để trang chủ dựng được. */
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
    // Gateway thật không phục vụ /auth/upgrade ở gốc (chỉ /api/auth/upgrade): giả đúng như vậy, không thì spec xanh trong khi production 404.
    const r = path === '/auth/upgrade'
      ? { status: 404, body: {} }
      : /^[/](api[/])?auth[/]/.test(path)
        ? traLoi(path, req.method())
        : { status: 200, body: { ok: true } };
    return route.fulfill({ status: r.status, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  return goi;
}

// `main` chứ không `page`: Next tự thêm một `role="alert"` (bộ thông báo chuyển trang) nên getByRole('alert') trên cả trang trúng hai phần tử.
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
  expect(goi, 'trang công khai mở ra mà đã gọi API').toEqual([]);

  // Lối vào ở hồ sơ Góc học cũng là đích bấm (đo 34px trên production 28/11/2026). `offsetHeight`, không phải
  // getBoundingClientRect: cảnh đang có hoạt ảnh vào màn. Mở bằng `#phone` chứ không bấm: cú bấm rơi vào màn
  // mở đầu thì engine bỏ qua và ca đỏ oan.
  await page.goto('/#phone', { waitUntil: 'networkidle' });
  for (const path of ['/register', '/login']) {
    const lk = page.locator(`.act a[href="${path}"]`);
    await expect(lk).toBeVisible();
    const cao = await lk.evaluate((el: HTMLElement) => el.offsetHeight);
    expect(cao, `liên kết ${path} trong hồ sơ Góc học thấp hơn 44px`).toBeGreaterThanOrEqual(44);
  }
});

// 30/11/2026: người dùng không tìm thấy đăng nhập — lối vào chỉ nằm trong hồ sơ. Trang chủ phải HIỆN hai nút ngay,
// không cần bấm hay cuộn (máy tính và điện thoại); tài khoản thật thì ẩn.
test('trang chủ hiện "Đăng nhập" và "Tạo tài khoản" không cần bấm; đã đăng nhập thì ẩn', async ({ page }) => {
  await giaApi(page, () => ({ status: 200, body: { ok: true } }));
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(PHONG_CU);
    for (const ten of ['Đăng nhập', 'Tạo tài khoản']) {
      const lk = page.locator('#accRow').getByRole('link', { name: ten });
      await expect(lk, `${ten} không nằm trong màn ${width}px`).toBeInViewport({ ratio: 1, timeout: 10_000 });
      expect(await lk.evaluate((el: HTMLElement) => el.offsetHeight)).toBeGreaterThanOrEqual(44);
    }
  }
  await coPhien(page, THAT);
  await page.goto(PHONG_CU);
  await expect(page.locator('#accRow')).toBeHidden({ timeout: 10_000 });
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

// 30/11/2026: giao diện thẻ cửa của nhánh test — hai tab trên cùng một form, không có dòng ghi chú tài khoản khách
// (người dùng yêu cầu bỏ). Tab và nút gửi cùng chữ "Đăng nhập" nên nút gửi tìm bằng `form button[type=submit]`.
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
  expect(goi, 'đổi tab mà đã gọi API').toEqual([]);
});

test('KHÁCH đăng ký: request đi /api/auth/upgrade kèm Bearer của khách, phiên được thay', async ({ page }) => {
  await coPhien(page, KHACH);
  const goi = await giaApi(page, () => ({ status: 200, body: { ok: true, upgraded: true, access: THAT, refreshExpiresIn: 3600 } }));
  await page.goto('/register');
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('lan@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  const up = goi.find((g) => g.path === '/api/auth/upgrade');
  expect(up, 'khách đăng ký mà không đi /api/auth/upgrade — tiến độ sẽ ở lại tài khoản khách').toBeTruthy();
  expect(up?.auth).toBe(`Bearer ${KHACH}`);
  expect(up?.body).toEqual({ name: 'Lan', password: 'matkhau123', email: 'lan@dung.vn' });
  expect(goi.some((g) => g.path === '/auth/register')).toBe(false);
  expect(await luuTru(page)).toBe(THAT);
});

test('đăng ký trùng email (409): hiện câu backend, KHÔNG thay phiên khách', async ({ page }) => {
  await coPhien(page, KHACH);
  await giaApi(page, () => ({ status: 409, body: { error: { message: 'Email đã được sử dụng. Hãy đăng nhập bằng tài khoản đó.' } } }));
  await page.goto('/register');
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('co-san@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('main').getByRole('alert')).toContainText('đã được sử dụng');
  expect(await luuTru(page)).toBe(KHACH);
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
