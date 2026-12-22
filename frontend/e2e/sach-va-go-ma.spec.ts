/**
 * Quyển sách vẽ lại và ô gõ mã trên điện thoại (22/12/2026), đo trên trình duyệt thật.
 *
 * Bốn thứ chỉ trình duyệt mới trả lời được: chỗ đang đọc có còn sau khi vào bài rồi Quay lại không, sách có tràn khỏi màn
 * không, bàn phím ảo gõ ra gì trong ô mã, và điện thoại có còn tải Monaco không. Không cần backend.
 */
import { expect, test, type Page } from '@playwright/test';

/** Con trỏ chính là ngón tay: `(pointer: coarse)` chỉ đúng khi bật cả hai cờ này. */
const DIEN_THOAI = { viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true };

const tranNgang = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('điện thoại (cảm ứng)', () => {
  test.use(DIEN_THOAI);

  test('sách: chạm bìa là mở mục lục; vào một bài rồi Quay lại thì trở về đúng chặng, lùi nữa thì về bìa', async ({ page }) => {
    await page.goto('/bookshelf/python', { waitUntil: 'load' });
    await page.getByRole('button', { name: 'Mở sách Python' }).tap();
    await expect(page.getByRole('heading', { name: 'Mục lục' })).toBeVisible({ timeout: 15_000 });

    const chang3 = page.getByRole('button', { name: /^Chặng 3/ });
    await chang3.tap();
    await expect(chang3).toHaveAttribute('aria-expanded', 'true');
    await expect(page).toHaveURL(/step=lessons&stage=3$/);
    const bai = page.locator('a[data-state]').nth(2);
    const ten = (await bai.textContent()) ?? '';
    await bai.tap();
    await expect(page).toHaveURL(/\/lesson\/python_advanced\?lesson=\d+/);

    await page.goBack();
    await expect(page.getByRole('button', { name: /^Chặng 3/ })).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 });
    await expect(page.locator('a[data-state]').nth(2)).toHaveText(ten);
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Mở sách Python' })).toBeVisible();
  });

  test('/ide: gõ được ngay không cần Monaco, tự thụt dòng, phím ký hiệu không làm mất bàn phím, chạy ra kết quả', async ({ page }) => {
    test.setTimeout(180_000);
    const monaco: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/monaco/')) monaco.push(r.url());
    });
    await page.goto('/ide', { waitUntil: 'load' });
    const o = page.getByRole('textbox', { name: 'Mã Python' });
    await expect(o).toBeEditable();
    await o.fill('');
    await o.tap();
    await page.keyboard.type('for i in range(3):');
    await page.keyboard.press('Enter');
    await page.keyboard.type('print');
    for (const phim of ['Mở ngoặc tròn', 'Đóng ngoặc tròn']) await page.getByRole('button', { name: phim }).tap();
    await expect(o, 'mất tiêu điểm là bàn phím ảo sập xuống').toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('i * 2');
    await expect(o).toHaveValue('for i in range(3):\n    print(i * 2)');

    await page.getByRole('button', { name: /^▶ Chạy/ }).tap();
    await expect(o, 'bàn phím ảo còn mở thì nó che đúng ô kết quả').not.toBeFocused();
    await expect(page.getByRole('region', { name: 'Kết quả' })).toContainText(/0\s*2\s*4/, { timeout: 120_000 });
    expect(monaco).toEqual([]);
  });
});

// 320 và 390 dọc, 844×390 nằm ngang, 1024×600 là màn thấp nhất còn mở hai trang, 1440×900 máy tính.
for (const [w, h] of [[320, 640], [390, 844], [844, 390], [1024, 600], [1440, 900]] as const) {
  test(`sách ${w}×${h}: bìa có nút trong màn đầu; bìa, mục lục và danh sách bài không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/bookshelf/python', { waitUntil: 'load' });
    await expect(page.getByRole('link', { name: 'Vào bài 1' })).toBeInViewport({ ratio: 1 });
    expect(await tranNgang(page), 'bìa').toBeLessThanOrEqual(0);
    await page.goto('/bookshelf/python?step=syllabus', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Mục lục' })).toBeVisible();
    expect(await tranNgang(page), 'mục lục').toBeLessThanOrEqual(0);
    await page.goto('/bookshelf/python?step=lessons&stage=2', { waitUntil: 'load' });
    await expect(page.locator('a[data-state]').first()).toBeVisible();
    expect(await tranNgang(page), 'danh sách bài').toBeLessThanOrEqual(0);
  });
}

test('sách trên máy tính: lật trang bằng phím mũi tên và nhãn chặng, địa chỉ đi theo, Quay lại thì về bìa', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto('/bookshelf/python', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Mở sách', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mục lục' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/step=lessons&stage=1$/);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/step=syllabus$/);

  const nhan = page.getByRole('navigation', { name: 'Các chặng' }).getByRole('button');
  await nhan.filter({ hasText: '5' }).first().click();
  await expect(page).toHaveURL(/step=lessons&stage=5$/);
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Mở sách Python' })).toBeVisible();
});

// Database có nhiều chặng nhất (13, cộng nhãn mục lục là 14): dải nhãn dễ tràn khỏi màn thấp nhất.
for (const [ten, cam, w, h, san] of [['laptop thấp', false, 1366, 650, 24], ['máy tính bảng nằm ngang', true, 1024, 768, 44]] as const) {
  test(`nhãn chặng ở mép sách, ${ten}: đủ 14 nhãn trong màn, mỗi nhãn cao ≥ ${san}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: cam, hasTouch: cam });
    const page = await context.newPage();
    await page.goto('/bookshelf/sql?step=syllabus', { waitUntil: 'load' });
    const nhan = page.getByRole('navigation', { name: 'Các chặng' }).getByRole('button');
    await expect(nhan).toHaveCount(14);
    await page.waitForTimeout(600); // sách phóng to từ 96,5% khi mở: đo giữa chừng thì nhãn nào cũng hụt
    for (const b of await nhan.all()) {
      const r = (await b.boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(san);
      expect(r.x + r.width).toBeLessThanOrEqual(w);
      expect(r.y + r.height).toBeLessThanOrEqual(h);
    }
    await context.close();
  });
}

// Cuốn sách bay ở layout, còn kệ và màn bìa là hai trang: chỗ nối hỏng thì cuốn sách mất hẳn, hoặc kệ kẹt ở nửa chừng.
test('bấm vào khoá: sách bay sang màn bìa rồi cất về đúng khe, không để lại lớp nào đang dở', async ({ page }) => {
  const loi: string[] = [];
  page.on('pageerror', (e) => loi.push(String(e)));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/bookshelf', { waitUntil: 'load' });
  const cuon = page.locator('[data-course="sql"] [data-bia]').first();
  const truoc = await cuon.boundingBox();
  const bay = page.locator('div[data-bay]');

  await page.locator('a[href="/bookshelf/sql"]').click();
  await expect(bay.first()).toBeAttached();
  await expect(page).toHaveURL(/\/bookshelf\/sql$/);
  await expect(bay).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mở sách Database', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Vào bài 1' })).toBeVisible();

  await page.getByRole('link', { name: /Tủ sách$/ }).or(page.getByRole('button', { name: /Tủ sách$/ })).first().click();
  await expect(page).toHaveURL(/\/bookshelf$/);
  await page.mouse.move(2, 760); // rời con trỏ khỏi kệ, kẻo cuốn sách nhấc lên vì rê chuột
  await expect(bay).toHaveCount(0);
  await expect(cuon).toBeVisible();
  await expect.poll(async () => JSON.stringify(await cuon.boundingBox())).toBe(JSON.stringify(truoc));
  const lop = await page.locator('[data-lop]').evaluateAll((ds) =>
    ds.filter((d) => d.closest('main')).map((d) => [getComputedStyle(d).opacity, getComputedStyle(d).transform].join(' ')),
  );
  expect(lop.length).toBeGreaterThanOrEqual(3);
  expect([...new Set(lop)]).toEqual(['1 none']);
  expect(loi).toEqual([]);
});

test('giảm chuyển động: bấm vào khoá và mở sách là vào ngay, không hoạt ảnh nào chạy', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/bookshelf', { waitUntil: 'load' });
  await page.evaluate(() => {
    const w = window as unknown as { daBay: boolean };
    w.daBay = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-bay]')) w.daBay = true;
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.locator('a[href="/bookshelf/python"]').click();
  await expect(page.getByRole('button', { name: 'Mở sách Python' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { daBay: boolean }).daBay)).toBe(false);
  await page.getByRole('button', { name: 'Mở sách', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mục lục' })).toBeVisible({ timeout: 1_000 });
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/stage=1$/);
  const chay = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a as CSSAnimation).animationName ?? 'transition'));
  expect(chay).toEqual([]);
});
