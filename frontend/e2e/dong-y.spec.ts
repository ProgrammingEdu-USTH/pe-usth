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
      return tra({ ok: true, id: 1, email: 'fx@x.vn', name: 'Người thử', access: 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s' });
    });

    await page.setViewportSize({ width, height });
    // T-03: khách không còn được tạo tài khoản và chỉ học thử (không hộp xin đồng ý); hộp này là của người đã đăng nhập.
    await page.addInitScript((a) => localStorage.setItem('pe_access', a), 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s');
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
