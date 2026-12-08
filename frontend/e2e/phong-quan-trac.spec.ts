// Phòng quan trắc trên trình duyệt thật: cổng đợt 2 ở máy chủ (404 khi chưa có cookie xem trước) và trang dùng được bằng
// chữ. Mọi request tới API bị chặn và đếm — 0 request tới backend thật.
import { expect, test } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';

test('đài còn khoá: không cookie xem trước thì 404, kể cả lần đầu gõ ?tv-thu=1 vào thẳng', async ({ page, context }) => {
  expect((await page.goto('/dai-thien-van'))!.status()).toBe(404);
  expect((await page.goto('/dai-thien-van?tv-thu=1'))!.status(), 'tham số trên URL không được mở cổng ở máy chủ').toBe(404);
  // Trang 404 vẫn chạy script trước-paint, nên cookie đã được ghi cho lần tải sau.
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === 'pe-tv-thu')?.value).toBe('1');
});

test('xem trước: sổ quan trắc dùng được bằng chữ, đích ≥ 44px, chưa có phiên thì 0 lời gọi API', async ({ page }) => {
  const goiApi: string[] = [];
  await page.route(`${API}/**`, (route) => {
    goiApi.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  // Góc học có một lượt đánh thức máy chủ (`/health`): đợi nó xong rồi mới bắt đầu đếm cho phòng quan trắc.
  await page.goto('/?tv-thu=1', { waitUntil: 'networkidle' });
  goiApi.length = 0;

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const r = await page.goto('/dai-thien-van', { waitUntil: 'networkidle' });
    expect(r!.status()).toBe(200);
    const so = page.getByRole('navigation', { name: 'Sổ quan trắc' });
    await expect(so.getByRole('link', { name: /Mở bài PY01/ })).toBeInViewport({ ratio: 1 });
    // Mọi mục của sổ là một liên kết có tên.
    const muc = so.getByRole('listitem');
    const soMuc = await muc.count();
    expect(soMuc).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < soMuc; i++) await expect(muc.nth(i).getByRole('link', { name: /\S/ })).toHaveCount(1);
    // Đích bấm của đầu trang, sổ và lời chỉ dẫn.
    const dich = page.getByRole('main').getByRole('link').or(page.getByRole('main').getByRole('button'));
    const n = await dich.count();
    expect(n).toBeGreaterThanOrEqual(soMuc + 4);
    for (let i = 0; i < n; i++) {
      const hop = (await dich.nth(i).boundingBox())!;
      const ten = `${width}px: ${await dich.nth(i).innerText()}`;
      expect(Math.round(hop.height), ten).toBeGreaterThanOrEqual(44);
      expect(Math.round(hop.width), ten).toBeGreaterThanOrEqual(44);
    }
    const tran = await page.getByRole('main').evaluate((m) => m.scrollWidth - m.clientWidth);
    expect(tran, `${width}px: cuộn ngang`).toBeLessThanOrEqual(0);
  }
  expect(goiApi).toEqual([]);
});
