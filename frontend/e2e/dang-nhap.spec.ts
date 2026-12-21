// Đăng nhập / đăng ký / đăng xuất trên trình duyệt THẬT, API giả bằng page.route — không cần backend hay DB.
//
// Canh những thứ mà unit test (lõi `auth-session.ts`) không thấy được:
//  · trang CÔNG KHAI mở ra KHÔNG gọi một lời nào tới API (bot quét web rơi vào đây);
//  · luồng thật: điền form → đúng request → lưu phiên → về trang chủ;
//  · T-03: không còn tài khoản khách — đăng ký LUÔN đi `/auth/register` không kèm Bearer; token khách CŨ còn ở máy bị xoá khi nạp trang;
//    đăng nhập xong quay về đúng chỗ theo `?next=` (chỉ đường nội bộ);
//    /ide đóng với khách (lời mời đăng nhập, 0 lời gọi), mở với tài khoản thật;
//  · người đã đăng nhập vào `/login` thấy nút Đăng xuất chứ không thấy form, và bấm thì phiên ở máy bị xoá.
import { expect, test, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';

const token = (email: string, loai?: string) =>
  ['h', Buffer.from(JSON.stringify({ sub: 7, email, ...(loai ? { loai } : {}) })).toString('base64url'), 's'].join('.');
// Token của tài khoản khách CŨ (trước T-03): nay bị coi là khách và bị xoá khỏi máy khi nạp trang.
const KHACH = token('guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local');
const THAT = token('nguoi@dung.vn', 'nguoi-dung');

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
    // T-03: máy chủ thật trả 403 GUEST_DISABLED cho hai đường cũ; frontend không được gọi chúng.
    const r = path === '/auth/guest' || path === '/api/auth/upgrade'
      ? { status: 403, body: { error: { code: 'GUEST_DISABLED' } } }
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
  // Chỉ được phép MỘT loại lời gọi: hỏi máy chủ đang bật gì, không token (không tạo khách).
  expect(goi.filter((g) => g.path !== '/api/auth/providers'), 'trang công khai mở ra mà đã gọi API khác').toEqual([]);
  expect(goi.every((g) => g.method === 'GET' && g.auth === null)).toBe(true);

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

// 02/12/2026 (chủ dự án báo): phiên KHÁCH cũng là "có phiên", nên thẻ hồ sơ góc trái trên từng in
// "Khách DB8F · 0 XP · đã xong 0/179 bài" như một hồ sơ thật cho người chưa đăng nhập.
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
    // Chờ engine áp số xong: hàng Đăng nhập là thứ cùng hàm đó đặt (ẩn với tài khoản thật).
    await expect(page.locator('#side')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#accRow'))[hien ? 'toBeHidden' : 'toBeVisible']({ timeout: 10_000 });
    if (hien) await expect(page.locator('#profile'), ten).toBeVisible();
    else await expect(page.locator('#profile'), ten).toBeHidden();
    await context.close();
  }
});

// 02/12/2026 (chủ dự án quyết): /ide chạy trên máy chấm Azure CHỈ với tài khoản thật; khách chạy trong trình duyệt
// và không gọi mạng; máy chủ lỗi thì chạy lại trong trình duyệt và nói vì sao.
test('/ide: tài khoản thật chạy trên máy chủ; khách bị chặn bằng lời mời đăng nhập (0 lời gọi); máy chủ lỗi thì chạy trong trình duyệt', async ({ browser }) => {
  test.setTimeout(180_000);
  for (const [ten, access, mayChu] of [
    ['tài khoản thật, máy chủ chạy', THAT, 200],
    ['tài khoản thật, máy chủ tắt', THAT, 503],
    ['khách', null, 200],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await giaApi(page, () => ({ status: 200, body: { ok: true } }));
    // Route này đăng ký SAU giaApi nên thắng nó (Playwright khớp route mới nhất trước): đếm ở ĐÂY.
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
    if (ten === 'khách') {
      // T-03: /ide đóng với khách — thấy lời mời, không có nút Chạy, không lời gọi máy chủ nào.
      await expect(page.locator('[data-loi-moi-dang-nhap="ide"]')).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', /\/login\?next=%2Fide/);
      await expect(page.getByRole('button', { name: /Chạy/ })).toHaveCount(0);
      expect(goiMayChu).toBe(0);
      await context.close();
      continue;
    }
    await page.getByRole('button', { name: /Chạy/ }).first().click();
    if (ten === 'tài khoản thật, máy chủ chạy') {
      await expect(page.getByText('từ máy chủ')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/Chạy trên máy chủ · Python 3\.12/)).toBeVisible();
    } else {
      // Pyodide trong trình duyệt in đúng câu của mã mặc định. Tìm TRONG ô Kết quả: khung xem trước mã lúc Monaco
      // còn tải cũng là <pre> chứa câu này, khớp nhầm nó thì dòng thông báo bên dưới chỉ được chờ 5 giây.
      await expect(page.getByRole('region', { name: 'Kết quả' }).getByText('Xin chào, Programming EDU!')).toBeVisible({ timeout: 120_000 });
      await expect(page.getByText(/Chạy trên máy chủ/)).toHaveCount(0);
      await expect(page.getByText(/chưa sẵn sàng, nên mã này đã chạy trong trình duyệt/)).toBeVisible();
    }
    expect(goiMayChu, 'tài khoản thật phải thử máy chủ đúng một lần').toBe(1);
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
  await expect(page).toHaveURL(`${ORIGIN}/`);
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

// T-03: Quán Mây gắn `/login?next=%2Fquan-may%23ep4`. Chỉ đường nội bộ được nhận; mọi giá trị khác về `/`.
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

// ── 01/12/2026: "Ghi nhớ phiên học", "Quên mật khẩu?", Google/Facebook (chỉ hiện khi máy chủ báo bật) ──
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

// ── Giao diện "Đài thiên văn" của bốn màn này (đợt 2, #60) ──
// Đã chọn theme là chưa đủ: cổng phải mở (hằng số bật hoặc máy có cookie xem trước). Đo giá trị TÍNH RA trên
// trình duyệt, vì `auth-thien-van.test.mjs` chỉ đọc CSS tĩnh.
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
      // tờ giấy lấy token của theme (--ds-card ban ngày), không phải thẻ trắng của lofi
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
    await expect(page.locator('form button[type=submit]')).toHaveText('Đăng nhập', { useInnerText: true }); // hết hình 🔑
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
  // Đo trên Windows: hai bản bằng nhau. Chừa 6px vì lofi dùng phông của hệ điều hành còn đài tự mang phông.
  expect(day[1], `đáy nút gửi: lofi ${day[0]}, đài ${day[1]}`).toBeLessThanOrEqual(day[0] + 6);
});

// T-03: khách chỉ học thử 3 bài đầu của khoá Python. Từ bài 4 trở đi và mọi khoá khác: lời mời đăng nhập, không lời gọi
// nội dung nào, và hai nút mang `?next=` về đúng bài đang đứng.
test('khách mở bài 4 của khoá Python và một khoá tĩnh: lời mời đăng nhập có next, KHÔNG gọi API nội dung', async ({ page }) => {
  const goi = await giaApi(page, () => ({ status: 403, body: { error: { code: 'LOGIN_REQUIRED' } } }));
  for (const [duong, tinhNang] of [
    ['/lesson/python_advanced?lesson=3', 'bai-tiep'],
    ['/lesson/database?lesson=0', 'khoa-tinh'],
  ] as const) {
    await page.goto(duong);
    const moi = page.locator(`[data-loi-moi-dang-nhap="${tinhNang}"]`);
    await expect(moi, duong).toBeVisible({ timeout: 30_000 });
    const dangNhap = moi.getByRole('link', { name: 'Đăng nhập' });
    await expect(dangNhap).toHaveAttribute('href', `/login?next=${encodeURIComponent(duong)}`);
    await expect(moi.getByRole('link', { name: 'Tạo tài khoản' })).toHaveAttribute('href', `/register?next=${encodeURIComponent(duong)}`);
    expect((await dangNhap.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  const noiDung = goi.filter((g) => /\/(lessons|hoc-thu|user|enrolled|enroll)\b/.test(g.path));
  expect(noiDung, 'khách bị chặn mà vẫn gọi API nội dung / hồ sơ').toEqual([]);
  expect(goi.some((g) => g.path === '/auth/guest' || g.method !== 'GET' && g.path.startsWith('/api/'))).toBe(false);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'theme' && !k.startsWith('pe-giao-dien') && !k.startsWith('pe-goc-hoc')))).toEqual([]);
});
