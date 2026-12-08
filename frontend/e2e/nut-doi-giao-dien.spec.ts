// NÚT ĐỔI GIAO DIỆN — lựa chọn trong cài đặt quyết trang chủ: lofi là Góc học, "Đài thiên văn" là phòng quan trắc.
// Đợt 2 còn khoá nên chuyện đó chỉ xảy ra với máy mang cookie xem trước; máy khác giữ đúng hành vi cũ. Không cần backend:
// mọi request tới API bị chặn.
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';

const so = (page: Page) => page.getByRole('navigation', { name: 'Sổ quan trắc' });
const trangChuMayChu = async (page: Page) => (await page.request.get('/')).text();
const bam = async (page: Page) => {
  await page.locator('#demoBtn').click();
  await page.locator('#tTv').click();
};

test.beforeEach(async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.abort());
  await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
  await page.setViewportSize({ width: 1440, height: 900 });
});

test('xem trước: chọn Đài thiên văn thì / là đài, đổi về lofi thì / là Góc học', async ({ page, context }) => {
  const cookie = async () => (await context.cookies()).find((c) => c.name === 'pe-giao-dien')?.value ?? null;
  await page.goto('/?tv-thu=1');
  await expect(page.locator('#demoBtn')).toBeVisible();
  expect(await cookie()).toBeNull();

  // bật trong bảng "Tùy chỉnh" của Góc học → sang đài ngay, URL là /
  await bam(page);
  await expect(so(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'thien-van');
  expect(await cookie()).toBe('thien-van');
  expect(await trangChuMayChu(page), 'lần ghé sau máy chủ phải trả đài ngay trong HTML').toContain('Sổ quan trắc');

  // "Ôn tập" đi tới phòng lofi (đài chưa có màn riêng), không quay vòng
  await so(page).getByRole('link', { name: /Ôn tập/ }).click();
  await expect(page).toHaveURL(/\/goc-hoc#practice$/);

  // neo cũ trỏ vào "/" (nay là đài) vẫn tới được phòng lofi, cả khi đang đứng ở đài
  await page.goto('/');
  await page.evaluate(() => {
    location.hash = '#achievements';
  });
  await expect(page).toHaveURL(/\/goc-hoc#achievements$/);

  // đổi về lofi từ đài, và lần ghé sau máy chủ trả Góc học
  await page.goto('/');
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  const bang = page.getByRole('dialog', { name: 'Giao diện' });
  await expect(bang).toBeInViewport({ ratio: 1 });
  expect(await bang.evaluate((el) => getComputedStyle(el).backgroundColor), 'bảng cài đặt phải có nền').not.toBe('rgba(0, 0, 0, 0)');
  await bang.getByText('Lofi chill').click();
  await expect(page.locator('#demoBtn')).toBeVisible();
  await expect(so(page)).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  expect(await cookie()).toBeNull();
  expect(await trangChuMayChu(page)).not.toContain('Sổ quan trắc');
});

test('chưa xem trước: chọn Đài thiên văn thì / vẫn là Góc học và trang không tải lại', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#demoBtn')).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { chuaTaiLai: boolean }).chuaTaiLai = true;
  });
  await bam(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'thien-van');
  // Chờ đủ lâu để một cú chuyển trang (nếu có) kịp xảy ra.
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { chuaTaiLai?: boolean }).chuaTaiLai)).toBe(true);
  await expect(so(page)).toHaveCount(0);
  expect(await trangChuMayChu(page)).not.toContain('Sổ quan trắc');
});
