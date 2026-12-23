// Hộp xin đồng ý kiểu thanh cookie (30/11/2026) trên trình duyệt thật, API giả — 0 request tới production.
// Canh những thứ unit đọc nguồn không thấy: thanh nằm TRỌN trong màn ngay trên thanh nút, KHÔNG che nút chính của bài,
// hai nút bằng nhau và ≥ 44px, từ chối thì gửi `granted:false` và thanh biến mất.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';
type Row = { sort_order: number; title: string; xp_reward: number; content_json: unknown };
const rows: Row[] = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;

for (const [width, height] of [
  [390, 844],
  [1440, 900],
]) {
  test(`xin đồng ý kiểu thanh cookie ${width}px: thấy trọn, không che nút chính, từ chối được`, async ({ page }) => {
    const quyetDinh: unknown[] = [];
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
      if (p === '/api/events/consent') {
        if (req.method() === 'POST') {
          quyetDinh.push(req.postDataJSON());
          return tra({ ok: true, shouldAsk: false, granted: false, version: 1 });
        }
        return tra({ ok: true, shouldAsk: true, granted: false, version: 1 });
      }
      const nd = /\/lessons\/(\d+)\/content$/.exec(p);
      if (nd) {
        const r = rows.find((x) => x.sort_order === Number(nd[1]))!;
        return tra({ ok: true, completed: false, lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
      }
      if (p === '/api/enrolled')
        return tra({ ok: true, enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length, completedLessons: 0 }] });
      return tra({ ok: true, id: 1, email: 'fx@guest.local', name: 'Khách thử', access: 'fx' });
    });

    await page.setViewportSize({ width, height });
    await page.goto('/lesson/python_advanced?lesson=0');
    const hop = page.getByRole('dialog', { name: /ghi lại quá trình học/ });
    await expect(hop).toBeInViewport({ ratio: 1, timeout: 30_000 });
    await expect(hop.getByText(/KHÔNG gửi mã Python/)).toBeVisible();
    // Ba mục "KHÔNG ghi" và hạn lưu phải thấy ngay, không phải cuộn trong hộp (đo 30/11: bản đầu cắt mất mục thứ ba).
    for (const chu of [/KHÔNG có tên, email/, /sau 90 ngày/]) {
      const trong = await hop.getByText(chu).evaluate((el) => {
        let khung: Element | null = el.parentElement;
        while (khung && getComputedStyle(khung).overflowY !== 'auto') khung = khung.parentElement;
        return !khung || el.getBoundingClientRect().bottom <= khung.getBoundingClientRect().bottom + 1;
      });
      expect(trong, `"${chu.source}" bị khuất trong khung cuộn`).toBe(true);
    }

    const khong = hop.getByRole('button', { name: 'Không, cảm ơn' });
    const co = hop.getByRole('button', { name: 'Đồng ý' });
    const [a, b] = await Promise.all([khong, co].map((x) => x.boundingBox()));
    expect(Math.round(a!.width)).toBe(Math.round(b!.width));
    expect(Math.round(a!.height)).toBe(Math.round(b!.height));
    expect(a!.height).toBeGreaterThanOrEqual(44);

    const chinh = page.locator('[data-cta="primary"]');
    await expect(chinh).toBeInViewport({ ratio: 1 });
    const biChe = await chinh.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const tren = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !(tren && (tren === el || el.contains(tren)));
    });
    expect(biChe, 'thanh xin đồng ý che mất nút chính của bài').toBe(false);
    // Kiểu cookie: nằm ở nửa DƯỚI màn, ngay trên nút chính — không phải một hộp chen đầu trang bài.
    const [hb, cb] = await Promise.all([hop.boundingBox(), chinh.boundingBox()]);
    expect(hb!.y, 'hộp không nằm ở nửa dưới màn').toBeGreaterThan(height * 0.4);
    expect(hb!.y + hb!.height).toBeLessThanOrEqual(cb!.y);

    await khong.click();
    await expect(hop).toHaveCount(0);
    expect(quyetDinh).toEqual([{ granted: false }]);
  });
}

// 22/12/2026: chưa trả lời thì hộp từng hiện lại ở MỌI bài. Nay cookie `pe_da_hoi` nhớ là đã hỏi, và chân trang bài có dòng
// mở lại hộp để trả lời hay đổi ý. Cookie không phải sự đồng ý: chưa bấm nút thì không một sự kiện nào rời máy.
for (const [width, height] of [
  [375, 812],
  [1440, 900],
]) {
  test(`xin đồng ý ${width}px: chỉ tự hỏi một lần, đổi ý được ở chân trang bài, Quán Mây dùng chung`, async ({ page, context }) => {
    const may = { traLoi: null as boolean | null, version: '2026-11-19', hong: false, cho: 0, gui: [] as boolean[], suKien: 0 };
    const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
    await context.addInitScript(() => localStorage.setItem('pe_access', 'fx'));
    await page.route(`${API}/**`, async (route: Route) => {
      const req = route.request();
      const p = new URL(req.url()).pathname;
      const tra = (body: unknown, status = 200) =>
        route.fulfill({
          status,
          contentType: 'application/json',
          headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' },
          body: JSON.stringify(body),
        });
      if (req.method() === 'OPTIONS') return tra({});
      if (p === '/api/events') return (may.suKien += 1), tra({ ok: true }, 202);
      if (p === '/api/events/consent') {
        if (req.method() === 'POST') {
          if (may.cho) await new Promise((xong) => setTimeout(xong, may.cho));
          if (may.hong) return tra({ error: { status: 503, message: 'bận' } }, 503);
          may.traLoi = req.postDataJSON().granted;
          may.gui.push(may.traLoi!);
        }
        return tra({ granted: may.traLoi === true, shouldAsk: may.traLoi === null, version: may.version });
      }
      const nd = /\/lessons\/(\d+)\/content$/.exec(p);
      if (nd) {
        const r = rows.find((x) => x.sort_order === Number(nd[1]))!;
        return tra({ ok: true, completed: false, lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
      }
      if (p === '/api/enrolled')
        return tra({ ok: true, enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length, completedLessons: 0 }] });
      return tra({ ok: true, id: 1, email: 'fx@guest.local', name: 'Khách thử', access: 'fx' });
    });
    await page.setViewportSize({ width, height });

    const hop = page.getByRole('dialog', { name: /ghi lại quá trình học/ });
    const dong = page.getByRole('button', { name: /^Ghi lại quá trình học:/ });
    const moBai = (n: number) => page.goto(`/lesson/python_advanced?lesson=${n}`);
    // Lô sự kiện chỉ rời máy sau 10 giây hoặc khi trang bị ẩn: không giục thì "0 sự kiện" đúng cả lúc đang ghi.
    const anTrang = () =>
      page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        delete (document as { visibilityState?: string }).visibilityState;
      });

    await moBai(0);
    await expect(hop).toBeInViewport({ ratio: 1, timeout: 30_000 });
    await expect(dong, 'đang hỏi thì chưa cần dòng nhắc').toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === 'pe_da_hoi')?.value).toBe(may.version);

    // Đã trả lời mà máy chủ không ghi được: hộp ở lại, nói ra, và đóng được.
    may.hong = true;
    await expect(hop.getByRole('button'), 'trang đang hỏi thì chỉ có hai câu trả lời').toHaveCount(2);
    await hop.getByRole('button', { name: 'Không, cảm ơn' }).click();
    await expect(hop.getByRole('status')).toHaveText(/Chưa lưu được/);
    await hop.getByRole('button', { name: 'Đóng lại' }).click();
    await expect(hop).toHaveCount(0);
    await expect(dong).toHaveText(/đang tắt/);
    may.hong = false;

    // Bài sau và tải lại trang: không hỏi nữa, dù chưa trả lời.
    await moBai(1);
    await expect(dong).toHaveText(/đang tắt/, { timeout: 30_000 });
    await expect(hop).toHaveCount(0);
    await page.locator('[data-cta="primary"]').click();
    await anTrang();
    await page.waitForTimeout(300);
    await page.reload();
    await expect(dong).toBeVisible({ timeout: 30_000 });
    await expect(hop).toHaveCount(0);
    expect((await dong.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect([may.gui.length, may.suKien], 'im lặng mà đã ghi').toEqual([0, 0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // Tự mở lại; máy chủ không ghi được thì hộp ở lại và nói ra.
    await dong.click();
    await expect(hop).toBeInViewport({ ratio: 1 });
    await expect(hop).toBeFocused();
    // Tự mở ra xem thì đóng được ngay trong hộp: dòng ở chân trang có thể đã nằm dưới hộp.
    await hop.getByRole('button', { name: 'Đóng lại' }).click();
    await expect(hop).toHaveCount(0);
    await expect(dong).toBeFocused();
    await dong.click();
    may.hong = true;
    await hop.getByRole('button', { name: 'Đồng ý' }).click();
    await expect(hop.getByRole('status')).toHaveText(/Chưa lưu được/);
    await expect(dong).toHaveText(/đang tắt/);
    may.hong = false;
    await hop.getByRole('button', { name: 'Đồng ý' }).click();
    await expect(hop).toHaveCount(0);
    await expect(dong).toHaveText(/đang bật/);
    await expect(dong).toBeFocused();
    await page.locator('[data-cta="primary"]').click();
    await anTrang();
    await expect.poll(() => may.suKien, { message: 'đã đồng ý mà không ghi: phép đo "0 sự kiện" ở trên vô nghĩa' }).toBeGreaterThan(0);

    // Rút lại ở một bài khác.
    await moBai(2);
    await expect(dong).toHaveText(/đang bật/, { timeout: 30_000 });
    await dong.click();
    const truoc = may.suKien;
    may.cho = 1_500; // máy chủ chậm: bấm "Không" xong là dừng, không đợi trả lời
    await hop.getByRole('button', { name: 'Không, cảm ơn' }).click();
    await anTrang();
    await expect(dong).toHaveText(/đang tắt/);
    may.cho = 0;
    expect(may.suKien, 'sự kiện rời máy sau khi đã bấm "Không"').toBe(truoc);
    expect(may.gui).toEqual([true, false]);

    // Bản mô tả đổi phiên bản thì phải hỏi lại; Quán Mây thấy cùng cookie nên không hỏi thêm lần nữa.
    may.traLoi = null;
    may.version = '2027-01-01';
    await moBai(0);
    await expect(hop).toBeVisible({ timeout: 30_000 });
    await page.addInitScript((base) => Object.assign(window, { __PE_API_ORIGIN: base }), API);
    await page.goto('/quan-may', { waitUntil: 'domcontentloaded' });
    await expect(dong).toHaveText(/đang tắt/, { timeout: 15_000 });
    await expect(hop).toHaveCount(0);
    await dong.click();
    await expect(hop).toBeInViewport({ ratio: 1 });
    await hop.getByRole('button', { name: 'Không' }).click();
    await expect(hop).toHaveCount(0);
    await expect(dong).toBeFocused();
    expect(may.gui).toEqual([true, false, false]);

    // Quán Mây tự hỏi mà máy chủ hỏng: hộp cũng nói ra và đóng được, không nằm lì trên trò chơi.
    may.traLoi = null;
    may.hong = true;
    await context.clearCookies();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await hop.getByRole('button', { name: 'Không' }).click();
    await expect(hop.getByRole('status')).toHaveText(/Chưa lưu được/);
    await hop.getByRole('button', { name: 'Đóng lại' }).click();
    await expect(hop).toHaveCount(0);
    await expect(dong).toHaveText(/đang tắt/);
  });
}
