// NÚT ĐỔI GIAO DIỆN — người học tự chọn "Đài thiên văn" hay "Lofi chill" trong cài đặt (yêu cầu chủ dự án 01/12/2026).
// Lựa chọn đổi cả trang chủ: lofi là Góc học, Đài thiên văn là phòng quan trắc. Không cần backend.
import { test, expect } from '@playwright/test';

import { DAI_LA_TRANG_CHU } from '../src/lib/dai-thien-van/cau-hinh';

test('bật Đài thiên văn trong "Tùy chỉnh" → trang chủ là phòng quan trắc; "Cài đặt" ở đài đưa về lofi', async ({ page, context }) => {
  test.skip(DAI_LA_TRANG_CHU, 'cờ bật: `/` luôn là đài');
  await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
  await page.setViewportSize({ width: 1440, height: 900 });
  const so = page.getByRole('navigation', { name: 'Sổ quan trắc' });
  const cookie = async () => (await context.cookies()).find((c) => c.name === 'pe-giao-dien')?.value ?? null;

  // mặc định: lofi, không cookie
  await page.goto('/');
  await expect(page.locator('#demoBtn')).toBeVisible();
  await expect(so).toHaveCount(0);
  expect(await cookie()).toBeNull();

  // bật trong bảng cài đặt → sang đài ngay, URL vẫn là /
  await page.locator('#demoBtn').click();
  await page.locator('#tTv').click();
  await expect(so).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect(await cookie()).toBe('thien-van');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'thien-van');

  // lần ghé sau vẫn là đài; máy chủ trả đài ngay trong HTML
  expect(await (await page.request.get('/')).text()).toContain('Sổ quan trắc');

  // "Ôn tập" đi tới phòng lofi (đài chưa có màn riêng), không quay vòng
  await so.getByRole('link', { name: /Ôn tập/ }).click();
  await expect(page).toHaveURL(/\/goc-hoc#practice$/);

  // đổi về lofi từ đài
  await page.goto('/');
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  const bang = page.getByRole('dialog', { name: 'Giao diện' });
  await expect(bang).toBeInViewport({ ratio: 1 });
  expect(await bang.evaluate((el) => getComputedStyle(el).backgroundColor), 'bảng cài đặt phải có nền').not.toBe('rgba(0, 0, 0, 0)');
  await bang.getByText('Lofi chill').click();
  await expect(page.locator('#demoBtn')).toBeVisible();
  await expect(so).toHaveCount(0);
  expect(await cookie()).toBeNull();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
});
