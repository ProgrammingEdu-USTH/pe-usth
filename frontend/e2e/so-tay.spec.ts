// Sổ tay (/so-tay) trên trình duyệt THẬT: dây đèn bài đã đi qua và cuốn sổ việc tự làm được. API giả bằng page.route.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts so-tay
import { expect, test, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';
const NGAY = 864e5;
const token = ['h', Buffer.from(JSON.stringify({ sub: 7, email: 'lan@example.com' })).toString('base64url'), 's'].join('.');
const giai = (truoc: number, o: Record<string, unknown> = {}) => ({ k: 'tu-lam', luc: Date.now() - truoc * NGAY, lan: 1, xong: 1, dau: Date.now() - truoc * NGAY, ...o });

/** `soBai`: số bài máy chủ báo đã xong; null là chưa có phiên, 'hong' là máy chủ lỗi. `muc` là sổ kết quả của Đấu trường trên máy. */
async function dung(page: Page, soBai: number | null | 'hong', muc: Record<string, unknown> = {}) {
  const goi: string[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
    const p = new URL(req.url()).pathname;
    if (p !== '/health') goi.push(`${req.method()} ${p}`);
    const tra = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    if (soBai === 'hong') return tra({}, 500);
    if (p === '/api/me/overview') {
      const so = Array.from({ length: soBai ?? 0 }, (_, i) => i + 1);
      return tra({ ok: true, xp: 0, enrolled: [{ id: 'python_advanced', completedLessons: so.length, completedLessonNumbers: so }], mastered_units: { python_advanced: [] } });
    }
    if (p === '/api/survey') return tra({ ok: true, survey: null });
    return tra({}, 404);
  });
  await page.addInitScript(([t, m]) => {
    if (t) localStorage.setItem('pe_access', t);
    const k = `pe-dau-truong-v1${t ? ':u7' : ''}`;
    if (!localStorage.getItem(k)) localStorage.setItem(k, m!);
  }, [soBai === null ? null : token, JSON.stringify({ v: 1, luot: {}, muc })]);
  return goi;
}
const viec = (page: Page, ten: RegExp) => page.locator('main').getByRole('button', { name: ten });
const DUYET = /^Đi qua từng dòng rồi gom kết quả/;
const khongTran = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test('đi qua 16 bài mà chưa giải đề nào: đèn sáng 16, sổ không ghi việc nào là làm được', async ({ page }) => {
  await dung(page, 16);
  await page.goto('/so-tay');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bạn đã đi qua 16 trên 18 bài.');
  await expect(page.locator('main ol [data-sang]')).toHaveCount(16);
  await expect(page.locator('main [data-muc="de-la"], main [data-muc="nho-lau"]')).toHaveCount(0);
  await expect(page.locator('main [data-muc="dang-tap"]')).toHaveCount(7);
});

test('chưa có phiên: 0 lời gọi máy chủ, sổ trắng, một nút vào bài 1', async ({ page }) => {
  const goi = await dung(page, null);
  await page.goto('/so-tay');
  await expect(page.locator('main header a')).toHaveText(/^Vào bài 1:/);
  await expect(page.locator('main [data-muc="chua-toi"]')).toHaveCount(8);
  await page.waitForLoadState('networkidle');
  expect(goi).toEqual([]);
});

test('máy chủ lỗi: nói chưa đọc được, không vẽ 18 bóng tắt, sổ trên máy vẫn đọc được', async ({ page }) => {
  await dung(page, 'hong', { 'viet/PY14-di-tre': giai(3) });
  await page.goto('/so-tay');
  await expect(page.getByRole('status')).toContainText('Bài đã học vẫn được giữ');
  await expect(page.locator('main ol')).toHaveCount(0);
  await expect(viec(page, DUYET)).toContainText('Làm được đề lạ');
  await expect(page.locator('main')).not.toContainText('Chưa tới');
});

for (const [ten, viewport] of [['điện thoại', { width: 390, height: 664 }], ['điện thoại nhỏ', { width: 320, height: 568 }], ['máy tính', { width: 1440, height: 900 }]] as const) {
  test(`${ten}: từ cuốn sổ ở Góc học tới đúng đề còn dở, giải xong quay lại thì sổ đã đổi`, async ({ browser }) => {
    const cham = ten !== 'máy tính';
    const ctx = await browser.newContext({ viewport, hasTouch: cham, isMobile: cham });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.addInitScript(() => localStorage.setItem('pe-da-chao', '1'));
    await dung(page, 16, { 'viet/PY14-di-tre': giai(20), 'viet/PY15-heo-dat': { k: 'chua-duoc', luc: Date.now() - NGAY, lan: 1 } });
    await page.goto('/#practice');
    const mo = page.getByRole('link', { name: 'Mở cuốn sổ' });
    await expect(mo).toBeInViewport({ ratio: 1 });
    await mo.click();
    await expect(page).toHaveURL(/\/so-tay$/);

    await viec(page, DUYET).click();
    const o = page.locator('main li[data-muc]').filter({ has: page.getByRole('button', { name: DUYET }) });
    await expect(o.locator('[data-vi="dau-truong:viet/PY14-di-tre"]')).toContainText('Đếm người đi trễ');
    await expect(o.locator('[data-vi="dau-truong:viet/PY15-heo-dat"]')).toContainText('Còn dở');
    for (const b of await page.locator('main button:visible, main a:visible').all()) {
      expect(await b.evaluate((el: HTMLElement) => Math.min(el.offsetHeight, el.offsetWidth)), await b.innerText()).toBeGreaterThanOrEqual(viewport.width < 375 ? 40 : 44);
    }
    await khongTran(page);

    const lam = o.getByRole('link', { name: /^Làm tiếp/ });
    await expect(lam).toHaveAttribute('href', '/goc-hoc/may-tinh/arena.html#muc=viet/PY15-heo-dat');
    await lam.click();
    await expect(page).toHaveURL(/arena\.html/);
    /* Đấu trường ghi sổ khi giải xong; ở đây gọi đúng hàm ghi của nó thay cho việc gõ lời giải. */
    await page.evaluate(async () => {
      const m = await import(/* webpackIgnore: true */ `${location.origin}/goc-hoc/may-tinh/arena/nhat-ky.js`);
      m.ghi('viet/PY15-heo-dat', 'tu-lam');
    });
    await page.goto('/so-tay');
    await expect(viec(page, DUYET)).toContainText('Còn nhớ sau 20 ngày');
    expect(loi).toEqual([]);
    await ctx.close();
  });
}
