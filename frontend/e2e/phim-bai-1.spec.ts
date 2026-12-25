import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = new URL(process.env.E2E_BASE_URL || 'http://localhost:3000').origin;

type Row = { sort_order: number; title: string; xp_reward: number; content_json: unknown };
const rows: Row[] = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;

async function mo(page: Page, coPhim = true) {
  const xong: number[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' },
      });
    const p = new URL(req.url()).pathname;
    const tra = (body: unknown) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    if (p === '/api/events/consent') return tra({ ok: true, shouldAsk: false, granted: false, version: 0 });
    const noiDung = /\/lessons\/(\d+)\/content$/.exec(p);
    if (noiDung) {
      const r = rows.find((x) => x.sort_order === Number(noiDung[1]))!;
      return tra({ ok: true, completed: false, lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
    }
    const luu = /\/lessons\/(\d+)\/complete$/.exec(p);
    if (luu) {
      xong.push(Number(luu[1]));
      return tra({ ok: true, xpGained: 15, alreadyCompleted: false, newAchievements: [] });
    }
    if (p === '/api/enrolled')
      return tra({ ok: true, enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length }] });
    return tra({ ok: true, id: 1, role: 'user', email: 'fx@guest.local', name: 'Khách thử', access: 'fx', streak: 0 });
  });
  await page.goto('/lesson/python_advanced?lesson=0');
  if (coPhim) await expect(page.getByRole('region', { name: /^Phim:/ })).toBeVisible({ timeout: 30_000 });
  return xong;
}

const nut = (page: Page) => page.locator('[data-cta="primary"]');
const oMa = (page: Page) => page.getByLabel('Trình soạn mã Python');
const thanhTua = (page: Page) => page.getByLabel('Kéo để tua cảnh');
const dem = (page: Page) => page.getByRole('list', { name: 'Kết quả từng đêm' });

async function trongTam(page: Page, o: Locator, ten: string) {
  await expect
    .poll(async () => {
      const [r, tren, duoi] = await Promise.all([
        o.boundingBox(),
        page.locator('header').first().boundingBox(),
        page.locator('[data-thanh-duoi]').boundingBox(),
      ]);
      return Boolean(r && r.y >= tren!.y + tren!.height - 1 && r.y + r.height <= duoi!.y + 1);
    }, { message: `${ten} phải nằm giữa hai thanh`, timeout: 15_000 })
    .toBe(true);
}

async function xemHetPhim(page: Page, kiem?: (canh: number) => Promise<void>) {
  for (let canh = 0; canh < 6; canh++) {
    await thanhTua(page).focus();
    await page.keyboard.press('End');
    await kiem?.(canh);
    if (canh === 4) {
      await expect(nut(page)).toBeDisabled();
      await page.getByRole('button', { name: '315 nghìn' }).click();
    } else await nut(page).click();
  }
  await expect(oMa(page)).toBeVisible();
}

test.describe('phim bài 1', () => {
  test('máy tính: bảy cú bấm từ lúc mở bài tới mã tự viết được chấm, rồi học tiếp và lưu bài', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(String(e)));
    const xong = await mo(page);
    await page.evaluate(() => {
      const w = window as unknown as { soBam: number };
      w.soBam = 0;
      addEventListener('click', () => w.soBam++, true);
    });
    await xemHetPhim(page);
    await expect(oMa(page)).toHaveValue('revenue = 315\n');
    await oMa(page).fill('revenue = cups * 15');
    await nut(page).click();
    expect(await page.evaluate(() => (window as unknown as { soBam: number }).soBam)).toBe(7);
    await expect(dem(page).locator('[data-ket="khop"]')).toHaveCount(4, { timeout: 90_000 });
    await expect(page.getByText('Dòng này là của bạn viết.')).toBeVisible();
    await expect(nut(page)).toHaveText('Tiếp tục →');
    expect(xong).toEqual([]);

    for (let i = 0; i < 40 && !xong.length; i++) {
      const chon = page.locator('main button[aria-pressed="false"]:enabled').first();
      if (await nut(page).isDisabled() && (await chon.count())) await chon.click();
      if (await nut(page).isEnabled()) await nut(page).click();
      await page.waitForTimeout(120);
    }
    expect(xong).toEqual([1]);
    expect(loi).toEqual([]);
  });

  test('nộp dòng của Nhanh thì thấy đêm lệch, gõ sai tên thì thấy dòng sai, xem lời giải thì không khen', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mo(page);
    await page.getByRole('button', { name: 'Bỏ qua phim' }).click();
    await nut(page).click();
    await expect(page.getByText(/^Đêm 1: bán 21 cốc/)).toBeVisible({ timeout: 90_000 });
    await thanhTua(page).press('End');
    await expect(dem(page).locator('[data-ket="khop"]')).toHaveCount(1, { timeout: 1_000 });
    await expect(dem(page).locator('[data-ket="lech"]')).toHaveText(/8 cốc.*315.*cần 120/, { timeout: 90_000 });
    await expect(page.getByText(/chưa nhắc tới hộp cups/)).toBeVisible();
    await oMa(page).fill('revenue = cup * 15');
    await nut(page).click();
    await expect(page.getByText(/^Python dừng lại ở dòng 1/)).toBeVisible({ timeout: 90_000 });
    await expect(dem(page).locator('[data-ket]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Xem lời giải mẫu' }).click();
    await nut(page).click();
    await expect(dem(page).locator('[data-ket="khop"]')).toHaveCount(4, { timeout: 90_000 });
    await expect(page.getByText('Dòng này là của bạn viết.')).toHaveCount(0);
  });

  test('tua lui, về cảnh trước và mở lại trang đều giữ đúng chỗ', async ({ page }) => {
    await mo(page);
    await nut(page).click();
    await nut(page).click();
    await expect(page.getByRole('region', { name: 'Phim: Cất số vào hộp có tên' })).toBeVisible();
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Phim: Cất số vào hộp có tên' })).toBeVisible({ timeout: 30_000 });
    await thanhTua(page).focus();
    await page.keyboard.press('End');
    await expect(page.getByText(/cất vào hộp thì không in ra gì/)).toBeVisible();
    await page.keyboard.press('Home');
    await expect(page.getByText(/Mai còn cần mấy số này/)).toBeVisible();
    await page.getByRole('button', { name: 'Cảnh trước' }).click();
    await expect(page.getByRole('region', { name: 'Phim: Dồn hai khay làm một' })).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ qua phim' }).click();
    await oMa(page).fill('revenue = cups');
    await page.waitForTimeout(700);
    await page.reload();
    await expect(oMa(page)).toHaveValue('revenue = cups', { timeout: 30_000 });
  });

  test('giảm chuyển động: cảnh hiện ngay khung cuối, không tự chạy, nộp bài vẫn thấy đủ kết quả', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mo(page);
    await expect(thanhTua(page)).toHaveValue('1000');
    const canh = page.locator('[data-cach="anh"]');
    await expect(canh.locator('img[src$="mo-man-cuoi.webp"]')).toBeVisible();
    await expect(canh.locator('img[src$="mo-man-dau.webp"]')).toBeHidden();
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByText(/Buổi sáng bán 12 cốc/)).toBeVisible();
    await expect(page.getByText(/Cả ngày mình bán được mấy cốc/)).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ qua phim' }).click();
    await nut(page).click();
    await expect(page.getByText(/^Đêm 1: bán 21 cốc/).or(page.getByText(/chưa nhắc tới hộp cups/))).toBeVisible({ timeout: 90_000 });
    await expect(dem(page).locator('[data-ket="lech"]')).toHaveText(/8 cốc.*315.*cần 120/, { timeout: 3_000 });
    await expect(page.getByText(/chưa nhắc tới hộp cups/)).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
  });

  test('máy không cho video tự phát: phim chờ bấm, phần chấm bài vẫn tự đi hết', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
    });
    await mo(page);
    await expect(page.getByRole('button', { name: 'Xem lại cảnh này' })).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ qua phim' }).click();
    await nut(page).click();
    await expect(page.getByText(/^Đêm 1: bán 21 cốc/)).toBeVisible({ timeout: 90_000 });
    await expect(dem(page).locator('[data-ket="lech"]')).toHaveText(/8 cốc.*315.*cần 120/, { timeout: 15_000 });
  });

  test('một cảnh tải hỏng thì chỉ cảnh đó dùng ảnh', async ({ page }) => {
    let hong = 0;
    await page.route(/\/quan-may\/phim\/cong\.(webm|mp4)$/, (r) => {
      hong++;
      return r.abort();
    });
    await mo(page);
    await expect.poll(() => hong, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    await nut(page).click();
    await expect(page.getByRole('region', { name: 'Phim: Dồn hai khay làm một' })).toBeVisible();
    await expect(page.locator('[data-cach="anh"]')).toBeVisible({ timeout: 2_000 });
    await nut(page).click();
    await expect(page.locator('[data-cach="phim"] video').first()).toBeVisible({ timeout: 2_000 });
  });

  test('mạng chậm đi giữa cảnh: phim đang xem không bị cắt', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g' } }));
    await mo(page);
    await expect(page.locator('[data-cach="phim"]')).toBeVisible();
    await page.evaluate(() => Object.assign((navigator as unknown as { connection: object }).connection, { effectiveType: '3g' }));
    await page.getByRole('button', { name: 'Dừng cảnh' }).click();
    await expect(page.getByRole('button', { name: 'Xem lại cảnh này' })).toBeVisible();
    await expect(page.locator('[data-cach="phim"]')).toBeVisible();
    expect(Number(await thanhTua(page).inputValue())).toBeLessThan(1000);
  });

  test('kéo nhanh tới cuối: hình dừng đúng ở cuối cảnh', async ({ page }) => {
    await mo(page);
    const hinh = page.locator('[data-cach="phim"] video').first();
    await expect.poll(() => hinh.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
    await page.getByRole('button', { name: 'Dừng cảnh' }).click();
    await thanhTua(page).evaluate((o: HTMLInputElement) => {
      const dat = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      for (const x of ['300', '500', '1000']) {
        dat.call(o, x);
        o.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    await expect(thanhTua(page)).toHaveValue('1000');
    await expect.poll(() => hinh.evaluate((v: HTMLVideoElement) => v.duration - v.currentTime), { timeout: 5_000 }).toBeLessThan(0.1);
  });

  test('video không tải được: phim vẫn kể bằng ảnh, số của người học vẫn hiện lên cảnh chấm bài', async ({ page }) => {
    await page.route(/\/quan-may\/phim\/.*\.(webm|mp4)$/, (r) => r.abort());
    await mo(page);
    await expect(page.locator('[data-cach="anh"]')).toBeVisible();
    await expect(page.getByText(/Cả ngày mình bán được mấy cốc/)).toBeVisible({ timeout: 15_000 });
    await expect(thanhTua(page)).toHaveValue('1000', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Bỏ qua phim' }).click();
    await nut(page).click();
    await expect(dem(page).locator('[data-ket="lech"]')).toHaveText(/8 cốc.*315.*cần 120/, { timeout: 90_000 });
    const net = () =>
      page.locator('[data-cach] canvas').evaluate((c: HTMLCanvasElement) => {
        const x = c.getContext('2d')!;
        const co = (tu: readonly [number, number, number, number]) => {
          const d = x.getImageData(...tu).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] > 140 && d[i + 2] < 190) n++;
          return n;
        };
        return co([760, 250, 230, 130]);
      });
    await expect.poll(net).toBeGreaterThan(300);
  });

  test('tiết kiệm dữ liệu: không tự tải video, bấm xem thì mới tải', async ({ page }) => {
    const xin: string[] = [];
    page.on('request', (r) => {
      if (/\/quan-may\/phim\/.*\.(webm|mp4)$/.test(r.url())) xin.push(r.url());
    });
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    await mo(page);
    await expect(page.locator('[data-cach="anh"]')).toBeVisible();
    await expect(page.getByText(/Cả ngày mình bán được mấy cốc/)).toBeVisible();
    await thanhTua(page).press('Home');
    await expect(page.locator('[data-cach] img[src$="mo-man-dau.webp"]')).toBeVisible();
    await page.waitForTimeout(800);
    expect(xin).toEqual([]);
    await page.getByRole('button', { name: 'Xem lại cảnh này' }).click();
    await expect(page.locator('[data-cach="phim"] video')).toHaveCount(1);
    await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
    expect(new Set(xin.map((x) => x.split('/').at(-1)))).toEqual(new Set(['mo-man.webm']));
  });

  test('nháp của bản bài cũ: mở lại đúng ô viết mã, giữ mã đã viết, nộp là xong bài', async ({ page }) => {
    await page.addInitScript(() => {
      const cau = [0, 1, 2].map((i) => `s2-mcq-${i}`);
      localStorage.setItem('pe-studio-lesson-v1:1:python_advanced:1', JSON.stringify({
        step: 14,
        code: 'revenue = 15 * cups',
        done: Object.fromEntries(cau.map((k) => [k, true])),
        score: { points: 0, combo: 0, bestCombo: 0, attempts: {}, firstTry: Object.fromEntries(cau.map((k) => [k, true])) },
      }));
    });
    const xong = await mo(page, false);
    await expect(oMa(page)).toHaveValue('revenue = 15 * cups', { timeout: 30_000 });
    await nut(page).click();
    await expect(nut(page)).toHaveText('Bài 2 →', { timeout: 90_000 });
    expect(xong).toEqual([1]);
  });

  for (const [rong, cao] of [[390, 664], [360, 640], [844, 390]] as const)
    test(`điện thoại ${rong}×${cao}: lời kể, mã, câu hỏi và kết quả chấm đều nằm trong màn`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: rong, height: cao }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await mo(page);
      const phim = page.getByRole('region', { name: /^Phim:/ });
      await xemHetPhim(page, async (canh) => {
        await trongTam(page, phim.locator('p').first(), `lời kể cảnh ${canh + 1}`);
        if (canh) await trongTam(page, phim.getByLabel('Mã đang chạy'), `mã cảnh ${canh + 1}`);
        if (canh === 4) await trongTam(page, page.getByRole('button', { name: '315 nghìn' }), 'câu hỏi');
        if (canh === 5) await expect(phim.getByText('Đúng vậy, màn hình vẫn báo 315.')).toBeVisible();
      });
      await nut(page).click();
      await expect(dem(page).locator('[data-ket="lech"]')).toBeVisible({ timeout: 90_000 });
      await trongTam(page, page.getByText(/chưa nhắc tới hộp cups/), 'lời nhận xét');
      await trongTam(page, dem(page).locator('[data-ket="lech"]'), 'đêm lệch');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await ctx.close();
    });
});
