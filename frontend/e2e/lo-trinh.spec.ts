// Bản đồ toàn khoá (/lo-trinh): bài kiểm tra cuối phần và con dấu "đã vững", trên trình duyệt thật.
//
// KHÔNG CẦN BACKEND: mọi lời gọi API được giả bằng page.route. Spec này chứng minh phần GIAO DIỆN — gọi đúng route,
// gửi đủ đáp án theo thứ tự, hiện kết quả, con dấu và gợi ý học tiếp đổi theo — còn việc chấm điểm và luật "đạt từ 8/10"
// nằm ở máy chủ và có spec jest riêng (`src/quizzes/module-test.spec.ts`).
// Chưa nằm trong `test:e2e` của CI (như arena.spec.ts): chạy riêng
//   PW_CHANNEL=chrome npx playwright test -c e2e/playwright.config.ts "lo-trinh\.spec\.ts"
import { test, expect, Page, Route } from '@playwright/test';

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const mau = (unit: string, o: Record<string, unknown> = {}) => ({
  unit, question_count: 10, pass_mark: 8, can_take: true, mastered: false, attempts: 0, best_score: null, best_total: null, ...o,
});
const DE = Array.from({ length: 10 }, (_, i) => ({ index: i, question: `Câu hỏi số ${i + 1}?`, options: ['Phương án A', 'Phương án B', 'Phương án C'] }));
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function chuanBi(page: Page, opts: { coPhien: boolean; diem: number }) {
  const goi: string[] = [];
  const nop: { answers?: unknown[] } = {};
  let vung = false;
  if (opts.coPhien) await page.addInitScript(() => window.localStorage.setItem('pe_access', 'h.eyJ4IjoxfQ.s'));
  await page.route(/\/api\/(enrolled|courses\/python_advanced\/module-tests.*|quizzes\/\d+\/submit)(\?.*)?$/, (r) => {
    const u = new URL(r.request().url()).pathname;
    goi.push(`${r.request().method()} ${u}`);
    if (u.endsWith('/module-tests')) {
      return json(r, { ok: true, units: [mau('py-nen', vung ? { mastered: true, attempts: 1, best_score: opts.diem, best_total: 10 } : {}), mau('py-numpy'), mau('py-thuc-hanh', { question_count: 0, can_take: false })] });
    }
    if (u.endsWith('/module-tests/py-nen/generate')) return json(r, { ok: true, quiz_id: 9, unit: 'py-nen', pass_mark: 8, questions: DE });
    if (/\/api\/quizzes\/9\/submit$/.test(u)) {
      nop.answers = (JSON.parse(r.request().postData() ?? '{}') as { answers?: unknown[] }).answers;
      vung = opts.diem >= 8;
      return json(r, { ok: true, score: opts.diem, total: 10, detail: DE.map((q, i) => ({ question: q.question, given: 0, correct: i < opts.diem ? 0 : 1, is_correct: i < opts.diem, explanation: i < opts.diem ? null : `Vì sao đúng ${i}` })) });
    }
    return r.abort();
  });
  await page.route(/\/api\/courses\/python_advanced\/module-tests\/py-nen\/generate$/, (r) => {
    goi.push(`POST ${new URL(r.request().url()).pathname}`);
    return json(r, { ok: true, quiz_id: 9, unit: 'py-nen', pass_mark: 8, questions: DE });
  });
  return { goi, nop };
}

/** "Lộ trình của bạn" là kiểu xem mặc định; bản đồ toàn khoá nằm ở nút bên cạnh, có địa chỉ riêng. */
const BAN_DO = '/lo-trinh?kieu=ban-do';
const nut = (page: Page, id: string) => page.locator(`[data-nut="${id}"]:visible`);

test.describe('Bản đồ toàn khoá · kiểm tra cuối phần', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('chưa có tài khoản: nói thật, KHÔNG gọi API nào (khỏi sinh tài khoản khách cho bot)', async ({ page }) => {
    const { goi } = await chuanBi(page, { coPhien: false, diem: 9 });
    await page.goto(BAN_DO);
    await nut(page, 'py-nen').click();
    await expect(page.getByText('Cần có tài khoản để làm bài kiểm tra')).toBeVisible();
    await expect(page.getByRole('button', { name: /Làm bài kiểm tra/ })).toHaveCount(0);
    expect(goi.filter((g) => g.includes('module-tests'))).toEqual([]);
  });

  test('đạt 9/10: nộp đủ 10 đáp án theo thứ tự, hiện "đã vững", con dấu trên nút, và gợi ý mở NumPy', async ({ page }) => {
    const { goi, nop: daNop } = await chuanBi(page, { coPhien: true, diem: 9 });
    await page.goto(BAN_DO);
    await expect(page.locator('[data-nut="py-nen"]:visible').first()).toBeVisible();
    const nenHoc = page.getByRole('list', { name: 'Các phần nên học tiếp' });
    await expect(nenHoc).not.toContainText('NumPy');
    await nut(page, 'py-nen').click();
    await expect(page.getByText(/10 câu, chấm ở máy chủ/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Làm bài kiểm tra/ })).toBeEnabled();
    await page.getByRole('button', { name: /Làm bài kiểm tra/ }).click();
    await expect(page.getByText('Câu 10/10')).toBeVisible();
    await expect(page.getByRole('button', { name: /Chọn hết các câu để nộp/ })).toBeDisabled();
    for (let i = 0; i < 10; i++) await page.getByRole('group', { name: `Câu ${i + 1}` }).getByRole('radio').first().check();
    await page.getByRole('button', { name: /Nộp bài/ }).click();
    await expect(page.getByText('Đạt! Phần này đã vững.')).toBeVisible();
    expect(daNop.answers).toEqual(Array(10).fill(0));
    await page.keyboard.press('Escape');
    await expect(nut(page, 'py-nen')).toHaveAttribute('aria-label', /đã vững/);
    await expect(nut(page, 'py-nen').locator('i', { hasText: 'Vững' })).toBeVisible();
    await expect(page.getByText('1 phần đã vững')).toBeVisible();
    await expect(nenHoc).toContainText('NumPy');
    expect(goi.filter((g) => g.endsWith('/generate')).length).toBe(1);
  });

  test('trượt 6/10: nói cần 8, hiện lời giải, KHÔNG con dấu; làm lại lấy đề khác được', async ({ page }) => {
    await chuanBi(page, { coPhien: true, diem: 6 });
    await page.goto(BAN_DO);
    await nut(page, 'py-nen').click();
    await page.getByRole('button', { name: /Làm bài kiểm tra/ }).click();
    for (let i = 0; i < 10; i++) await page.getByRole('group', { name: `Câu ${i + 1}` }).getByRole('radio').first().check();
    await page.getByRole('button', { name: /Nộp bài/ }).click();
    await expect(page.getByText('Chưa đạt: cần 8 câu đúng.')).toBeVisible();
    await expect(page.getByText('Vì sao đúng 7')).toBeVisible();
    await expect(page.getByRole('button', { name: /Làm lại với đề khác/ })).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(nut(page, 'py-nen').locator('i', { hasText: 'Vững' })).toHaveCount(0);
  });

  test('phần chưa có kho câu (Thực hành số liệu thật) nói rõ; khoá khác nói "sắp có"', async ({ page }) => {
    await chuanBi(page, { coPhien: true, diem: 9 });
    await page.goto(BAN_DO);
    await nut(page, 'py-thuc-hanh').click();
    await expect(page.getByText(/Phần này chưa có bài kiểm tra/)).toBeVisible();
    await page.keyboard.press('Escape');
    await nut(page, 'db-sql').click();
    await expect(page.getByText(/sắp có cho khoá Database/)).toBeVisible();
  });
});

test.describe('Bản đồ toàn khoá · cảm ứng', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('điện thoại: làm bài trong ngăn, nút ≥ 44px, không tràn ngang', async ({ page }) => {
    await chuanBi(page, { coPhien: true, diem: 9 });
    await page.goto(BAN_DO);
    await nut(page, 'py-nen').tap();
    await page.getByRole('button', { name: /Làm bài kiểm tra/ }).tap();
    const nho = await page.evaluate(() => {
      const d = document.querySelector('[role=dialog]')!;
      return [...d.querySelectorAll<HTMLElement>('button, a[href], summary, label')].filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => `${(e.textContent ?? '').trim().slice(0, 20)} ${e.offsetWidth}x${e.offsetHeight}`);
    });
    expect(nho).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});
