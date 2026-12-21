// Đấu trường trong Máy tính Góc học (public/goc-hoc/may-tinh/arena/*) trên điện thoại và máy tính bảng.
//
// Đấu trường KHÔNG mở trong một cửa sổ của máy tính: như PE-3d, nó là trang arena.html phủ kín cửa sổ
// trình duyệt. Mở thẳng /goc-hoc/may-tinh/ (không có trang cha) thì bấm biểu tượng là chuyển hẳn sang
// arena.html — các ca dưới đi đường đó. Ca cuối đi đường thật của người học: /may-tinh, máy tính nằm trong
// iframe, trang cha dựng lớp phủ (components/goc-hoc/ArenaOverlay.tsx).
//
// VÌ SAO CÓ SPEC NÀY. Arena port từ PE-3d là ES module gốc nạp bằng import() trong một trang TĨNH, chấm
// bài "đấu với máy" bằng worker MODULE + Pyodide 314 tự host. Ba thứ đó chỉ đo được trên trình duyệt thật:
// CSP của trang có cho worker module + wasm không, CSS @container theo cửa sổ có vỡ ở khổ nhỏ không, và
// người chơi có tới được màn "Bạn thắng!" khi KHÔNG có máy chủ (đấu với máy là chế độ duy nhất còn sống
// lúc backend ngủ). Bộ unit arena-grader.test.mjs chạy cùng mã đó trong Node — không có CSP, không layout.
//
// KHÔNG CẦN BACKEND: mọi request tới cổng 5000 bị chặn (connection refused) — đúng tình huống "máy chủ
// chưa chạy", và không request nào chạm DB dùng chung. Trình duyệt: PW_CHANNEL=chrome nếu máy không có
// bản Chromium của Playwright.
//
// ARENA_ABLATE (chỉ để ablate, không đặt khi chạy thường): JSON [[đuôi-đường-dẫn, chuỗi-cũ, chuỗi-mới], …]
// — spec phục vụ bản ĐÃ GIEO của tệp đó qua page.route, mã nguồn không bị sửa. Chuỗi cũ phải khớp ĐÚNG
// một chỗ, không thì spec đỏ vì phép gieo hỏng chứ không vì sản phẩm.
import { test, expect, Page, BrowserContext, Route } from '@playwright/test';

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const URL_MAY = '/goc-hoc/may-tinh/index.html';
const KHO: Array<[number, number]> = [[844, 390], [667, 375], [390, 844], [768, 1024], [1024, 768]];

/** `api`: bộ trả lời giả cho backend cổng 5000; bỏ trống = máy chủ tắt (connection refused). */
// T-03: Đấu trường (kể cả đấu với máy) chỉ dành cho tài khoản THẬT; khách chỉ thấy lời mời đăng nhập. Các ca dưới đo
// Đấu trường nên đăng nhập bằng token có claim `loai: 'nguoi-dung'`; ca khách ở cuối tệp tự dựng context không có token.
const TOKEN_NGUOI_DUNG = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';

async function chuanBi(context: BrowserContext, api?: (r: Route) => Promise<void> | void) {
  await context.addInitScript((a) => { try { localStorage.setItem('pe_access', a); } catch { /* sandbox */ } }, TOKEN_NGUOI_DUNG);
  await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):5000\//, api ?? ((r) => r.abort('connectionrefused')));
  const gieo: Array<[string, string, string]> = JSON.parse(process.env.ARENA_ABLATE || '[]');
  for (const [duoi, cu, moi] of gieo) {
    await context.route((u) => u.pathname.endsWith(duoi), async (r) => {
      const res = await r.fetch();
      const s = (await res.text()).replace(/\r\n/g, '\n');
      const n = s.split(cu).length - 1;
      if (n !== 1) throw new Error(`ARENA_ABLATE: "${cu.slice(0, 40)}" khớp ${n} chỗ trong ${duoi}`);
      await r.fulfill({ response: res, body: s.replace(cu, moi) });
    });
  }
}

async function moArena(page: Page) {
  await page.goto(URL_MAY);
  await page.locator('.ic[data-app="arena"]').tap();
  await expect(page).toHaveURL(/\/goc-hoc\/may-tinh\/arena\.html$/);
  await expect(page.locator('#arBot')).toBeVisible({ timeout: 20_000 });
}

/** Đo bằng offsetWidth/offsetHeight: màn kết quả có hoạt ảnh scale khi vào, getBoundingClientRect nói dối lúc đó. */
const doKhung = (page: Page) => page.evaluate(() => {
  const nho: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('.arena button, .arena a[href], .arena input, .arena summary, #arBack')) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden') continue;
    if (r.bottom < 0 || r.top > innerHeight) continue;
    if (el.offsetWidth < 44 || el.offsetHeight < 44) nho.push(`${el.id || el.className} "${(el.textContent || '').trim().slice(0, 16)}" ${el.offsetWidth}×${el.offsetHeight}`);
  }
  const ar = document.querySelector<HTMLElement>('.arena');
  return {
    tranTrang: document.documentElement.scrollWidth - innerWidth,
    tranArena: ar ? ar.scrollWidth - ar.clientWidth : -1,
    nho,
    goiYXoay: (document.getElementById('rotHint') as HTMLElement | null)?.hidden === false,
  };
});

test.describe('Đấu trường · cảm ứng', () => {
  for (const [w, h] of KHO) {
    test(`sảnh ${w}×${h}: không tràn ngang, đích bấm ≥ 44px, máy chủ tắt thì khoá online nhưng vẫn đấu với máy`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      await chuanBi(context);
      const page = await context.newPage();
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      await page.goto(URL_MAY);
      // dọc trên điện thoại: gợi ý xoay ngang hiện ở màn desktop trống…
      const xoayTruoc = await page.evaluate(() => !(document.getElementById('rotHint') as HTMLElement).hidden);
      expect(xoayTruoc).toBe(w < 600 && h > w);
      // Biểu tượng nào (màn + Dock) cũng có hình; ICON.arena từng mất khi port nên in chữ "undefined" (02/12/2026).
      const hinh = await page.evaluate(() => [...document.querySelectorAll('#icons .badge, #dock .badge')]
        .filter((b) => !b.querySelector('svg') || /undefined/.test(b.textContent || '')).length);
      expect(hinh, 'biểu tượng không có hình').toBe(0);
      await expect(page.locator('#dock [data-app="arena"] svg')).toHaveCount(1);
      await page.locator('.ic[data-app="arena"]').tap();
      await expect(page).toHaveURL(/\/goc-hoc\/may-tinh\/arena\.html$/);
      await expect(page.locator('#arBot')).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('.ar-conn')).toContainText('Offline', { timeout: 20_000 });
      await expect(page.locator('#arQueue')).toBeDisabled();
      await expect(page.locator('#arBot')).toBeEnabled();
      // chưa có hồ sơ đấu thật thì không in Elo mặc định như thể là của người chơi
      await expect(page.locator('.arena')).toContainText('Chưa có số liệu trận online');
      await expect(page.locator('.arena')).not.toContainText('1000 Elo');
      const d = await doKhung(page);
      expect(d.tranTrang, 'trang tràn ngang').toBeLessThanOrEqual(0);
      expect(d.tranArena, 'trang Đấu trường tràn ngang').toBeLessThanOrEqual(0);
      expect(d.nho, 'đích bấm dưới 44px').toEqual([]);
      // …và không đi theo sang trang Đấu trường (từng che 2/5 nút "Đấu online")
      expect(d.goiYXoay).toBe(false);
      expect(loi).toEqual([]);
      await context.close();
    });
  }

  // 02/12/2026: DB production thiếu bảng arena_*, mọi lượt đọc trả 500 — trang báo "Offline · chưa kết nối được máy
  // chủ" và người vận hành đi bật máy chấm Azure. Máy chủ CÓ trả lời thì phải nói đó là lỗi máy chủ, kèm mã yêu cầu.
  test('máy chủ trả 500: báo "máy chủ đang gặp lỗi" kèm mã yêu cầu, KHÔNG báo Offline; vẫn đấu với máy được', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
    await chuanBi(context, (r) => {
      const req = r.request();
      if (req.method() === 'OPTIONS') {
        return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
      }
      const path = new URL(req.url()).pathname;
      void path;
      const body = { error: { status: 500, message: 'Đã có lỗi xảy ra, xin vui lòng thử lại sau', detail: null }, request_id: 'req-arena-500' };
      return r.fulfill({ status: 500, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    });
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    const banner = page.locator('.ar-conn');
    await expect(banner).toContainText('Máy chủ Arena đang gặp lỗi (mã 500)', { timeout: 20_000 });
    await expect(banner).toContainText('req-arena-500');
    await expect(banner).not.toContainText('Offline');
    await expect(page.locator('#arQueue')).toBeDisabled();
    await expect(page.locator('#arBot')).toBeEnabled();
    expect(loi).toEqual([]);
    await context.close();
  });

  // Máy chủ sống, đã đăng nhập thật, nhưng chưa cấu hình máy chấm (ARENA_GRADER_SANDBOX mặc định pyodide, không có
  // gói): trước đây người chơi ghép xong mới nhận 503 GRADER_OFFLINE. Nay GET /api/arena/me báo graderReady:false và
  // sảnh nói trước, khoá đúng các nút cần chấm, giữ nút đấu với máy.
  test('máy chấm online chưa bật (graderReady:false): băng báo rõ, khoá đấu code online, đấu với máy vẫn bấm được', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
    await chuanBi(context, (r) => {
      const req = r.request();
      if (req.method() === 'OPTIONS') {
        return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
      }
      const path = new URL(req.url()).pathname;
      const bodies: Record<string, unknown> = {
        '/api/user': { id: 7, name: 'Người chơi', email: 'that@example.com' },
        '/api/arena/me': { ok: true, rating: 1000, wins: 0, losses: 0, draws: 0, rank: null, graderReady: false },
        '/api/arena/problems': { ok: true, problems: [] },
        '/api/arena/matches/current': { ok: true, serverTime: new Date().toISOString(), match: null },
        '/api/arena/history': { ok: true, items: [] },
        '/api/arena/leaderboard': { ok: true, entries: [], me: null },
      };
      return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(bodies[path] ?? { ok: true }) });
    });
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    const banner = page.locator('#arGrader');
    await expect(banner).toContainText('Máy chấm online chưa bật', { timeout: 20_000 });
    await expect(banner).toContainText('Đoán output');
    await expect(page.locator('#arQueue')).toBeDisabled();
    await expect(page.locator('#arCreate')).toBeDisabled();
    await expect(page.locator('#arBot')).toBeEnabled();
    // máy chủ đã nối được thì không được báo "Offline"
    await expect(page.locator('.ar-conn.bad').filter({ hasText: 'Offline' })).toHaveCount(0);
    expect(loi).toEqual([]);
    await context.close();
  });

  test('mức của máy: Vừa là mặc định, chọn Khó thì nút bật và nhớ qua lần mở lại; nút ≥ 44px', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    const nut = (id: string) => page.locator(`.ar-level[data-level="${id}"]`);
    await expect(nut('normal')).toHaveAttribute('aria-pressed', 'true');
    await expect(nut('easy')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.arena')).toContainText('không phải AI');
    await nut('hard').tap();
    await expect(nut('hard')).toHaveAttribute('aria-pressed', 'true');
    await expect(nut('normal')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('pe-arena-bot-level'))).toBe('hard');
    await page.reload();
    await expect(page.locator('#arBot')).toBeVisible({ timeout: 20_000 });
    await expect(nut('hard')).toHaveAttribute('aria-pressed', 'true');
    for (const id of ['easy', 'normal', 'hard']) {
      const hop = await nut(id).boundingBox();
      expect(hop!.width, `nút mức ${id} hẹp`).toBeGreaterThanOrEqual(44);
      expect(hop!.height, `nút mức ${id} thấp`).toBeGreaterThanOrEqual(44);
    }
    expect(loi).toEqual([]);
    await context.close();
  });

  test('đấu với máy khi máy chủ tắt (844×390): bài sai vẫn đấu tiếp, bài đúng → "Bạn thắng!"', async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED/.test(m.text())) loi.push(m.text()); });
    await moArena(page);
    await page.locator('#arBot').tap();
    await expect(page.locator('#arCode')).toBeVisible({ timeout: 20_000 });
    // Lời giải theo ĐỀ (đề với máy chọn ngẫu nhiên trong 5 đề của offline-problems.js)
    const de = await page.locator('.ar-stmt').textContent();
    const GIAI: Array<[string, string, string]> = [
      ['tổng của hai số', 'def solve(a, b):\n    return a + b\n', 'def solve(a, b):\n    return a - b\n'],
      ['là số chẵn', 'def solve(n):\n    return n % 2 == 0\n', 'def solve(n):\n    return n % 2\n'],
      ['lớn hơn 0', 'def solve(nums):\n    return sum(1 for x in nums if x > 0)\n', 'def solve(nums):\n    return len(nums)\n'],
      ['ký tự letter', 'def solve(text, letter):\n    return text.count(letter)\n', 'def solve(text, letter):\n    return 0\n'],
      ['nhân 2', 'def solve(nums):\n    return [x * 2 for x in nums]\n', 'def solve(nums):\n    return nums\n'],
    ];
    const g = GIAI.find(([k]) => (de || '').includes(k));
    expect(g, `đề lạ: ${de}`).toBeTruthy();
    const [, dung, sai] = g!;
    const ed = await page.evaluate(() => getComputedStyle(document.getElementById('arCode')!).fontSize);
    expect(ed, 'ô soạn mã < 16px thì iOS tự phóng to trang').toBe('16px');
    const d = await doKhung(page);
    expect(d.tranTrang).toBeLessThanOrEqual(0);
    expect(d.tranArena).toBeLessThanOrEqual(0);
    expect(d.nho, 'đích bấm trong phòng thi').toEqual([]);

    await page.locator('#arCode').fill(sai);
    await page.locator('#arSubmit').tap();
    await expect(page.locator('#arOut')).toContainText('Bài đã nộp', { timeout: 60_000 });
    await expect(page.locator('.ar-me')).toContainText(/nộp 1\//);
    await expect(page.locator('.ar-me')).not.toContainText('6/6');
    await expect(page.locator('#arCode'), 'bài sai không kết thúc trận').toBeVisible();

    await expect(page.locator('#arSubmit')).toBeEnabled({ timeout: 15_000 }); // khoảng cách 10 s giữa hai lần nộp
    await page.locator('#arCode').fill(dung);
    await page.locator('#arSubmit').tap();
    await expect(page.locator('.ar-result h2')).toHaveText('Bạn thắng!', { timeout: 60_000 });
    await expect(page.locator('.ar-result')).toContainText('6/6');
    await expect(page.locator('.ar-result')).toContainText('không tính Elo');
    expect(loi).toEqual([]);
    await context.close();
  });

  for (const [w, h] of [[844, 390], [1024, 768]] as Array<[number, number]>) {
    test(`/may-tinh ${w}×${h}: Đấu trường phủ KÍN cửa sổ (ngoài màn laptop), "‹ Máy tính" thu về`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      await chuanBi(context);
      const page = await context.newPage();
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      await page.goto('/may-tinh');
      const may = page.frameLocator('iframe[title="Máy tính Góc học"]');
      await may.locator('.ic[data-app="arena"]').tap();
      const phu = page.locator('iframe[title="Đấu trường"]');
      await expect(phu).toBeVisible({ timeout: 20_000 });
      const arena = page.frameLocator('iframe[title="Đấu trường"]');
      await expect(arena.locator('#arBot')).toBeVisible({ timeout: 20_000 });
      // máy tính vẫn ở chỗ cũ, KHÔNG tự chuyển sang arena.html bên trong màn laptop
      await expect(may.locator('#dock')).toBeAttached();
      await page.waitForTimeout(600); // hết hoạt ảnh phóng ra
      const r = await phu.boundingBox();
      expect(r, 'lớp phủ').toBeTruthy();
      expect([Math.round(r!.x), Math.round(r!.y), Math.round(r!.width), Math.round(r!.height)]).toEqual([0, 0, w, h]);
      const tran = await phu.evaluate((f: HTMLIFrameElement) => {
        const d = f.contentDocument!;
        return d.documentElement.scrollWidth - f.contentWindow!.innerWidth;
      });
      expect(tran, 'trang Đấu trường tràn ngang').toBeLessThanOrEqual(0);
      await arena.locator('#arBack').tap();
      await expect(phu).toHaveCount(0, { timeout: 5_000 });
      await expect(may.locator('.ic[data-app="arena"]')).toBeVisible();
      expect(loi).toEqual([]);
      await context.close();
    });
  }
});

// T-03: khách (chưa đăng nhập, hoặc còn token tài khoản khách cũ) vào Đấu trường chỉ thấy lời mời đăng nhập có `?next=`
// về /may-tinh hoặc chính trang, KHÔNG mount Đấu trường, KHÔNG gọi máy chủ, KHÔNG tạo tài khoản khách.
test('khách: Đấu trường là lời mời đăng nhập, 0 lời gọi tới máy chủ, nút ≥ 44px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const goi: string[] = [];
  await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):5000\//, (r) => { goi.push(new URL(r.request().url()).pathname); return r.abort('connectionrefused'); });
  const page = await context.newPage();
  await page.goto('/goc-hoc/may-tinh/arena.html');
  const moi = page.locator('[data-khoa-khach="arena"]');
  await expect(moi).toBeVisible({ timeout: 20_000 });
  await expect(moi.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', /^\/login\?next=/);
  await expect(moi.getByRole('link', { name: 'Tạo tài khoản' })).toHaveAttribute('href', /^\/register\?next=/);
  await expect(page.locator('#arBot')).toHaveCount(0);
  for (const l of await moi.getByRole('link').all()) expect((await l.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(goi, 'khách mà gọi máy chủ').toEqual([]);
  await context.close();
});
