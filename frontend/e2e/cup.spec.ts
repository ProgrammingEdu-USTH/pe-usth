// Kệ cúp (/cup) trên trình duyệt THẬT, ở điện thoại và máy tính. API giả bằng page.route, đóng vai máy chủ giữ đúng một cúp đang mở.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts "cup\.spec"
import { expect, test, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';
const token = ['h', Buffer.from(JSON.stringify({ sub: 7, email: 'lan@example.com' })).toString('base64url'), 's'].join('.');
const PHAN = ['py-nen', 'py-numpy', 'py-pandas', 'py-truc-quan', 'py-ung-dung', 'py-he-dieu-hanh', 'py-tkinter', 'py-on-tap'];

type Cup = Record<string, unknown>;
const cup = (state: string, o: Cup = {}): Cup => ({ state, opens_on: null, question_count: 10, pass_mark: 8, first: null, second: null, attempts: 0, ...o });
const L1 = { score: 9, total: 10, on: '2026-12-10' };

/** `dung`: số câu máy chủ chấm đúng ở lượt nộp tới. */
async function giaMayChu(page: Page, tuyChon: { cu?: boolean; dung?: number } = {}) {
  const goi: string[] = [];
  const cups: Record<string, Cup> = Object.fromEntries(PHAN.map((p) => [p, cup('none')]));
  cups['py-nen'] = cup('earned', { first: L1, second: { score: 8, total: 10, on: '2026-12-18' }, attempts: 1 });
  cups['py-numpy'] = cup('open', { first: L1 });
  cups['py-pandas'] = cup('waiting', { opens_on: '2099-01-02', first: L1 });
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
    const p = new URL(req.url()).pathname;
    if (p !== '/health') goi.push(`${req.method()} ${p}`);
    const tra = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    if (p.endsWith('/module-tests')) {
      return tra({ ok: true, units: PHAN.map((unit) => ({ unit, question_count: 10, pass_mark: 8, can_take: true, mastered: false, attempts: 0, best_score: null, best_total: null, ...(tuyChon.cu ? {} : { cup: cups[unit] }) })) });
    }
    if (p.endsWith('/cups/py-numpy/generate')) {
      return tra({ ok: true, quiz_id: 41, pass_mark: 8, unit: 'py-numpy', questions: Array.from({ length: 10 }, (_, i) => ({ index: i, question: `Dòng cuối in ra gì? (${i + 1})\n\na = np.arange(${i + 3})\nprint(a[1:].sum())`, options: ['Một số', 'Một mảng', 'Báo lỗi'] })) });
    }
    if (p.endsWith('/module-tests/py-tkinter/generate')) {
      return tra({ ok: true, quiz_id: 42, pass_mark: 8, unit: 'py-tkinter', questions: Array.from({ length: 10 }, (_, i) => ({ index: i, question: `Câu số ${i + 1}?`, options: ['Đúng', 'Sai', 'Báo lỗi'] })) });
    }
    if (p === '/api/quizzes/42/submit') {
      cups['py-tkinter'] = cup('waiting', { opens_on: '2099-01-05', first: { score: 9, total: 10, on: '2098-12-29' } });
      return tra({ ok: true, score: 9, total: 10, detail: Array.from({ length: 10 }, (_, i) => ({ question: 'q', given: 0, correct: i ? 0 : 1, is_correct: i > 0, explanation: null, lesson_id: i, lesson_code: 'TK01' })) });
    }
    if (p === '/api/quizzes/41/submit') {
      const dung = tuyChon.dung ?? 8;
      cups['py-numpy'] = dung >= 8 ? cup('earned', { first: L1, second: { score: dung, total: 10, on: '2026-12-23' }, attempts: 1 }) : cup('waiting', { opens_on: '2099-01-03', first: L1, attempts: 1 });
      return tra({ ok: true, score: dung, total: 10, detail: Array.from({ length: 10 }, (_, i) => ({ question: 'q', given: 0, correct: i < dung ? 0 : 1, is_correct: i < dung, explanation: 'Vì a[1:] bỏ phần tử đầu.', lesson_id: i, lesson_code: i < dung ? 'NP01' : 'NP03' })) });
    }
    return tra({}, 404);
  });
  return goi;
}
const coPhien = (page: Page) => page.addInitScript((t) => localStorage.setItem('pe_access', t), token);
const khongTran = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
/** `toBeVisible` của Playwright vẫn xanh khi thứ cần thấy ở dưới mép màn, nên đo khung thật. */
const trongMan = (page: Page, chu: RegExp) =>
  expect.poll(() => page.locator('main').getByText(chu).first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }).catch(() => false), { message: `${chu} nằm ngoài màn` }).toBe(true);

for (const [ten, viewport] of [['điện thoại', { width: 390, height: 664 }], ['máy tính', { width: 1440, height: 900 }]] as const) {
  test(`${ten}: từ gợi ý tới cúp: mở đúng cúp, làm lần hai, máy chủ chấm đạt, kệ đổi theo`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport, hasTouch: ten === 'điện thoại', isMobile: ten === 'điện thoại' });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await coPhien(page);
    const goi = await giaMayChu(page);
    await page.goto('/cup');
    const o = (phan: string) => page.locator(`main li a[href="#${phan}"]`);
    await expect(o('py-nen')).toContainText('Cúp vàng từ 18/12');
    await expect(o('py-numpy')).toContainText('Có cúp, làm được lần hai');
    await expect(o('py-pandas')).toContainText('Có cúp, lần hai từ 02/01/2099');
    await expect(page.locator('main li a')).toHaveCount(8);
    await khongTran(page);

    await page.getByRole('link', { name: 'Làm lần hai: NumPy' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('NumPy');
    await trongMan(page, /^NumPy$/);
    for (const b of await page.locator('main button:visible, main a:visible, main summary:visible').all()) {
      expect(await b.evaluate((el: HTMLElement) => el.offsetHeight), await b.innerText()).toBeGreaterThanOrEqual(44);
    }
    await page.getByRole('button', { name: 'Làm lần hai →' }).click();
    await trongMan(page, /Câu 1\/10/);
    await khongTran(page);
    const nop = page.locator('main button').last();
    await expect(nop).toBeDisabled();
    for (let i = 1; i <= 10; i++) await page.getByRole('group', { name: `Câu ${i}`, exact: true }).getByText('Một số').click();
    await nop.click();
    await trongMan(page, /Cúp NumPy đã lên vàng/);
    /* Máy chủ báo cúp đã đổi, nhưng điểm và lời giải thích phải còn đó cho người học đọc. */
    await expect(page.getByText('Đạt 8/10 ngày 23/12')).toBeAttached();
    await expect(page.getByText('Vì a[1:] bỏ phần tử đầu.').first()).toBeAttached();
    await expect(page.getByText('Nên mở lại, theo những câu bạn vừa sai:')).toBeAttached();

    await page.goBack();
    await expect(o('py-numpy')).toContainText('Cúp vàng từ 23/12');
    await expect(page.locator('main')).toContainText('3/8 cúp, 2 cúp vàng');
    expect(goi.filter((g) => g.startsWith('POST'))).toEqual(['POST /api/courses/python_advanced/cups/py-numpy/generate', 'POST /api/quizzes/41/submit']);
    expect(loi).toEqual([]);
    await ctx.close();
  });
}

test('đạt lần một là có cúp ngay, và biết ngày nào quay lại để lên vàng', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await coPhien(page);
  await giaMayChu(page);
  await page.goto('/cup#py-tkinter');
  const hinh = page.locator('main [data-bac]');
  await expect(hinh).toHaveAttribute('data-bac', 'chua');
  await page.getByRole('button', { name: 'Làm bài kiểm tra →' }).click();
  for (let i = 1; i <= 10; i++) await page.getByRole('group', { name: `Câu ${i}`, exact: true }).getByText('Đúng').click();
  await page.getByRole('button', { name: 'Nộp bài →' }).click();
  await trongMan(page, /Bạn có cúp Tkinter/);
  await trongMan(page, /Từ 05\/01\/2099, đạt thêm một đề khác thì cúp lên vàng/);
  await expect(hinh).toHaveAttribute('data-bac', 'cup');
  await page.goto('/cup');
  await expect(page.locator('main li a[href="#py-tkinter"]')).toContainText('Có cúp, lần hai từ 05/01/2099');
  await expect(page.locator('main')).toContainText('4/8 cúp, 1 cúp vàng');
});

test('lần hai chưa đạt: nói cần bao nhiêu câu, chỉ đúng bài nên mở lại, hẹn ngày; không có nút làm lại ngay', async ({ page }) => {
  await coPhien(page);
  await giaMayChu(page, { dung: 6 });
  await page.goto('/cup#py-numpy');
  await page.getByRole('button', { name: 'Làm lần hai →' }).click();
  for (let i = 1; i <= 10; i++) await page.getByRole('group', { name: `Câu ${i}`, exact: true }).getByText('Một số').click();
  await page.getByRole('button', { name: 'Nộp bài →' }).click();
  await expect(page.locator('main')).toContainText('Chưa đạt: cần 8 câu đúng. 6/10 câu đúng');
  await expect(page.locator('main')).toContainText('Làm lại lần hai được từ 03/01/2099');
  const moLai = page.getByText('Nên mở lại, theo những câu bạn vừa sai:').locator('..').getByRole('link');
  await expect(moLai).toHaveCount(1);
  await expect(moLai).toHaveAttribute('href', /\/lesson\/python_advanced\?lesson=/);
  await expect(page.locator('main button')).toHaveCount(0);
});

test('chưa có phiên: kệ trống, mời tạo tài khoản, không gọi máy chủ; mở một cúp cũng vậy', async ({ page }) => {
  const goi = await giaMayChu(page);
  await page.goto('/cup');
  await expect(page.locator('main li a')).toHaveCount(8);
  await expect(page.getByRole('link', { name: 'Tạo tài khoản' })).toBeVisible();
  await page.locator('main li a').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Python nền tảng');
  await expect(page.locator('main button')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(goi).toEqual([]);
});

test('máy chủ bản cũ chưa có cúp: nói chưa đọc được, không vẽ kệ trống', async ({ page }) => {
  await coPhien(page);
  await giaMayChu(page, { cu: true });
  await page.goto('/cup');
  await expect(page.locator('main')).toContainText('Chưa đọc được cúp của bạn');
  await expect(page.locator('main li a')).toHaveCount(0);
});
