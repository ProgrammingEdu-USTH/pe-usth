// NÚT ĐỔI GIAO DIỆN — người học tự chọn "Đài thiên văn" hay "Lofi chill" trong cài đặt (yêu cầu chủ dự án 01/12/2026).
// Lựa chọn đổi cả trang chủ: lofi là Góc học, Đài thiên văn là phòng quan trắc. Chạy đúng dù trang chủ lúc chưa chọn
// là phòng nào (`GIAO_DIEN_KHI_CHUA_CHON`). Không cần backend.
import { test, expect } from '@playwright/test';

import { DAI_LA_TRANG_CHU } from '../src/lib/dai-thien-van/cau-hinh';

test('đổi qua lại hai giao diện bằng nút trong cài đặt: trang chủ, cookie và <html> đi theo', async ({ page, context }) => {
  await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
  await page.setViewportSize({ width: 1440, height: 900 });
  const so = page.getByRole('navigation', { name: 'Sổ quan trắc' });
  const html = page.locator('html');
  const cookie = async () => (await context.cookies()).find((c) => c.name === 'pe-giao-dien')?.value ?? null;

  const doiVeLofi = async () => {
    await page.getByRole('button', { name: 'Cài đặt' }).click();
    const bang = page.getByRole('dialog', { name: 'Giao diện' });
    await expect(bang).toBeInViewport({ ratio: 1 });
    expect(await bang.evaluate((el) => getComputedStyle(el).backgroundColor), 'bảng cài đặt phải có nền').not.toBe('rgba(0, 0, 0, 0)');
    await bang.getByText('Lofi chill').click();
    await expect(page.locator('#demoBtn')).toBeVisible();
    await expect(so).toHaveCount(0);
    await expect(html).not.toHaveAttribute('data-theme', /.*/);
    expect(await cookie()).toBe(DAI_LA_TRANG_CHU ? 'lofi' : null);
  };

  // lúc chưa chọn: đúng phòng mặc định, không một cookie nào
  await page.goto('/');
  await expect(DAI_LA_TRANG_CHU ? so : page.locator('#demoBtn')).toBeVisible();
  expect(await cookie()).toBeNull();
  if (DAI_LA_TRANG_CHU) await doiVeLofi();

  // bật trong bảng "Tùy chỉnh" của Góc học → sang đài ngay, URL vẫn là /
  await page.locator('#demoBtn').click();
  await page.locator('#tTv').click();
  await expect(so).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(html).toHaveAttribute('data-theme', 'thien-van');
  expect(await cookie()).toBe(DAI_LA_TRANG_CHU ? null : 'thien-van');

  // lần ghé sau vẫn là đài; máy chủ trả đài ngay trong HTML
  expect(await (await page.request.get('/')).text()).toContain('Sổ quan trắc');

  // "Ôn tập" đi tới phòng lofi (đài chưa có màn riêng), không quay vòng
  await so.getByRole('link', { name: /Ôn tập/ }).click();
  await expect(page).toHaveURL(/\/goc-hoc#practice$/);

  // đổi về lofi từ đài, và lần ghé sau máy chủ trả Góc học
  await page.goto('/');
  await doiVeLofi();
  expect(await (await page.request.get('/')).text()).not.toContain('Sổ quan trắc');
});
