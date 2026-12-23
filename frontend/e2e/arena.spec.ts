// Đấu trường trong Máy tính Góc học (public/goc-hoc/may-tinh/arena/*) trên điện thoại và máy tính bảng.
//
// Đấu trường KHÔNG mở trong một cửa sổ của máy tính: như PE-3d, nó là trang arena.html phủ kín cửa sổ
// trình duyệt. Mở thẳng /goc-hoc/may-tinh/ (không có trang cha) thì bấm biểu tượng là chuyển hẳn sang
// arena.html — các ca dưới đi đường đó. Ca cuối đi đường thật của người học: /may-tinh, máy tính nằm trong
// iframe, trang cha dựng lớp phủ (components/goc-hoc/ArenaOverlay.tsx).
//
// VÌ SAO CÓ SPEC NÀY. Màn mở đầu là PHÒNG LUYỆN: ES module gốc nạp bằng import() trong một trang TĨNH, chấm bằng worker
// MODULE + Pyodide 314 tự host, không cần máy chủ. Ba thứ chỉ đo được trên trình duyệt thật: CSP của trang có cho worker
// module + wasm không; bấm xong thì kết quả có nằm TRONG màn điện thoại không; và chưa bấm "Đấu với người thật" thì có thật
// là không gọi API nào không (gọi là tạo tài khoản khách). Bộ unit arena-grader/arena-luyen chạy cùng mã đó trong Node.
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
async function chuanBi(context: BrowserContext, api?: (r: Route) => Promise<void> | void) {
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
  await expect(page.locator('#arVao')).toBeVisible({ timeout: 20_000 });
}
/** Từ phòng luyện sang phần đấu với người thật (nạp ui.js, bắt đầu gọi API). */
async function sangOnline(page: Page) {
  await page.locator('[data-lam="online"]').tap();
  await expect(page.locator('#arQueue')).toBeVisible({ timeout: 20_000 });
}
/** Người đã học tới một bài, chọn sẵn kiểu trận: đúng thứ sảnh tự cất khi người chơi chọn. */
const daChon = (context: BrowserContext, bai: string, loai: 'viet' | 'bat' | 'doan') =>
  context.addInitScript(([b, l]) => { if (!localStorage.getItem('pe-dau-truong-chon')) localStorage.setItem('pe-dau-truong-chon', JSON.stringify({ bai: b, loai: l, doi: 'de' })); }, [bai, loai]);
async function vaoDe(page: Page, ma: string) {
  await page.locator(`[data-lam="chon-de"][data-id="${ma}"]`).tap();
  await page.locator('#arVao').tap();
  await page.waitForTimeout(400); // luyen.js bỏ cú chạm thứ hai cùng chỗ trong 350 ms sau khi đổi màn; người thật không bấm nhanh vậy
}

/** Đo bằng offsetWidth/offsetHeight: màn kết quả có hoạt ảnh scale khi vào, getBoundingClientRect nói dối lúc đó. */
const doKhung = (page: Page) => page.evaluate(() => {
  const nho: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('.arena button, .arena a[href], .arena input, .arena select, .arena summary, #arBack')) {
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

const SAI = 'tre = 0\nfor phut in den:\n    if phut >= 15:\n        tre += 1\n';
const DUNG = SAI.replace('>=', '>');
/** Sổ kết quả trong bản chép localStorage. */
const so = (kho: string) => JSON.parse(JSON.parse(kho)['pe-dau-truong-v1'] ?? '{"muc":{}}').muc;
const chepKho = (page: Page) => page.evaluate(() => JSON.stringify(localStorage));

test.describe('Đấu trường · cảm ứng', () => {
  for (const [w, h] of KHO) {
    test(`sảnh ${w}×${h}: thấy ngay "Vào trận", không tràn ngang, đích bấm ≥ 44px, và chưa gọi API nào`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const api: string[] = [];
      await chuanBi(context, (r) => { api.push(r.request().url()); return r.abort('connectionrefused'); });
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
      await expect(page.locator('#arVao')).toBeInViewport({ ratio: 1, timeout: 20_000 });
      await expect(page.locator('.arena')).toContainText('không phải AI');
      for (const loai of ['bat', 'doan', 'viet']) {
        await page.locator(`[data-lam="loai"][data-id="${loai}"]`).tap();
        await expect(page.locator('#arVao'), loai).toBeInViewport({ ratio: 1 });
        const d = await doKhung(page);
        expect(d.tranTrang, `${loai}: trang tràn ngang`).toBeLessThanOrEqual(0);
        expect(d.tranArena, `${loai}: trang Đấu trường tràn ngang`).toBeLessThanOrEqual(0);
        expect(d.nho, `${loai}: đích bấm dưới 44px`).toEqual([]);
        // …và không đi theo sang trang Đấu trường (từng che 2/5 nút "Đấu online")
        expect(d.goiYXoay).toBe(false);
      }
      expect(api, 'mở phòng luyện không được gọi API: gọi là tạo tài khoản khách').toEqual([]);
      expect(loi).toEqual([]);
      await context.close();
    });
  }

  test('máy chủ tắt: phần đấu với người thật khoá nút và nói chưa kết nối được, "Về phòng luyện" vẫn đưa về chỗ chơi được', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    await sangOnline(page);
    await expect(page.locator('.ar-conn')).toContainText('Chưa kết nối được máy chủ', { timeout: 20_000 });
    await expect(page.locator('#arQueue')).toBeDisabled();
    // chưa có hồ sơ đấu thật thì không in Elo mặc định như thể là của người chơi
    await expect(page.locator('.arena')).toContainText('Chưa có số liệu trận online');
    await expect(page.locator('.arena')).not.toContainText('1000 Elo');
    const d = await doKhung(page);
    expect([d.tranTrang, d.tranArena].every((x) => x <= 0), JSON.stringify(d)).toBe(true);
    expect(d.nho, 'đích bấm dưới 44px').toEqual([]);
    await page.locator('#arVeLuyen').tap();
    await expect(page.locator('#arVao')).toBeVisible();
    expect(loi).toEqual([]);
    await context.close();
  });

  // 02/12/2026: DB production thiếu bảng arena_*, mọi lượt đọc trả 500 — trang báo "Offline · chưa kết nối được máy
  // chủ" và người vận hành đi bật máy chấm Azure. Máy chủ CÓ trả lời thì phải nói đó là lỗi máy chủ, kèm mã yêu cầu.
  test('máy chủ trả 500: báo "máy chủ đang gặp lỗi" kèm mã yêu cầu, KHÔNG báo chưa kết nối được', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
    await chuanBi(context, (r) => {
      const req = r.request();
      if (req.method() === 'OPTIONS') {
        return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
      }
      const path = new URL(req.url()).pathname;
      const body = path === '/auth/guest'
        ? { ok: true, access: 'h.eyJlbWFpbCI6Imd1ZXN0X3hAZ3Vlc3QubG9jYWwifQ.s', refreshExpiresIn: 3600 }
        : { error: { status: 500, message: 'Đã có lỗi xảy ra, xin vui lòng thử lại sau', detail: null }, request_id: 'req-arena-500' };
      return r.fulfill({ status: path === '/auth/guest' ? 200 : 500, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    });
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    await sangOnline(page);
    const banner = page.locator('.ar-conn');
    await expect(banner).toContainText('Máy chủ Arena đang gặp lỗi (mã 500)', { timeout: 20_000 });
    await expect(banner).toContainText('req-arena-500');
    await expect(banner).not.toContainText('Chưa kết nối được');
    await expect(page.locator('#arQueue')).toBeDisabled();
    await expect(page.locator('#arVeLuyen')).toBeEnabled();
    expect(loi).toEqual([]);
    await context.close();
  });

  // Máy chủ sống, đã đăng nhập thật, nhưng chưa cấu hình máy chấm (ARENA_GRADER_SANDBOX mặc định pyodide, không có
  // gói): trước đây người chơi ghép xong mới nhận 503 GRADER_OFFLINE. Nay GET /api/arena/me báo graderReady:false và
  // sảnh nói trước và khoá đúng các nút cần chấm.
  test('máy chấm online chưa bật (graderReady:false): băng báo rõ, khoá đấu code online, đường về phòng luyện vẫn mở', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
    await chuanBi(context, (r) => {
      const req = r.request();
      if (req.method() === 'OPTIONS') {
        return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
      }
      const path = new URL(req.url()).pathname;
      const bodies: Record<string, unknown> = {
        '/auth/guest': { ok: true, access: 'h.eyJlbWFpbCI6InRoYXRAZXhhbXBsZS5jb20ifQ.s', refreshExpiresIn: 3600 },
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
    await sangOnline(page);
    const banner = page.locator('#arGrader');
    await expect(banner).toContainText('Máy chấm online chưa bật', { timeout: 20_000 });
    await expect(banner).toContainText('Đoán kết quả');
    await expect(page.locator('#arQueue')).toBeDisabled();
    await expect(page.locator('#arCreate')).toBeDisabled();
    await expect(page.locator('#arVeLuyen')).toBeEnabled();
    // máy chủ đã nối được thì không được báo là chưa
    await expect(page.locator('.ar-conn.bad').filter({ hasText: 'Chưa kết nối được' })).toHaveCount(0);
    expect(loi).toEqual([]);
    await context.close();
  });

  // Đề và câu hỏi của trận online chỉ lấy trong bài cả hai đã học (src/arena/bai-da-hoc.ts); không có thì màn hình phải nói.
  for (const [w, h] of [[390, 664], [1440, 900]] as Array<[number, number]>) {
    test(`đấu với người thật ${w}×${h}: sảnh, phòng thi và Đoán kết quả nói rõ đề có thuộc bài đã học không`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: true });
      const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
      const gio = (ms: number) => new Date(Date.now() + ms).toISOString();
      const de = (id: string, title: string, lessons: string[]) => ({ id, title, lessons, difficulty: 'easy', durationSec: 600, testCount: 10, topic: 'Danh sách' });
      const nguoi = (id: number, name: string) => ({ id, name, rating: 1000, bestPassed: 0, submissionCount: 0, done: false });
      let daHoc: string[] = [], tran: unknown = null, doan: unknown = null, soCau = 3;
      await chuanBi(context, (r) => {
        const req = r.request();
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
        const path = new URL(req.url()).pathname, hoSo = { ok: true, rating: 1000, wins: 0, losses: 0, draws: 0, rank: null };
        const bodies: Record<string, unknown> = {
          '/auth/guest': { ok: true, access: 'h.eyJlbWFpbCI6InRoYXRAZXhhbXBsZS5jb20ifQ.s', refreshExpiresIn: 3600 },
          '/api/user': { id: 7, name: 'Người chơi', email: 'that@example.com' },
          '/api/arena/me': { ...hoSo, graderReady: true, lessonsDone: daHoc },
          '/api/arena/problems': { ok: true, problems: [de('kho', 'Lưới có vật cản', ['PY11', 'PY16']), de('vua', 'Dãy tăng dài nhất', ['PY14', 'PY16'])] },
          '/api/arena/matches/current': { ok: true, serverTime: gio(0), match: tran },
          '/api/arena/matches/5': { ok: true, serverTime: gio(0), match: tran },
          '/api/arena/quiz/me': { ...hoSo, questionsReady: soCau },
          '/api/arena/quiz/matches/current': { ok: true, serverTime: gio(0), match: doan },
          '/api/arena/quiz/matches/9': { ok: true, serverTime: gio(0), match: doan },
        };
        return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(bodies[path] ?? { ok: true, items: [], entries: [], submissions: [], me: null }) });
      });
      const page = await context.newPage();
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      const chup = async (ten: string) => { if (process.env.ARENA_ANH) await page.screenshot({ path: `${process.env.ARENA_ANH}/${ten}-${w}.png` }); };
      const vaoOnline = () => page.reload(); // tab nhớ đang ở phần online

      await moArena(page);
      await page.locator('[data-lam="online"]').tap();
      await expect(page.locator('#arVua')).toContainText('chưa hoàn thành đủ bài cho đề nào', { timeout: 20_000 });
      await expect(page.locator('#arQueue')).toBeEnabled(); // vẫn cho đấu: có người biết Python từ trước
      await expect(page.locator('.ar-probs li').first()).toContainText('còn thiếu bài 11, 16');
      await chup('sanh-chua-hoc');
      daHoc = ['PY14', 'PY16'];
      await vaoOnline();
      await expect(page.locator('#arVua')).toContainText('đủ bài cho 1 trong 2 đề', { timeout: 20_000 });
      await expect(page.locator('.ar-probs li').first(), 'đề vừa bài đứng đầu').toContainText('vừa bài bạn đã học');
      await chup('sanh-da-hoc');
      const d = await doKhung(page);
      expect(d.tranTrang).toBeLessThanOrEqual(0);
      expect(d.tranArena).toBeLessThanOrEqual(0);
      await page.locator('.ar-mode button').nth(1).tap();
      await expect(page.locator('.qz-hero')).toContainText('đủ bài cho 3 câu', { timeout: 20_000 });
      await chup('doan-sanh');

      // Phòng thi: đề ngoài bài đã học thì câu nói đứng ngay trên đề
      tran = {
        id: 5, code: 'ABCDEF', status: 'active', isPublic: true, role: 'guest', createdAt: gio(0), startedAt: gio(0), deadlineAt: gio(600_000), finishedAt: null,
        me: nguoi(7, 'Người chơi'), opponent: nguoi(8, 'Minh'), mySubmissionCount: 0, myBestPassed: 0, result: null,
        fit: { shared: false, lessons: ['PY14', 'PY16'], missing: ['PY14', 'PY16'] },
        problem: { ...de('vua', 'Dãy tăng dài nhất', []), statement: 'Cho dãy số doanh thu theo ngày.\nTrả về độ dài đoạn tăng dài nhất.', signature: 'def solve(nums)', starterCode: 'def solve(nums):\n    pass\n', examples: [{ args: [[1, 2, 3]], expected: 3 }] },
      };
      await page.evaluate(() => localStorage.setItem('pe-arena-mode', 'code'));
      await vaoOnline();
      await expect(page.locator('.ar-fit')).toContainText('Đề này dùng bài 14, 16 mà bạn chưa hoàn thành', { timeout: 20_000 });
      await expect(page.locator('.ar-fit')).toBeInViewport({ ratio: 1 });
      await chup('tran-ngoai-bai');

      // Đoán kết quả: câu ngoài bài được ghi ngay trên đoạn mã
      tran = null; soCau = 40;
      const cau = { index: 0, code: 'print(1 + 1)', lesson: 'PY05 · Phép toán', outside: true, opts: ['2', '11', '3', 'lỗi'], openAt: gio(0), closeAt: gio(15_000), revealUntil: gio(18_000), closed: false, answer: null, myChoice: null, myPoints: null, oppAnswered: false, oppChoice: null, oppPoints: null };
      doan = { id: 9, status: 'active', role: 'guest', phase: 'question', current: 0, total: 5, outsideCount: 2, createdAt: gio(0), startedAt: gio(0), endsAt: gio(90_000), finishedAt: null, me: nguoi(7, 'Người chơi'), opponent: nguoi(8, 'Minh'), myScore: 0, oppScore: 0, result: null, questions: [cau] };
      await page.evaluate(() => localStorage.setItem('pe-arena-mode', 'quiz'));
      await vaoOnline();
      await expect(page.locator('.qz-card')).toContainText('ngoài những bài cả hai đã học', { timeout: 20_000 });
      await chup('doan-ngoai-bai');
      expect(loi).toEqual([]);
      await context.close();
    });
  }

  for (const [w, h] of [[390, 664], [844, 390]] as Array<[number, number]>) {
    test(`Viết mã ${w}×${h}: nộp sai thì thấy ngay đầu vào nhỏ nhất làm mã sai, sửa xong thì thắng và có đường về đúng bài`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      await chuanBi(context);
      await daChon(context, 'PY14', 'viet');
      const page = await context.newPage();
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED/.test(m.text())) loi.push(m.text()); });
      await moArena(page);
      await vaoDe(page, 'PY14-di-tre');
      const ma = page.locator('#arCode');
      await expect(ma).toHaveCSS('font-size', '16px'); // dưới 16px thì iOS tự phóng to trang
      const d = await doKhung(page);
      expect(d.tranTrang).toBeLessThanOrEqual(0);
      expect(d.tranArena).toBeLessThanOrEqual(0);
      expect(d.nho, 'đích bấm trong phòng đấu').toEqual([]);

      await ma.fill(SAI);
      await page.locator('#arNop').tap();
      const ca = page.locator('#arOut .ar-ca');
      await expect(ca).toContainText('den = [15]', { timeout: 60_000 });
      await expect(ca).toBeInViewport({ ratio: 0.9 });
      await page.locator('[data-lam="vi-sao"]').tap();
      await expect(page.locator('#arOut')).toContainText('>= tính cả giá trị nằm đúng ở mốc');
      await expect(ma, 'nộp sai không mất bài').toHaveValue(SAI);

      await ma.fill(DUNG);
      await page.locator('#arNop').tap();
      await expect(page.locator('.ar-result h2')).toHaveText('Bạn thắng!', { timeout: 30_000 });
      await expect(page.locator('.ar-result h2')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.ar-result .ar-bai')).toHaveAttribute('href', '/lesson/python_advanced?lesson=8');
      const kho = await chepKho(page);
      expect(so(kho)['viet/PY14-di-tre']).toMatchObject({ k: 'can-goi-y', lan: 1, xong: 1 });
      expect(kho, 'sổ kết quả không giữ mã nguồn').not.toContain('tre += 1');
      expect((await doKhung(page)).nho, 'đích bấm ở màn kết quả').toEqual([]);
      expect(loi).toEqual([]);
      await context.close();
    });
  }

  test('Bắt lỗi 390×664: ví dụ của đề không lộ lỗi, nhập đúng mốc thì lộ, sửa một dấu là xong', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await daChon(context, 'PY14', 'bat');
    const page = await context.newPage();
    await moArena(page);
    await vaoDe(page, 'PY14-di-tre');
    // Lần chơi thứ mấy thì ra bản sai thứ mấy: đọc mã đang hiện để biết đầu vào nào làm lộ nó
    const code = (await page.locator('.ar-dongma').allInnerTexts()).map((x) => x.replace(/^\s*\d+/, '')).join('\n');
    const [lo, sua] = code.includes('tre + phut') ? ['[16]', ['tre = tre + phut', 'tre = tre + 1']] : code.includes('>=') ? ['[15]', ['>=', '>']] : ['[16, 16]', ['tre = 1', 'tre += 1']];
    await page.locator('#arThu').tap(); // ô nhập điền sẵn một ví dụ mà mã vẫn đúng
    await expect(page.locator('#arOut')).toContainText('Chỗ này mã vẫn đúng', { timeout: 60_000 });
    await expect(page.locator('#arOut p').first()).toBeInViewport({ ratio: 1 });
    await page.locator('input[name="v0"]').fill('[15');
    await page.locator('#arThu').tap();
    await expect(page.locator('#arOut .ar-err')).toContainText('Viết như trong Python');
    await page.locator('input[name="v0"]').fill(lo as string);
    await page.locator('#arThu').tap();
    await expect(page.locator('#arOut .ar-tieude')).toContainText('Bắt được rồi', { timeout: 30_000 });
    await expect(page.locator('#arOut .ar-tieude')).toBeInViewport({ ratio: 1 });
    const ma = page.locator('#arCode');
    await ma.fill((await ma.inputValue()).replace(sua[0], sua[1]));
    await page.locator('#arNop').tap();
    await expect(page.locator('.ar-result h2')).toHaveText('Bạn thắng!', { timeout: 30_000 });
    await expect(page.locator('.ar-result')).toContainText('Lỗi cài sẵn ở dòng');
    await context.close();
  });

  test('tải lại trang giữ bài đang viết; mở Đấu trường lần khác thì sảnh mời làm tiếp đúng trận đó', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await daChon(context, 'PY14', 'viet');
    const page = await context.newPage();
    await moArena(page);
    await vaoDe(page, 'PY14-di-tre');
    await page.locator('#arCode').fill(SAI);
    await page.locator('#arNop').tap();
    await expect(page.locator('#arOut .ar-ca')).toContainText('den = [15]', { timeout: 60_000 });
    await page.reload();
    await expect(page.locator('#arCode')).toHaveValue(SAI, { timeout: 20_000 });
    // "Vì sao?" dẫn người chơi sang bài học: bấm Back về thì đầu vào làm mã sai vẫn phải còn đó
    await expect(page.locator('#arOut .ar-ca')).toContainText('den = [15]');
    await page.goto('about:blank');
    await page.goto('/goc-hoc/may-tinh/arena.html');
    await expect(page.locator('.ar-loithach')).toContainText('Bạn đang làm dở đề Đếm người đi trễ', { timeout: 20_000 });
    await page.locator('#arVao').tap(); // trận mới sẽ xoá bài dở, nên phải hỏi lại
    await expect(page.locator('#arVao')).toContainText('Bấm lần nữa');
    await page.locator('[data-lam="lam-tiep"]').tap();
    await expect(page.locator('#arCode')).toHaveValue(SAI);
    await context.close();
  });

  test('dừng lúc máy đang chấm: không ghi gì, không tự thành thắng; đã xem lời giải thì làm lại chỉ tính là cần gợi ý', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await context.route(/pyodide.*\.wasm$/, async (r) => { await new Promise((x) => setTimeout(x, 3000)); await r.continue(); });
    await daChon(context, 'PY14', 'viet');
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moArena(page);
    await vaoDe(page, 'PY14-di-tre');
    await page.locator('#arCode').fill(DUNG);
    await page.locator('#arNop').tap();
    await expect(page.locator('#arOut')).toContainText('Đang nạp Python');
    /** Chạm hai lần liền tay thì cú thứ hai bị bỏ qua, để không ai dừng nhầm: phải nghỉ một nhịp như người thật đọc chữ trên nút. */
    const dungHan = async () => {
      const dung = page.locator('[data-lam="dung"]');
      await dung.tap();
      await expect(dung).toHaveText('Bấm lần nữa để dừng');
      await page.waitForTimeout(400);
      await dung.tap();
    };
    await dungHan();
    await expect(page.locator('.ar-result h2')).toHaveText('Chưa xong đề này');
    await page.locator('[data-lam="tiep"]').tap(); // "Đề khác" phải là đề KHÁC, và nút Nộp bài của trận mới phải bấm được ngay
    await expect(page.locator('.ar-prob h2')).toBeVisible();
    await expect(page.locator('.ar-prob h2')).not.toHaveText('Đếm người đi trễ');
    await page.locator('#arCode').fill('x = (');
    await page.locator('#arNop').tap();
    await expect(page.locator('#arOut .ar-khongchay')).toContainText('chưa tính là một lần nộp', { timeout: 30_000 });
    expect(so(await chepKho(page)), 'dừng giữa chừng mà chưa nộp sai lần nào thì không có gì để ghi').toEqual({});

    await dungHan();
    await page.locator('[data-lam="ve-sanh"]').tap();
    await page.waitForTimeout(400); // vừa đổi màn: cú chạm liền tay ở cùng chỗ cũng bị bỏ qua
    await vaoDe(page, 'PY14-di-tre');
    await page.locator('#arCode').fill(DUNG);
    await page.locator('#arNop').tap();
    await expect(page.locator('.ar-result h2')).toHaveText('Bạn thắng!', { timeout: 30_000 });
    expect(so(await chepKho(page))['viet/PY14-di-tre'].k).toBe('can-goi-y');
    expect(loi).toEqual([]);
    await context.close();
  });

  test('vừa làm chưa đúng ở bài khác: đề của đúng bài đó ra trước và nói vì sao; kiểu sai lạ thì "Vì sao?" chỉ dòng máy đã sửa thử', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await context.addInitScript(() => localStorage.setItem('pe-ho-so-chup-v1', JSON.stringify({
      v: 1, sai: [], goiY: [], xong: Array.from({ length: 15 }, (_, i) => ({ khoa: 'python_advanced', ma: `PY${String(i + 1).padStart(2, '0')}` })),
      lanSai: [{ nguon: 'bai-hoc', muc: 'x', bai: [{ khoa: 'python_advanced', ma: 'PY14' }], kieu: 'chay-ma', ketQua: 'chua-duoc', luc: 0 }],
    })));
    const page = await context.newPage();
    await moArena(page);
    await expect(page.locator('.ar-de-chon')).toContainText('Bạn chưa làm được bài tập viết mã của bài 14. Đề này luyện lại đúng bài đó.');
    await expect(page.locator('.ar-de-chon')).toBeInViewport({ ratio: 0.9 });
    await page.locator('[data-lam="loai"][data-id="viet"]').tap();
    await vaoDe(page, 'PY14-di-tre');
    await page.locator('#arCode').fill(DUNG.replace('15', '14'));
    await page.locator('#arNop').tap();
    await expect(page.locator('#arOut .ar-ca')).toContainText('den = [15]', { timeout: 60_000 });
    await page.locator('[data-lam="vi-sao"]').tap();
    await expect(page.locator('#arOut')).toContainText('Chỉ cần sửa một chỗ ở dòng 3. Máy đã sửa thử chỗ đó rồi chạy lại');

    // Trang lộ trình dẫn thẳng về một đề; mã lạ thì phòng luyện mở như thường
    const moc = await context.newPage();
    await moc.goto('/goc-hoc/may-tinh/arena.html#muc=viet/PY09-gia-ve');
    await expect(moc.locator('.ar-de-chon')).toContainText('Giá vé theo tuổi', { timeout: 20_000 });
    await expect(moc.locator('[data-lam="loai"][data-id="viet"]')).toHaveAttribute('aria-pressed', 'true');
    await moc.goto('about:blank');
    await moc.goto('/goc-hoc/may-tinh/arena.html#muc=viet/PY99-<b>');
    await expect(moc.locator('.ar-de-chon')).toContainText('Bài 14', { timeout: 20_000 });
    await expect(moc.locator('#arBack')).toHaveText('Máy tính');
    // Đi từ một trang khác của site tới thì nút trên cùng về lại trang đó, không đẩy người học sang Góc học
    await moc.goto('/quan-may/index.html');
    await moc.evaluate(() => { location.href = '/goc-hoc/may-tinh/arena.html#muc=viet/PY09-gia-ve'; });
    await expect(moc.locator('.ar-de-chon')).toContainText('Giá vé theo tuổi', { timeout: 20_000 });
    await expect(moc.locator('#arBack')).toHaveText('Quay lại');
    await moc.locator('#arBack').click();
    await expect(moc).toHaveURL(/quan-may/);
    await context.close();
  });

  test('sảnh theo hồ sơ người học: đề của bài mới nhất ra trước, đề cần bài chưa học thì khoá và nói cần bài nào', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await context.addInitScript(() => localStorage.setItem('pe-ho-so-chup-v1', JSON.stringify({
      v: 1, khaoSat: null, xong: ['PY01', 'PY02', 'PY04', 'PY05', 'PY06', 'PY09'].map((ma) => ({ khoa: 'python_advanced', ma })), sai: [], phanVung: [], goiY: [],
    })));
    const page = await context.newPage();
    await moArena(page);
    await expect(page.locator('.ar-de-chon')).toContainText('Bài 9');
    await expect(page.locator('.ar-de-chon')).toContainText('bài gần nhất bạn đã học');
    await expect(page.locator('.ar-sanh')).toContainText('Lấy từ những bài bạn đã làm trên PE');
    const khoa = page.locator('[data-lam="chon-de"][data-id="PY14-di-tre"]');
    await expect(khoa).toBeDisabled();
    await expect(khoa).toContainText('Cần học bài 14');
    // Người học sửa được: tự chọn bài, rồi quay lại dữ liệu của mình
    await page.locator('#arBaiDaHoc').selectOption('PY14');
    await expect(khoa).toBeEnabled();
    await page.locator('[data-lam="theo-du-lieu"]').tap();
    await expect(khoa).toBeDisabled();
    await context.close();
  });

  test('thách bạn bè bằng đường dẫn: không gọi máy chủ, nói rõ kết quả là do người gửi tự gửi', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    const api: string[] = [];
    await chuanBi(context, (r) => { api.push(r.request().url()); return r.abort('connectionrefused'); });
    // Trình duyệt trong ứng dụng nhắn tin: không có navigator.share, và chặn chép
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('chặn')) }, configurable: true });
    });
    await daChon(context, 'PY14', 'viet');
    const page = await context.newPage();
    await moArena(page);
    await vaoDe(page, 'PY14-di-tre');
    await page.locator('#arCode').fill(DUNG);
    await page.locator('#arNop').tap();
    await expect(page.locator('.ar-result h2')).toHaveText('Bạn thắng!', { timeout: 60_000 });
    await page.locator('[data-lam="mo-thach"]').tap();
    await page.locator('#arTen').fill('An lớp B1');
    await page.locator('[data-lam="gui-thach"]').tap();
    const link = await page.locator('.ar-duongdan').inputValue();
    expect(link).toContain('/goc-hoc/may-tinh/arena.html#thach=');

    const ban = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await chuanBi(ban, (r) => { api.push(r.request().url()); return r.abort('connectionrefused'); });
    const p2 = await ban.newPage();
    await p2.goto(link);
    const moi = p2.locator('.ar-loithach');
    await expect(moi).toContainText('An lớp B1 thách bạn', { timeout: 20_000 });
    await expect(moi).toContainText('PE không kiểm được');
    await expect(moi).toContainText('Đề dùng kiến thức tới bài 14'); // người nhận chưa có dữ liệu học: nói bài, không nói họ "chưa học"
    await p2.locator('[data-lam="nhan-thach"]').tap();
    await expect(p2.locator('.ar-score')).toContainText('An lớp B1');
    await expect(p2.locator('.ar-prob h2')).toHaveText('Đếm người đi trễ');
    expect(api).toEqual([]);
    await context.close(); await ban.close();
  });

  test('bật tiết kiệm dữ liệu: mở sảnh không tự tải Python, và Đoán kết quả chơi hết mà không cần Python', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    await chuanBi(context);
    await context.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} }, configurable: true }));
    const nang: string[] = [];
    context.on('request', (r) => { if (/\/pyodide\//.test(r.url())) nang.push(r.url()); });
    const page = await context.newPage();
    await moArena(page);
    await page.locator('[data-lam="loai"][data-id="doan"]').tap();
    await page.locator('#arVao').tap();
    for (let i = 0; i < 5; i++) {
      const o = page.locator('.qz-opt');
      await expect(o).toHaveCount(4);
      for (const x of await o.all()) await expect(x).toBeInViewport({ ratio: 1 });
      await o.nth(i % 4).tap();
      await expect(page.locator('#arGiai b')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#arCauTiep')).toBeInViewport({ ratio: 1 });
      await page.locator('#arCauTiep').tap();
    }
    await expect(page.locator('.ar-result .ar-cau li')).toHaveCount(5);
    expect(nang).toEqual([]);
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
      await expect(arena.locator('#arVao')).toBeVisible({ timeout: 20_000 });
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

test('Đấu trường · bàn phím: Tab thụt dòng trong ô mã, Esc rồi Tab thì ra khỏi ô; chấm xong tiêu điểm về nút vừa bấm', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await chuanBi(context);
  await daChon(context, 'PY14', 'viet');
  const page = await context.newPage();
  await page.goto('/goc-hoc/may-tinh/arena.html');
  await page.locator('[data-lam="chon-de"][data-id="PY14-di-tre"]').click();
  await page.keyboard.press('Enter'); // chọn đề xong thì tiêu điểm đứng ở "Vào trận"
  const ma = page.locator('#arCode');
  await ma.fill('');
  await page.keyboard.press('Tab');
  await expect(ma).toHaveValue('    ');
  await ma.fill(SAI);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(ma).not.toBeFocused();
  await page.locator('#arNop').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#arOut .ar-ca')).toContainText('den = [15]', { timeout: 60_000 });
  await expect(page.locator('#arNop')).toBeFocused();
  await context.close();
});
