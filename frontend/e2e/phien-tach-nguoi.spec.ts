// Phiên tách theo người (T-03, #140) trên trình duyệt THẬT: hai tab, sự kiện `storage` và Web Locks là của trình
// duyệt, không phải bản giả như ở unit test. API giả bằng context.route — không cần backend hay DB.
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = process.env.E2E_BASE_URL || 'http://localhost:3000';

const token = (sub: number, email: string, lan = 1) =>
  ['h', Buffer.from(JSON.stringify({ sub, email, lan, loai: 'nguoi-dung' })).toString('base64url'), 's'].join('.');
const A = token(7, 'a@dung.vn');
const A_MOI = token(7, 'a@dung.vn', 2);
const B = token(8, 'b@dung.vn');

type Tra = { status: number; body: unknown };

async function giaApi(context: BrowserContext, traLoi: (path: string) => Tra | Promise<Tra>) {
  const goi: string[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await context.route(`${API}/**`, async (route: Route) => {
    const req = route.request();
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
    const path = new URL(req.url()).pathname;
    goi.push(path);
    const r = await traLoi(path);
    // Trang gửi lời gọi có thể đã tải lại trong lúc ta giữ response.
    await route
      .fulfill({ status: r.status, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) })
      .catch(() => {});
  });
  return goi;
}

const luu = (page: Page) => page.evaluate(() => localStorage.getItem('pe_access'));
const datToken = (page: Page, access: string) =>
  page.evaluate((a) => {
    localStorage.setItem('pe_access', a);
    document.cookie = 'pe_has_session=1; path=/';
  }, access);
/** Dấu cắm vào tài liệu đang mở: còn dấu = trang CHƯA tải lại. */
const camDau = (page: Page) => page.evaluate(() => void ((window as unknown as { dau: number }).dau = 1));
const conDau = (page: Page) => page.evaluate(() => (window as unknown as { dau?: number }).dau === 1);

/** Hai tab cùng đứng ở /login, cùng đăng nhập bằng A. */
async function haiTab(context: BrowserContext) {
  const x = await context.newPage();
  await x.goto('/login');
  await datToken(x, A);
  await x.reload();
  const y = await context.newPage();
  await y.goto('/login');
  for (const p of [x, y]) await expect(p.getByText('a@dung.vn')).toBeVisible();
  return [x, y] as const;
}

test('đăng xuất hoặc đổi người ở tab này thì tab kia không còn hiện người cũ', async ({ context }) => {
  await giaApi(context, () => ({ status: 200, body: { ok: true } }));
  const [x, y] = await haiTab(context);

  await datToken(y, B);
  await expect(x.getByText('b@dung.vn')).toBeVisible();
  await expect(x.getByText('a@dung.vn')).toHaveCount(0);

  await y.reload();
  await y.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(x.getByLabel('Email hoặc số điện thoại')).toBeVisible();
  await expect(x.getByText('b@dung.vn')).toHaveCount(0);
  expect(await luu(x)).toBeNull();
});

test('gia hạn token của CÙNG một người không làm tab kia tải lại', async ({ context }) => {
  await giaApi(context, () => ({ status: 200, body: { ok: true } }));
  const [x, y] = await haiTab(context);
  await camDau(x);
  await datToken(y, A_MOI);
  await x.waitForTimeout(500);
  expect(await conDau(x)).toBe(true);
});

test('đăng xuất giữa lúc tab khác đang làm mới token: phiên cũ không sống lại', async ({ context }) => {
  let tha = () => {};
  const giu = new Promise<void>((ok) => (tha = ok));
  const goi = await giaApi(context, async (path) => {
    if (path === '/auth/refresh') {
      await giu;
      return { status: 200, body: { access: A_MOI, refreshExpiresIn: 3600 } };
    }
    if (path.startsWith('/api/') && path !== '/api/auth/providers') return { status: 401, body: {} };
    return { status: 200, body: { ok: true } };
  });

  const x = await context.newPage();
  await x.goto('/login');
  await datToken(x, A);
  await x.goto('/'); // Góc học lấy số của người đăng nhập -> 401 -> refresh (đang bị giữ)
  await expect.poll(() => goi.includes('/auth/refresh')).toBe(true);

  const y = await context.newPage();
  await y.goto('/login');
  await y.getByRole('button', { name: 'Đăng xuất' }).click();
  tha();

  await expect.poll(() => goi.includes('/auth/logout')).toBe(true);
  await y.waitForTimeout(1000);
  for (const p of [x, y]) {
    expect(await luu(p)).toBeNull();
    expect(await p.evaluate(() => document.cookie)).not.toContain('pe_has_session');
  }
  expect(goi).not.toContain('/auth/guest');
});
