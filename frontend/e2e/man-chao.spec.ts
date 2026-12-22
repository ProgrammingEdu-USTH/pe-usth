// Màn chào của trang chủ (quyết định #106 điểm 3): người chưa có phiên chạy dòng code đầu tiên rồi mới vào học.
//
// Các spec khác chạy với cờ `pe-da-chao` đã đặt (playwright.config.ts); ở đây xoá cờ để đóng vai NGƯỜI MỚI. Không cần
// backend: màn này không được gọi API, và một ca dưới đây đo đúng điều đó.
import { expect, test, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const man = (page: Page) => page.getByRole('region', { name: 'Viết dòng code đầu tiên của bạn' });
const coMan = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-chao'));

/** Ghi lại mọi lời gọi tới máy chủ API, trừ lượt đánh thức `/health/ready` có từ trước. */
async function canhApi(page: Page) {
  const goi: string[] = [];
  await page.route(/localhost:5000|onrender\.com|api\.programmingedu/, (r) => {
    if (!r.request().url().endsWith('/health/ready')) goi.push(r.request().url());
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  return goi;
}

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [390, 844],
  [360, 740],
  [320, 640],
]) {
  test(`người mới ${width}×${height}: nút Chạy và hai lối tài khoản nằm trong màn, đích ≥ 44px, không gọi API`, async ({ page }) => {
    const goi = await canhApi(page);
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'load' });
    const m = man(page);
    await expect(m.getByRole('button', { name: 'Chạy' })).toBeInViewport({ ratio: 1 });
    for (const ten of ['Đăng nhập', 'Tạo tài khoản']) {
      await expect(m.getByRole('link', { name: ten })).toBeInViewport({ ratio: 1 });
    }
    await expect(m.getByRole('listitem')).toHaveCount(3);

    const nho = await m.evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>('a, button, input')]
        .filter((x) => x.offsetHeight < 44 || x.offsetWidth < 44)
        .map((x) => `${x.textContent || x.className} ${x.offsetWidth}×${x.offsetHeight}`),
    );
    expect(nho, 'đích bấm dưới 44px').toEqual([]);
    // Màn là khung cuộn riêng nên phải đo chính nó; đo <html> thì luôn bằng 0. `.ma` cũng cuộn riêng: mã không được bị cắt.
    const tran = await m.evaluate((el) => [el, el.querySelector('[translate=no]')!].map((x) => x.scrollWidth - x.clientWidth));
    expect(tran, 'tràn ngang [màn, khối mã]').toEqual([0, 0]);

    // Phông của máy rộng hẹp khác nhau: runner CI thiếu phông của trang và "Tạo tài khoản" bị cắt ở 360 và 320px, còn máy
    // có sẵn phông đó thì không thấy gì. Giãn chữ theo WCAG 1.4.12 để ca này bắt được lỗi ấy trên MỌI máy.
    await page.addStyleTag({ content: '* { letter-spacing: .12em !important; }' });
    for (const ten of ['Đăng nhập', 'Tạo tài khoản']) {
      await expect(m.getByRole('link', { name: ten }), 'chữ giãn rộng').toBeInViewport({ ratio: 1 });
    }

    // Căn phòng phía sau còn đủ nút nhưng mắt không thấy: bàn phím không được đi lạc vào đó.
    await expect.poll(() => page.evaluate(() => document.querySelector('#side')?.closest('[inert]') !== null)).toBe(true);
    expect(goi).toEqual([]);
  });
}

test('người mới chạy Python THẬT trên điện thoại: đèn bật, "Vào bài 1" hiện trong màn, quay lại thì vào thẳng phòng', async ({ page }) => {
  await canhApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'load' });
  const m = man(page);
  await expect(page.locator('.cho-den')).toHaveCount(1);
  // Tối mà còn nhìn ra căn phòng. Đo giá trị TÍNH RA: hoạt ảnh tạm dừng của màn mở đầu từng đè style thành đen kín.
  const toi = await page.locator('#dark').evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(toi).toBeGreaterThan(0.5);
  expect(toi).toBeLessThan(0.85);
  // Dấu ngoặc kép bị bỏ ngay lúc gõ: để lọt là gãy cú pháp ở dòng code đầu đời.
  await m.getByLabel('Tên của bạn').fill('Ánh"');
  await expect(m.getByLabel('Tên của bạn')).toHaveValue('Ánh');
  await m.getByRole('button', { name: 'Chạy' }).click();
  await expect(m.getByRole('status')).toContainText('Xin chào, Ánh', { timeout: 60_000 });
  await expect(m.getByRole('status')).toContainText('Số ký tự: 3');
  expect(await coMan(page)).toBe('sang');
  await expect(page.locator('.cho-den')).toHaveCount(0);

  const tiep = m.getByRole('link', { name: /^Vào bài 1/ });
  await expect(tiep).toBeInViewport({ ratio: 1 });
  await expect(tiep).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
  await tiep.click();
  await expect(page).toHaveURL(/\/lesson\/python_advanced\?lesson=0/);
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#side')).toBeVisible();
  await expect(man(page)).toBeHidden();
});

test('không tải được Python: nói rõ, cho thử lại, bài 1 vẫn vào được', async ({ page }) => {
  await canhApi(page);
  await page.route('**/pyodide/**', (r) => r.abort());
  await page.goto('/', { waitUntil: 'load' });
  const m = man(page);
  await m.getByRole('button', { name: 'Chạy' }).click();
  await expect(m.getByRole('status')).toContainText('Chưa tải được Python', { timeout: 60_000 });
  await expect(m.getByRole('button', { name: 'Thử lại' })).toBeEnabled();
  await expect(m.getByRole('listitem').first().getByRole('link')).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
  expect(await coMan(page), 'chưa chạy được thì đèn chưa bật').toBe('toi');
});

test('"Vào thẳng góc học": phòng dùng được ngay, không ô nào in "—", tải lại không bị chào lần nữa', async ({ page }) => {
  await canhApi(page);
  await page.goto('/', { waitUntil: 'load' });
  await man(page).getByRole('button', { name: 'Vào thẳng góc học' }).click();
  for (const lan of ['vừa vào', 'tải lại']) {
    await expect(page.locator('#side'), lan).toBeVisible({ timeout: 10_000 });
    expect(await page.evaluate(() => document.querySelector('#side')!.closest('[inert]')), lan).toBeNull();
    await expect(page.locator('#accRow').getByRole('link', { name: 'Tạo tài khoản' }), lan).toBeVisible();
    await expect(page.locator('#side .fb'), `${lan}: mất link góp ý`).toBeVisible();
    // Trước 22/12/2026 người mới gặp năm dấu "—" ở màn này.
    expect(await page.locator('#side').innerText(), lan).not.toMatch(/—|chưa có phiên/);
    await page.reload({ waitUntil: 'load' });
    expect(await coMan(page), lan).toBeNull();
  }
});

test('KHÔNG chào: máy đã có phiên, hoặc tới bằng liên kết tới một màn của góc học', async ({ browser }) => {
  for (const [ten, duong, phien] of [
    ['có phiên', '/', true],
    ['liên kết tới một màn', '/#phone', false],
    ['lối vào phòng', '/goc-hoc', false],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await canhApi(page);
    if (phien) await page.addInitScript(() => localStorage.setItem('pe_access', 'a.b.c'));
    await page.goto(duong, { waitUntil: 'load' });
    expect(await coMan(page), ten).toBeNull();
    await expect(man(page), ten).toBeHidden();
    await context.close();
  }
});

test('bìa sách Python: "Vào bài 1" đi thẳng vào bài, "Mở sách" vẫn mở mục lục', async ({ page }) => {
  await canhApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/bookshelf/python', { waitUntil: 'load' });
  const vao = page.getByRole('link', { name: 'Vào bài 1' });
  await expect(vao).toBeInViewport({ ratio: 1 });
  await expect(vao).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
  await page.getByRole('button', { name: 'Mở sách', exact: true }).click();
  // Trong sách mở (#5): nút học vẫn vào thẳng bài, và mục lục hiện ra ngay, không phải bấm thêm lần nào.
  await expect(page.getByRole('heading', { name: 'Mục lục' })).toBeVisible({ timeout: 15_000 });
  // Bìa còn đang lật thì màn bìa vẫn nằm dưới (đã `inert`), nên có hai nút cùng tên trong chốc lát.
  await expect(page.locator('[data-lat]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Vào bài 1' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
});
