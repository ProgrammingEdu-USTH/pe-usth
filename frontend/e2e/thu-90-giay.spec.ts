/**
 * "Thử 90 giây" trên trình duyệt thật (24/12/2026): mở trang, chờ Python, NGẮT MẠNG, rồi làm lại mười lần liền như mười người
 * lạ thay nhau ngồi vào. Lần nào cũng phải ra kết quả, và mỗi lần chỉ được tốn một phần nhỏ của 90 giây vì phần còn lại là để đọc.
 */
import { expect, test, type Page } from '@playwright/test';

async function moRoiNgatMang(page: Page) {
  const goi: string[] = [];
  page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/api/')) goi.push(r.url()); });
  await page.goto('/thu-90-giay');
  await expect(page.getByText('Python đã sẵn sàng')).toBeVisible({ timeout: 90_000 });
  await page.context().setOffline(true);
  return goi;
}
const doi = (page: Page) => page.getByText('vừa đổi', { exact: true });

test('ngắt mạng, mười lượt liền: chạy sai thấy ba chỗ đổi, sửa xong thấy cả ba trở lại', async ({ page }) => {
  test.setTimeout(240_000);
  const goi = await moRoiNgatMang(page);
  for (let i = 0; i < 10; i++) {
    const dau = Date.now();
    await page.getByRole('button', { name: 'Chạy mã này' }).click();
    await expect(page.getByText('Một người tới sau giờ mở cửa 15 phút.')).toBeVisible({ timeout: 20_000 });
    await expect(doi(page)).toHaveCount(3);
    await page.getByRole('button', { name: /^Sửa giúp/ }).click();
    await page.getByRole('button', { name: 'Chạy lại' }).click();
    await expect(page.getByText('Đúng rồi.')).toBeVisible({ timeout: 20_000 });
    await expect(doi(page)).toHaveCount(0);
    await expect(page.getByText('đã trở lại', { exact: true })).toHaveCount(3);
    expect(Date.now() - dau, `lượt ${i + 1}`).toBeLessThan(20_000);
    await page.getByRole('button', { name: 'Làm lại cho người tiếp theo' }).click();
  }
  expect(goi).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'pe-da-chao'))).toEqual([]);
});

test('tự sửa bằng tay khi ngắt mạng: gõ thiếu dấu, vòng lặp vô hạn, sai kiểu khác, rồi đúng', async ({ page }) => {
  test.setTimeout(180_000);
  await moRoiNgatMang(page);
  await page.getByRole('button', { name: 'Chạy mã này' }).click();
  const o = page.getByRole('textbox', { name: 'Mã Python' });
  const chay = async (ma: string, thay: RegExp) => {
    await o.fill(ma);
    await page.getByRole('button', { name: 'Chạy lại' }).click();
    await expect(page.getByText(thay).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Chạy lại' })).toBeEnabled();
  };
  await chay('tre = 0\nfor phut in den\n    tre += 1', /chưa tính là làm sai/);
  await expect(doi(page)).toHaveCount(3);
  await chay('tre = 0\nwhile True:\n    tre += 1', /Chưa đúng|chạy mãi|quá lâu/);
  await chay('tre = len(den)', /Chưa đúng/);
  await chay('tre = sum(1 for p in den if p > 15)', /Đúng rồi/);
  await expect(doi(page)).toHaveCount(0);
  // Gõ thiếu dấu sau khi đã làm đúng: mã chưa chạy thì chưa nói gì về việc hiểu bài, ba gợi ý phải đứng yên.
  await chay('tre = sum(1 for p in den if p > 15', /chưa tính là làm sai/);
  await expect(doi(page)).toHaveCount(0);
});

test.describe('điện thoại nhỏ', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  test('chạm nút nào cũng thấy kết quả trong màn, không tràn ngang', async ({ page }) => {
    test.setTimeout(120_000);
    await moRoiNgatMang(page);
    await page.getByRole('button', { name: 'Chạy mã này' }).tap();
    await expect(page.getByText('Mã đếm ra')).toBeInViewport({ ratio: 0.99, timeout: 20_000 });
    const xem = page.getByRole('button', { name: 'Xem 3 chỗ trên web vừa đổi' });
    await expect(xem).toBeInViewport({ ratio: 0.99 });
    await xem.tap();
    await expect(doi(page).first()).toBeInViewport({ ratio: 0.99 });
    await page.getByRole('button', { name: 'Quay lại sửa mã' }).tap();
    const sua = page.getByRole('button', { name: /^Sửa giúp/ });
    await expect(sua).toBeInViewport({ ratio: 0.99 });
    await sua.tap();
    await page.getByRole('button', { name: 'Chạy lại' }).tap();
    await expect(page.getByRole('button', { name: 'Làm lại cho người tiếp theo' })).toBeInViewport({ ratio: 0.99, timeout: 20_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});
