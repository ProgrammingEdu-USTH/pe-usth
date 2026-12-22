// Khung màn học của Quán Mây trên trình duyệt thật: chiều cao thanh trên, chỗ của cảnh và nút chính, tiêu điểm của ngăn kéo.
// Cấu trúc và luật nằm ở unit/quan-may-khung.test.mjs. Trang tĩnh, không cần backend. Tên tệp KHÁC tệp unit: Playwright lọc theo chuỗi con
// nên cùng tên là nạp luôn bộ unit.
import { expect, test, type Page } from '@playwright/test';

const cao = (page: Page, sel: string) => page.locator(sel).evaluate((x) => x.getBoundingClientRect().height);

test('điện thoại 390×844: thanh trên một hàng; cảnh, lời thoại và nút Tiếp cùng nằm trong một màn', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/quan-may#ep1');
  await expect(page.locator('.stage svg.scene')).toBeVisible();
  // Bản cũ: thanh trên 200px, cảnh bắt đầu sau y = 500 và bị hàng nút phía dưới che.
  expect(await cao(page, '#bar')).toBeLessThanOrEqual(60);
  const o = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return { canh: r('.stage').top, canhDuoi: r('.stage').bottom, thoai: r('.talk').bottom, nutTren: r('.acts').top, nutDuoi: r('.acts').bottom, tran: document.documentElement.scrollWidth - innerWidth };
  });
  expect(o.canh).toBeLessThan(320);
  expect(o.canhDuoi).toBeLessThanOrEqual(o.nutTren);
  expect(o.thoai).toBeLessThanOrEqual(o.nutTren);
  expect(o.nutDuoi).toBeLessThanOrEqual(844);
  expect(o.tran).toBeLessThanOrEqual(0);
  for (const sel of ['.mo-ngan', '#bar .brand', '.phases li:first-child button']) expect(await cao(page, sel), sel).toBeGreaterThanOrEqual(44);
  // Thanh địa chỉ của điện thoại ăn chừng 180px: phần nhìn thấy còn khoảng 390×664. Bản đầu để hàng nút che 15px cuối lời thoại ở đây.
  await page.setViewportSize({ width: 390, height: 664 });
  const thap = await page.evaluate(() => ({ thoai: document.querySelector('.talk')!.getBoundingClientRect().bottom, nut: document.querySelector('.acts')!.getBoundingClientRect().top }));
  expect(thap.thoai, 'lời thoại khi thanh địa chỉ đang hiện').toBeLessThanOrEqual(thap.nut);
});

// 1536×730 là khung nhìn Chrome đo được trên một máy xách tay Windows phóng 125%: bản đầu của khung này bị cắt nút Tiếp 12px ở đúng khổ đó.
test('máy xách tay màn thấp: nút chính nằm trọn trong màn, lúc kể chuyện, lúc đoán và lúc đúc kết', async ({ page }) => {
  for (const viewport of [{ width: 1536, height: 730 }, { width: 1366, height: 650 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/quan-may');
    await page.goto('/quan-may#ep1');
    const nut = page.locator('.acts');
    const day = () => nut.evaluate((x) => x.getBoundingClientRect().bottom);
    if (await page.locator('.guess-list').count()) await page.getByRole('button', { name: 'Nghe lại chuyện' }).click();
    await expect(page.locator('.stage svg.scene')).toBeVisible();
    expect(await day(), `chuyện ${viewport.height}`).toBeLessThanOrEqual(viewport.height);
    await page.getByRole('button', { name: 'Tới câu đoán' }).click();
    await expect(page.locator('.guess-list')).toBeVisible();
    expect(await day(), `đoán ${viewport.height}`).toBeLessThanOrEqual(viewport.height);

    // Đúc kết của tập 3 có cột phải dài nhất. Bản đầu: nút về sơ đồ quán nằm dưới mép màn 119px, thẻ ghép trống 186px phía dưới.
    for (const xong of [false, true]) {
      await page.evaluate((x) => {
        localStorage.setItem('quanmay.runs.v1', JSON.stringify({ ep3: { phase: 'debrief' } }));
        localStorage.setItem('quanmay.v1', JSON.stringify({ lang: 'vi', done: x ? { ep3: true } : {}, base: { ep3: 3 }, stars: { ep3: 2 }, fx: {} }));
        Storage.prototype.setItem = () => {}; // rời trang thì trang tự lưu lượt đang chơi, đè mất hai dòng trên
      }, xong);
      await page.goto('about:blank');
      await page.goto('/quan-may#ep3');
      await expect(page.locator('.ep-grid.ph-debrief')).toBeVisible(); // không thì đang đo nhầm màn Chuyện
      const o = await page.evaluate(() => {
        const the = document.querySelector('.stage')!;
        return { nut: document.querySelector('.acts .btn')!.getBoundingClientRect().bottom, trong: the.getBoundingClientRect().bottom - the.lastElementChild!.getBoundingClientRect().bottom };
      });
      expect(o.nut, `đúc kết ${viewport.height}, xong: ${xong}`).toBeLessThanOrEqual(viewport.height);
      expect(o.trong, 'thẻ trống phía dưới').toBeLessThanOrEqual(24);
    }
  }
});

test('ngăn kéo "Các tập": bàn phím mở và đóng được, tiêu điểm trả về nút mở; chọn tập thì tới tên tập', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/quan-may');
  const mo = page.getByRole('button', { name: /Các tập/ });
  await mo.focus();
  await page.keyboard.press('Enter');
  const ngan = page.getByRole('dialog', { name: 'Các tập' });
  await expect(ngan).toBeVisible();
  await expect(ngan.getByRole('button', { name: 'Đóng' })).toBeFocused();
  await expect(ngan.locator('.eps a')).toHaveCount(13);
  await page.keyboard.press('Escape');
  await expect(ngan).toBeHidden();
  await expect(mo).toBeFocused();

  await mo.click();
  await ngan.getByRole('link', { name: /Dọn quán trước giờ khai trương/ }).click();
  await expect(ngan).toBeHidden();
  await expect(page).toHaveURL(/#ep1$/);
  await expect(page.locator('#view h1')).toBeFocused();
});
