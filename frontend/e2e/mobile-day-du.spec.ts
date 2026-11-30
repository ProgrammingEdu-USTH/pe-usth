// Spec "hiện ĐẦY ĐỦ trên điện thoại và máy tính bảng" (30/11/2026).
//
// Vì sao có tệp này: đợt soát 30/11 trên 9 khổ màn tìm ra những trang KHÔNG tràn
// ngang mà vẫn không dùng được — thân sách bài học co còn 11–33px khi xoay ngang,
// bảng trong bài co còn 2px (chỉ còn đường viền) ở MỌI khổ, thẻ "Học tiếp" của
// Góc học bị bóp còn 34px ở 844×390, màn điện thoại giả giữ cỡ dọc khi xoay
// ngang. `mobile-responsive.spec.ts` chỉ đo tràn ngang ở 375×812, nên không ca
// nào của nó thấy được những lỗi đó.
//
// Mỗi ca đòi, ở BỐN khổ (điện thoại dọc, điện thoại ngang, hai cỡ máy tính bảng):
//  - trang không cuộn ngang;
//  - các nút CHÍNH của trang: hiện, nằm trọn trong khung nhìn (sau khi cuộn tới),
//    không bị gì đè (elementFromPoint ở 5 điểm), và ≥ 44×44px — luật 44px của
//    chính repo (xem BAY-DA-GAP.md, bẫy "LUẬT 44px CHO ĐÍCH BẤM");
//  - vùng nội dung chính không bị bóp (thân sách, bảng, khung máy tính).
//
// Đo GIÁ TRỊ TÍNH RA sau khi hộp đã đứng yên (AGENTS.md luật 3 và 14): hoạt ảnh vào
// màn làm getBoundingClientRect nói dối, nên `doiDungYen` đọc hộp cho tới khi hai
// lần liền nhau trùng nhau.
//
// Dữ liệu: API giả bằng `page.route` (như `python-advanced.spec.ts`), bài học lấy
// từ gói thật `scripts/pe-da/out/lessons.json` — không cần backend hay DB.
//
// Chạy với máy chủ dev đang mở ở :3000 (không build): `reuseExistingServer` của
// playwright.config.ts dùng luôn máy chủ đang chạy khi không có biến CI:
//   cd frontend && npx playwright test -c e2e/playwright.config.ts mobile-day-du
import { test, expect, Page, Locator } from '@playwright/test';
import { readFileSync } from 'fs';
import { join } from 'path';

const API = 'http://localhost:5000';
type Row = { title: string; xp_reward: number; content_json: unknown };
const ROWS: Row[] = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;

const KHO = [
  { ten: 'điện thoại dọc 390×844', width: 390, height: 844, dt: true },
  { ten: 'điện thoại ngang 844×390', width: 844, height: 390, dt: true },
  { ten: 'máy tính bảng dọc 768×1024', width: 768, height: 1024, dt: false },
  { ten: 'máy tính bảng ngang 1180×820', width: 1180, height: 820, dt: false },
] as const;

async function giaApi(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pe_access', 'e2e-token');
    } catch {}
  });
  const hdr = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', headers: hdr, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: { ...hdr, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE' },
      });
    const p = new URL(req.url()).pathname;
    if (p === '/api/user')
      return json({ id: 7, name: 'Học viên Thử', username: 'hocvien', email: 'hv@example.test', xp: 120, role: 'student', isGuest: false });
    if (p === '/api/enrolled')
      return json({
        ok: true,
        enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: ROWS.length, completedLessons: 3, progress: 2, completedLessonNumbers: [1, 2, 3] }],
      });
    if (p === '/api/stats') return json({ streak: 4 });
    const m = /^\/api\/courses\/python_advanced\/lessons\/(\d+)\/content$/.exec(p);
    if (m) {
      const row = ROWS[Number(m[1]) - 1];
      if (!row) return json({ ok: false }, 404);
      return json({ ok: true, completed: false, lesson: { title: row.title, xpReward: row.xp_reward, contentJson: row.content_json } });
    }
    if (/forum|posts/.test(p)) return json({ ok: true, posts: [], items: [], total: 0, data: [] });
    return json({ ok: true });
  });
}

/** Đọc hộp tới khi hai lần liền nhau trùng nhau (hoạt ảnh vào màn đã xong). */
async function doiDungYen(loc: Locator) {
  let truoc = '';
  for (let i = 0; i < 20; i++) {
    const b = await loc.boundingBox();
    const s = b ? [b.x, b.y, b.width, b.height].map(Math.round).join(',') : 'null';
    if (s === truoc && s !== 'null') return;
    truoc = s;
    await loc.page().waitForTimeout(150);
  }
}

// So với bề ngang ĐÃ KHAI của khung nhìn, KHÔNG với `innerWidth`: ở chế độ di động
// (isMobile) trang tràn ngang làm Chrome thu nhỏ cả trang cho vừa, và `innerWidth`
// phình theo — đo được 1416px ở khung 1180px. So với innerWidth thì phép gieo
// "trang rộng 120vw" lọt qua 6 ca ở 1180×820 (đã thử).
async function khongTranNgang(page: Page, nhan: string) {
  const vw = page.viewportSize()!.width;
  const d = await page.evaluate(() => ({
    iw: window.innerWidth,
    sw: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
  }));
  expect.soft(d.iw, `${nhan}: trang bị thu nhỏ cho vừa — khung nhìn thành ${d.iw}px thay vì ${vw}px`).toBeLessThanOrEqual(vw + 1);
  expect.soft(d.sw, `${nhan}: trang rộng ${d.sw}px > khung nhìn ${vw}px (cuộn ngang)`).toBeLessThanOrEqual(vw + 1);
}

/** Nút chính: hiện, trọn trong khung nhìn, không bị đè ở 5 điểm, ≥ 44×44.
 *  `cuon: false` cho màn KHÔNG được cuộn (máy tính Góc học): nút phải nằm trong
 *  khung ngay từ đầu — cuộn tới nó thì dock bị đẩy khỏi đáy vẫn "đạt" (đã thử). */
async function dungDuoc(loc: Locator, nhan: string, { cuon = true } = {}) {
  await expect(loc, `${nhan}: không hiện`).toBeVisible();
  if (cuon) await loc.scrollIntoViewIfNeeded();
  await doiDungYen(loc);
  const d = await loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const ten = (n: Element | null) =>
      !n ? 'null' : n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/)[0] : '');
    const diem: [number, number][] = [
      [0.5, 0.5],
      [0.2, 0.25],
      [0.8, 0.25],
      [0.2, 0.75],
      [0.8, 0.75],
    ];
    const de: string[] = [];
    for (const [fx, fy] of diem) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue; // ngoài khung: ca "ra ngoài khung nhìn" bắt
      const h = document.elementFromPoint(x, y);
      if (!h || !(el === h || el.contains(h))) de.push(ten(h));
    }
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, de };
  });
  const { width: vw, height: vh } = loc.page().viewportSize()!;
  const hop = `[${Math.round(d.l)},${Math.round(d.t)} ${Math.round(d.w)}×${Math.round(d.h)}]`;
  expect
    .soft(d.l >= -1 && d.t >= -1 && d.r <= vw + 1 && d.b <= vh + 1, `${nhan}: ra ngoài khung nhìn ${vw}×${vh} ${hop}`)
    .toBe(true);
  expect.soft(d.de, `${nhan}: bị đè bởi ${d.de.join(', ')} ${hop}`).toEqual([]);
  expect.soft(Math.min(d.w, d.h), `${nhan}: đích bấm ${hop} nhỏ hơn 44px`).toBeGreaterThanOrEqual(44);
}

/** Vùng có nội dung không bị bóp: cao ≥ `san` px, hoặc ≥ nội dung của nó nếu nội dung thấp hơn. */
async function khongBiBop(loc: Locator, nhan: string, san: number) {
  await doiDungYen(loc);
  const d = await loc.evaluate((el) => ({ h: el.getBoundingClientRect().height, sh: el.scrollHeight }));
  expect
    .soft(d.h, `${nhan}: chỉ cao ${Math.round(d.h)}px cho ${d.sh}px nội dung`)
    .toBeGreaterThanOrEqual(Math.min(san, d.sh - 2));
}

for (const kho of KHO) {
  test.describe(kho.ten, () => {
    test.use({
      viewport: { width: kho.width, height: kho.height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    test.beforeEach(async ({ page }) => giaApi(page));

    test('Góc học: thẻ Học tiếp và các mục menu', async ({ page }) => {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const skip = page.locator('#skip');
      await page.waitForTimeout(1500);
      if (await skip.isVisible().catch(() => false)) await skip.click();
      await page.waitForTimeout(1500);
      await khongTranNgang(page, '/');
      await dungDuoc(page.locator('#side button.hero'), '/ thẻ Học tiếp');
      for (const ten of ['Bàn thí nghiệm', 'Khoá học', 'Ôn tập']) await dungDuoc(page.locator('nav.menu button.mi', { hasText: ten }), `/ menu ${ten}`);
    });

    test('Góc học: màn điện thoại (Hồ sơ · Xếp hạng · Diễn đàn)', async ({ page }) => {
      await page.goto('/#phone', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(4000);
      await khongTranNgang(page, '/#phone');
      for (const ten of ['Hồ sơ', 'Xếp hạng', 'Diễn đàn']) await dungDuoc(page.locator('#phone .seg button', { hasText: ten }), `/#phone tab ${ten}`);
      // Đo NGĂN đang mở (.pv), không đo `.scr`: `.scr` là cột flex, nên khi nó bị
      // bóp thì ngăn con co lại còn scrollHeight của `.scr` vẫn bằng chiều cao của
      // nó — đo `.scr` thì phép gieo "màn cao 110px" ra 0 đỏ (đã thử). Đo được
      // 30/11: ngăn Diễn đàn cao 229px ở 667×375, 500px ở 390×844; trước bản sửa 44px.
      await khongBiBop(page.locator('#phone .scr > .pv:visible').first(), '/#phone ngăn đang mở', 160);
    });

    test('Bài học: thân sách, bảng, nút trang sau', async ({ page }) => {
      // Bài 9 (PY09) có một bảng ở trang 1 — bảng từng co còn 2px ở mọi khổ.
      await page.goto('/lesson/python_advanced?lesson=8', { waitUntil: 'domcontentloaded' });
      const next = page.locator('[class*="bookNavNextBtn"]').first();
      await expect(next).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1200);
      await khongTranNgang(page, '/lesson');
      const than = page.locator('[class*="pageBodyFlow"]');
      const n = await than.count();
      expect(n, 'không thấy thân trang sách').toBeGreaterThan(0);
      for (let i = 0; i < n; i++) await khongBiBop(than.nth(i), `/lesson thân trang ${i + 1}`, 120);
      const bang = page.locator('[class*="bookTableWrap"]').first();
      await expect(bang, '/lesson: bài 9 phải có bảng').toBeAttached();
      await bang.scrollIntoViewIfNeeded();
      await khongBiBop(bang, '/lesson bảng', 60);
      await dungDuoc(next, '/lesson nút Trang sau');
      await dungDuoc(page.locator('[class*="bookLessonSelect"]').first(), '/lesson ô chọn bài');
    });

    test('Bài học khoá tĩnh (db_design): thân sách và nút trang sau', async ({ page }) => {
      await page.goto('/lesson/db_design?lesson=0', { waitUntil: 'domcontentloaded' });
      const next = page.locator('[class*="bookNavNextBtn"]').first();
      await expect(next).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1200);
      await khongTranNgang(page, '/lesson/db_design');
      const than = page.locator('[class*="pageBodyFlow"]');
      const n = await than.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) await khongBiBop(than.nth(i), `/lesson/db_design thân trang ${i + 1}`, 120);
      await dungDuoc(next, '/lesson/db_design nút Trang sau');
    });

    test('Máy tính Góc học: dock dùng được', async ({ page }) => {
      await page.goto('/goc-hoc/may-tinh/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3500);
      await khongTranNgang(page, 'may-tinh');
      const dock = page.locator('#dock button');
      expect(await dock.count()).toBeGreaterThanOrEqual(4);
      for (const ten of ['Sổ Học', 'Bàn thí nghiệm']) await dungDuoc(dock.filter({ hasText: ten }).first(), `may-tinh dock ${ten}`, { cuon: false });
    });

    test('/ide: khung máy tính chiếm phần lớn màn', async ({ page }) => {
      await page.goto('/ide', { waitUntil: 'domcontentloaded' });
      const khung = page.locator('iframe').first();
      await expect(khung).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1500);
      await khongTranNgang(page, '/ide');
      await doiDungYen(khung);
      const b = (await khung.boundingBox())!;
      // Trên điện thoại khung máy tính từng chỉ ~360×250 ở nửa dưới màn dọc, và
      // 520/844px bề ngang khi xoay ngang. Sau bản sửa: 346/390 (lề 16px mỗi bên).
      expect.soft(b.width, `/ide khung rộng ${Math.round(b.width)} / ${kho.width}`).toBeGreaterThanOrEqual(kho.width * (kho.dt ? 0.8 : 0.6));
      expect.soft(b.height, `/ide khung cao ${Math.round(b.height)} / ${kho.height}`).toBeGreaterThanOrEqual(kho.height * (kho.dt ? 0.6 : 0.5));
      expect.soft(b.x >= -1 && b.y >= -1 && b.x + b.width <= kho.width + 1 && b.y + b.height <= kho.height + 1, '/ide khung ra ngoài khung nhìn').toBe(true);
    });

    test('Tủ sách: nút quay lại và các tab', async ({ page }) => {
      await page.goto('/bookshelf', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2500);
      await khongTranNgang(page, '/bookshelf');
      await dungDuoc(page.locator('header a[class*="topBack"]').first(), '/bookshelf nút Góc học');
      await dungDuoc(page.locator('nav[class*="topTabs"] a[class*="topTabActive"]').first(), '/bookshelf tab đang mở');
    });

    test('Ôn tập: nút câu tiếp theo', async ({ page }) => {
      await page.goto('/practice', { waitUntil: 'domcontentloaded' });
      const next = page.getByRole('button', { name: /Câu tiếp theo/ }).first();
      await expect(next).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1000);
      await khongTranNgang(page, '/practice');
      await dungDuoc(next, '/practice nút Câu tiếp theo');
    });

    test('Hồ sơ: quay lại và đổi tên', async ({ page }) => {
      await page.goto('/profile', { waitUntil: 'domcontentloaded' });
      const back = page.getByRole('link', { name: /Quay lại Bàn học/ }).first();
      await expect(back).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1500);
      await khongTranNgang(page, '/profile');
      await dungDuoc(back, '/profile nút Quay lại');
      await dungDuoc(page.getByRole('button', { name: /Đổi tên/ }).first(), '/profile nút Đổi tên');
    });
  });
}
