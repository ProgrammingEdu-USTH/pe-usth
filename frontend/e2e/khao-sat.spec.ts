// Khảo sát (/khao-sat) trên trình duyệt THẬT: trả lời, thấy chỗ bắt đầu, rồi Góc học mở đúng bài đó. API giả bằng page.route;
// khách chưa đăng nhập thì cả luồng phải chạy mà không gọi máy chủ lần nào.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts "khao-sat\.spec"
import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';
const KHO: { id: string; de: string; dapAn: string }[] = JSON.parse(readFileSync(path.join(__dirname, '../src/lib/ho-so/cau-hoi.json'), 'utf8'));
const token = (email: string) => ['h', Buffer.from(JSON.stringify({ sub: 7, email })).toString('base64url'), 's'].join('.');

type Goi = { method: string; path: string; body: unknown };
async function giaApi(page: Page, tra: (path: string, method: string) => { status?: number; body: unknown } | null = () => null) {
  const goi: Goi[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
    const p = new URL(req.url()).pathname; // /health là lượt đánh thức máy chủ của mọi trang, không mang gì của người học
    if (p !== '/health') goi.push({ method: req.method(), path: p, body: req.method() === 'POST' ? req.postDataJSON() : null });
    const r = tra(p, req.method()) ?? { status: 404, body: {} };
    return route.fulfill({ status: r.status ?? 200, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  return goi;
}

const tieuDe = (page: Page) => page.locator('main h2').first();
const nut = (page: Page, name: string | RegExp) => page.locator('main').getByRole('button', { name, exact: typeof name === 'string' });

/** Chạm một nút rồi đòi câu mới nằm TRONG màn: `toBeVisible` của Playwright vẫn xanh khi nó ở dưới mép. */
async function chamRoiThay(page: Page, bam: () => Promise<unknown>, chu: string | RegExp) {
  await bam();
  await expect(tieuDe(page)).toContainText(chu);
  await expect.poll(() => tieuDe(page).evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), { message: `"${chu}" nằm ngoài màn` }).toBe(true);
}
const cauDangHoi = async (page: Page) => {
  const de = await tieuDe(page).innerText();
  const cau = KHO.find((k) => de.includes(k.de));
  expect(cau, `câu lạ: ${de}`).toBeTruthy();
  return cau!;
};
const khongTran = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), page.url()).toBeLessThanOrEqual(0);

for (const [ten, viewport] of [['điện thoại', { width: 375, height: 812 }], ['máy tính', { width: 1440, height: 900 }]] as const) {
  test(`${ten}: chọn mục tiêu, trả lời câu ngắn, lá cờ dời, Góc học mở đúng bài đó; không gọi máy chủ`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport, hasTouch: ten === 'điện thoại', isMobile: ten === 'điện thoại' });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    const goi = await giaApi(page);
    await page.goto('/khao-sat');
    await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
    await khongTran(page);

    await chamRoiThay(page, () => nut(page, /^Làm việc với dữ liệu/).click(), 'Việc nào bạn đã tự làm được?');
    for (const b of await page.locator('main button:visible, main a:visible').all()) {
      expect(await b.evaluate((el: HTMLElement) => el.offsetHeight), await b.innerText()).toBeGreaterThanOrEqual(44);
    }
    await nut(page, 'Viết hàm và vòng lặp bằng Python').click();
    await chamRoiThay(page, () => nut(page, 'Tiếp').click(), 'Mỗi tuần bạn học được bao lâu?');
    /* Nút Quay lại của trình duyệt đi đúng một câu, và câu đã chọn còn nguyên. */
    await page.goBack();
    await expect(nut(page, 'Viết hàm và vòng lặp bằng Python')).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await chamRoiThay(page, () => nut(page, '2 tới 4 giờ').click(), 'Bạn thích chuyện nào nhất?');
    await chamRoiThay(page, () => nut(page, 'Bóng đá').click(), 'Bạn đang học năm mấy?');
    await chamRoiThay(page, () => nut(page, 'Năm nhất').click(), 'Câu 1');

    /* Khai mà chưa trả lời câu nào thì chỗ bắt đầu vẫn là bài 1: máy chưa bỏ bài nào giùm. */
    for (let i = 0; i < 12 && await page.getByLabel('Gõ kết quả').count(); i++) {
      const cau = await cauDangHoi(page);
      const o = page.getByLabel('Gõ kết quả');
      expect(await o.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
      await o.fill(cau.dapAn);
      await o.press('Enter');
      const kq = page.locator('main [role="status"]');
      await expect(kq).toContainText('Đúng.');
      await expect.poll(() => kq.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight + 1), { message: 'kết quả nằm dưới mép màn' }).toBe(true);
      await khongTran(page);
      await nut(page, /^(Câu tiếp|Xem kết quả)$/).click();
    }
    await expect(page).toHaveURL(/#ket-qua$/);
    const bai = page.getByRole('link', { name: 'Vào bài này' });
    const href = (await bai.getAttribute('href'))!;
    expect(href).toMatch(/^\/lesson\/python_advanced\?lesson=\d+$/);
    expect(href, 'trả lời đúng hết mà vẫn bắt đầu từ bài 1').not.toBe('/lesson/python_advanced?lesson=0');
    await expect(page.locator('main')).toContainText('bài phía trước vẫn nằm trong lộ trình');
    await expect(page.locator('main')).toContainText('Nó có thể sai, và không phải điểm số.');
    await khongTran(page);
    const lyDo = await page.locator('main h2 + p').innerText();

    await page.goto('/');
    const vao = page.locator('.hero');
    await expect(vao.locator('#heroVi')).toHaveText(lyDo);
    await khongTran(page);
    await page.waitForTimeout(600);
    expect(goi, 'khách làm khảo sát mà có lượt gọi máy chủ').toEqual([]);
    expect(loi).toEqual([]);

    /* Quay lại sau: thấy kết quả, không bị hỏi lại từ đầu. "Học từ bài 1" luôn có, và quay lại chỗ gợi ý cũng vậy. */
    await page.goto('/khao-sat');
    await nut(page, 'Học từ bài 1').click();
    await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
    await nut(page, 'Bắt đầu từ chỗ PE gợi ý').click();
    await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', href);

    /* Tắt gợi ý thì Góc học về đúng như chưa từng khảo sát. */
    await page.getByText('PE biết gì về bạn').click();
    await nut(page, 'Tắt gợi ý').click();
    await page.goto('/');
    await expect(page.locator('#heroTitle')).toHaveText('Bắt đầu học');
    await expect(page.locator('#heroVi')).toBeHidden();
    await ctx.close();
  });
}

test('đổi mục tiêu thì đường học, bài đầu tiên và gợi ý đổi theo; xoá câu trả lời thì máy không còn gì', async ({ page }) => {
  await giaApi(page);
  await page.goto('/khao-sat');
  await nut(page, /^Làm việc với dữ liệu/).click();
  await expect(tieuDe(page)).toContainText('Việc nào');
  await page.goto('/khao-sat');
  const dau = await page.locator('main').getByRole('link', { name: 'Vào bài này' }).getAttribute('href');
  await page.getByText('PE biết gì về bạn').click();
  await nut(page, 'Sửa mục tiêu').click();
  await nut(page, /SQL|cơ sở dữ liệu/i).first().click();
  await expect(page).toHaveURL(/#ket-qua$/);
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', /^\/lesson\/database\?lesson=/);
  expect(dau).toBe('/lesson/python_advanced?lesson=0');
  await page.goto('/');
  await expect(page.locator('#heroVi')).toContainText('mục tiêu bạn chọn');

  await page.goto('/khao-sat');
  await page.getByText('PE biết gì về bạn').click();
  await nut(page, 'Xoá câu trả lời').click();
  await nut(page, 'Xoá').click();
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  expect(await page.evaluate(() => ['pe-ho-so-v1', 'pe-hoi-nhanh-v1'].map((k) => localStorage.getItem(k)))).toEqual([null, null]);
});

test('"Để sau" là không hỏi nữa; bàn phím đi hết được một câu', async ({ page }) => {
  await giaApi(page);
  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toBeVisible();
  await page.getByRole('link', { name: 'Để sau' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(page.locator('#heroKhac')).toHaveAttribute('href', '/khao-sat');
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('pe-ho-so-v1')))!)).toMatchObject({ khaoSat: null });

  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  await nut(page, /^Làm việc với dữ liệu/).focus();
  await page.keyboard.press('Enter');
  await expect(tieuDe(page)).toContainText('Việc nào');
  await expect(tieuDe(page), 'đổi câu mà tiêu điểm nằm lại ở nút đã mất').toBeFocused();
});

test('một bài viết mã chưa chạy đúng: Góc học nói đúng bài đó và có lối học tiếp', async ({ page }) => {
  await giaApi(page);
  await page.addInitScript(() => {
    localStorage.setItem('pe-ho-so-v1', JSON.stringify({ v: 1, khaoSat: { career_target: 'ai' }, luc: 5 }));
    localStorage.setItem('pe-studio-lesson-v1:-1:machine_learning:2', JSON.stringify({ code: '', submitted: true, done: {}, score: { firstTry: {} } }));
  });
  await page.goto('/');
  await expect(page.locator('#heroTitle')).toHaveText(/^(Ôn lại|Quay lại)$/);
  await expect(page.locator('#heroVi')).toContainText('chưa chạy đúng');
  await expect(page.locator('#heroKhac')).toHaveText(/^Học tiếp: /);
  await expect(page.locator('#heroKhac')).toHaveAttribute('href', /^\/lesson\/\w+\?lesson=\d+$/);
});

test('khách trả lời rồi tạo tài khoản: câu trả lời theo sang, gửi lên máy chủ đúng một lần, không hỏi lại', async ({ page }) => {
  const access = token('lan@dung.vn');
  let daCo: unknown = null;
  const goi = await giaApi(page, (p, m) => {
    if (p.endsWith('/auth/register')) return { body: { ok: true, access, refreshExpiresIn: 3600 } };
    if (p === '/api/survey' && m === 'GET') return { body: { ok: true, survey: daCo, created_at: daCo ? new Date().toISOString() : null } };
    if (p === '/api/me/overview') return { body: { ok: true, enrolled: [] } };
    return p === '/api/survey' ? { body: { ok: true } } : null;
  });
  await page.goto('/khao-sat');
  await nut(page, /^Làm việc với dữ liệu/).click();
  await expect(tieuDe(page)).toContainText('Việc nào');
  await page.goto('/register');
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('lan@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  const gui = () => goi.filter((g) => g.path === '/api/survey' && g.method === 'POST').map((g) => g.body);
  await page.goto('/khao-sat');
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toBeVisible();
  await expect.poll(gui).toEqual([{ career_target: 'du-lieu' }]);
  daCo = { career_target: 'du-lieu' };
  await page.getByText('PE biết gì về bạn').click();
  await expect(page.locator('main')).toContainText('Câu trả lời đã lưu vào tài khoản của bạn.');
  await page.reload();
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(gui()).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('pe-ho-so-v1')), 'ngăn khách phải trống sau khi chuyển').toBeNull();
});
