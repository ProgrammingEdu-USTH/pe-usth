// VÒNG KHÉP KÍN: trả lời sai một câu ở trang bài học → lộ trình kể đúng câu đó → bấm vào thì bài mở lại đúng câu đó.
// Đi qua bản dựng thật của cả hai trang; unit (`lo-trinh-vuong.test.mjs`) chỉ chứng minh từng nửa.
// API giả bằng `page.route`, dữ liệu bài lấy từ bản dựng thật: 0 lượt gọi tới production.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts "lo-trinh-vuong\.spec\.ts"
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Page, type Route } from '@playwright/test';

import { buildScreens, correctIndex, type StudioLesson } from '../src/lib/studio-lesson';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = new URL(process.env.E2E_BASE_URL || 'http://localhost:3000').origin;

type Row = { lesson_code: string; sort_order: number; title: string; xp_reward: number; content_json: StudioLesson };
const rows: Row[] = JSON.parse(readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8')).lessons;
const THE = `h.${Buffer.from(JSON.stringify({ sub: 1, email: 'guest_fx@guest.local' })).toString('base64url')}.s`;

async function giaApi(page: Page, daXong: () => number[], phanVung: string[] = []) {
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request(), p = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
    const tra = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    const enrolled = [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length, completedLessonNumbers: daXong() }];
    if (p === '/api/events/consent') return tra({ ok: true, shouldAsk: false, granted: false, version: 0 });
    if (p === '/api/me/overview') return tra({ ok: true, enrolled, mastered_units: { python_advanced: phanVung } });
    if (p === '/api/enrolled') return tra({ ok: true, enrolled });
    if (p === '/api/survey') return tra({ ok: true, survey: null });
    const noiDung = /\/lessons\/(\d+)\/content$/.exec(p);
    if (noiDung) {
      const r = rows[Number(noiDung[1]) - 1];
      return tra({ ok: true, completed: daXong().includes(r.sort_order), lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
    }
    return tra({ ok: true, id: 1, role: 'user', email: 'guest_fx@guest.local', name: 'Khách thử', access: THE, streak: 0 });
  });
  await page.addInitScript((the) => {
    localStorage.setItem('pe_access', the);
    // Khoá Database chưa có câu nào chấm được, nên chỉ thử được ở bài Python: coi như phần Database đã học xong.
    localStorage.setItem('pe-doc-done:database', JSON.stringify(Array.from({ length: 80 }, (_, i) => i + 1)));
    // Chạy ở MỌI lần tải trang, nên chỉ ghi khi chưa có: không thì xoá mất điều người học vừa bấm trước khi tải lại.
    if (!localStorage.getItem('pe-lo-trinh:cua-ban')) localStorage.setItem('pe-lo-trinh:cua-ban', JSON.stringify({ muc: 'quan', xong: ['usecase'] }));
  }, THE);
}

const the = (page: Page) => page.getByRole('region', { name: /./ }).filter({ has: page.locator('#lt-goi-y') });

const KHO = {
  'máy tính': { viewport: { width: 1536, height: 674 } },
  'điện thoại': { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true },
};
for (const [ten, kho] of Object.entries(KHO)) {
  test.describe(ten, () => {
    test.use(kho);

    test('sai một câu trong bài → lộ trình kể đúng câu đó → bấm vào mở lại đúng câu đó', async ({ page }) => {
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      await giaApi(page, () => []);
      await page.goto('/lo-trinh');
      await expect(the(page)).toBeVisible();
      await expect(page.locator('[data-vi]')).toHaveCount(0);
      const vao = the(page).getByRole('link', { name: 'Vào học' });
      await expect(vao).toHaveAttribute('href', /\/lesson\/python_advanced/);
      const href = (await vao.getAttribute('href'))!;
      const bai = rows[Number(new URL(href, ORIGIN).searchParams.get('lesson'))], q = bai.content_json.step_2!.mcq!;
      expect(q.length).toBeGreaterThan(1);

      // Tới thẳng màn câu 2 bằng nháp: ca này đo vòng khép kín, không đo nút "Tiếp tục" của các màn đọc.
      const step = buildScreens(bai.content_json).findIndex((m) => m.key === 's2-mcq-1') + 1, sai = correctIndex(q[1]) === 0 ? 1 : 0;
      const khoa = `pe-studio-lesson-v1:1:python_advanced:${bai.sort_order}`, dung = { 's2-mcq-0': true };
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [khoa, JSON.stringify({ revision: bai.content_json.revision, step, code: '', done: dung, score: { points: 0, combo: 0, bestCombo: 0, attempts: {}, firstTry: dung } })]);
      await page.goto(href);
      const deBai = page.getByText(q[1].question.split('\n')[0].replace(/`/g, '').slice(0, 30)).first();
      await expect(deBai).toBeVisible({ timeout: 30_000 });
      await page.locator('[class*="optionCard"]').nth(sai).click();
      await page.locator('[data-cta="primary"]').click();
      await expect.poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).score.firstTry['s2-mcq-1'], khoa)).toBe(false);

      await page.goto('/lo-trinh');
      const cau = page.locator('[data-vi]');
      await expect(cau).toHaveCount(1);
      await expect(cau).toHaveAttribute('data-vi', `bai-hoc:python_advanced/${bai.lesson_code}/s2-mcq-1`);
      await expect(the(page)).toContainText('Bạn đang học dở bài này và đã vướng 1 câu.');
      await cau.getByRole('link', { name: 'câu trắc nghiệm 2' }).click();
      await expect(page).toHaveURL(new RegExp(`/lesson/python_advanced\\?lesson=${bai.sort_order - 1}$`));
      await expect(deBai).toBeVisible({ timeout: 30_000 });
      expect(loi).toEqual([]);
    });

    test('thua một đề viết mã ở Đấu trường → nút chính quay lại đúng bài của đề đó, “Để sau” thì trở lại bài kế tiếp', async ({ page }) => {
      await giaApi(page, () => [1, 2, 3, 4, 5]);
      await page.goto('/lo-trinh');
      await expect(the(page)).toBeVisible();
      await page.evaluate(() => {
        // Người học tự đưa bước Database lên đầu, nên bài kế tiếp là Database, không cần gì tới bài vừa thua.
        localStorage.removeItem('pe-doc-done:database');
        localStorage.setItem('pe-lo-trinh:cua-ban', JSON.stringify({ muc: 'quan', xong: ['usecase'], thu: ['vitri', 'usecase', 'ma'] }));
        localStorage.setItem('pe-dau-truong-v1', JSON.stringify({ v: 1, muc: { 'viet/PY05-tron-gio': { k: 'chua-duoc', luc: Date.now(), lan: 1 } }, luot: {} }));
      });
      await page.addInitScript(() => localStorage.removeItem('pe-doc-done:database'));
      await page.reload();
      const cau = page.locator('[data-vi="dau-truong:viet/PY05-tron-gio"]');
      await expect(cau.getByRole('link', { name: 'một đề viết mã ở Đấu trường' })).toHaveAttribute('href', '/goc-hoc/may-tinh/arena.html#muc=viet/PY05-tron-gio');
      await expect(page.locator('#lt-goi-y')).toHaveText(rows[4].title.replace(/^\S+ · /, ''));
      await expect(the(page)).toContainText('Nên quay lại bài này'); // đã học xong bài 5 rồi, nói "đang làm dở" là sai
      await expect(the(page)).not.toContainText('làm dở');
      await expect(page.getByRole('button', { name: /, học tiếp$/ })).toHaveAccessibleName(/Viết một chương trình nhỏ/);
      await expect(the(page).getByRole('link', { name: 'Ôn lại' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=4&man=dau');
      await the(page).getByRole('button', { name: 'Để sau' }).click();
      await expect(the(page).getByRole('link', { name: 'Vào học' })).toHaveAttribute('href', /\/lesson\/database\?/);
      await expect(cau).toHaveCount(0);
      await page.reload();
      await expect(the(page)).toBeVisible();
      await expect(cau).toHaveCount(0);
    });

    test('đã đạt bài kiểm tra cuối phần nhưng còn một đề mã chưa đúng → thẻ vẫn nói về đúng đề đó', async ({ page }) => {
      // Bài kiểm tra cuối phần là trắc nghiệm, nên cả phần thành "đã vững" và mọi bài của nó ra khỏi phần còn phải học. Bài đang
      // vướng vì thế không còn là "bài kế tiếp": bản trước của trang im lặng, trong khi Góc học mời quay lại.
      let de = 'viet/PY16-thu';
      await giaApi(page, () => Array.from({ length: 16 }, (_, i) => i + 1), ['py-nen']);
      const vuong = () => page.evaluate((m) => localStorage.setItem('pe-dau-truong-v1', JSON.stringify({ v: 1, muc: { [m]: { k: 'chua-duoc', luc: 1, lan: 1 } }, luot: {} })), de);
      await page.goto('/lo-trinh');
      await vuong();
      await page.reload();
      await expect(page.locator('#lt-goi-y')).toHaveText(rows[15].title.replace(/^\S+ · /, ''));
      await expect(page.locator(`[data-vi="dau-truong:${de}"]`)).toHaveCount(1);
      await expect(the(page).getByRole('link', { name: 'Ôn lại' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=15&man=dau');
      // Bài vướng ở xa hơn thì gợi ý chung không kéo người học quay lại, nên trang chỉ nhắc thêm một dòng.
      de = 'viet/PY05-tron-gio';
      await vuong();
      await page.reload();
      await expect(page.locator(`[data-vi="dau-truong:${de}"]`)).toHaveCount(1);
      await expect(the(page).getByRole('link', { name: 'Ôn lại' })).toHaveCount(0);
    });
  });
}
