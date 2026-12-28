import { expect, test, type Page } from '@playwright/test';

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
    await expect(page.getByRole('region', { name: 'Thử một dòng mã của chặng 2' })).toBeVisible();
    expect(await tranNgang(page), 'trang mở chặng').toBeLessThanOrEqual(0);
    const sangDanhSach = page.getByRole('button', { name: /^Xem \d+ bài$/ });
    if (await sangDanhSach.isVisible()) await sangDanhSach.click();
    await expect(page.locator('a[data-state]').first()).toBeVisible();
    expect(await tranNgang(page), 'danh sách bài').toBeLessThanOrEqual(0);
  });
}

for (const [w, h, cham] of [[390, 664, true], [1536, 674, false], [1366, 650, false], [1024, 600, false]] as const) {
  test(`mở một chặng ${w}×${h}: thấy câu hỏi và nút Chạy, bấm thì bảng đổi thành kết quả ngay trong màn`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: cham, hasTouch: cham, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(String(e)));
    for (const chang of [3, 4, 11]) {
      await page.goto(`/bookshelf/python?step=lessons&stage=${chang}`, { waitUntil: 'load' });
      const the = page.getByRole('region', { name: `Thử một dòng mã của chặng ${chang}` });
      const chay = the.getByRole('button', { name: 'Chạy' });
      await expect(chay).toBeVisible();
      if (cham) await chay.scrollIntoViewIfNeeded();
      else await expect(page.getByRole('link', { name: /^Học bài \d+$/ })).toBeInViewport({ ratio: 1 });
      await expect(chay).toBeInViewport({ ratio: 1 });
      await expect(the.getByText('Đoán trước, rồi bấm Chạy.')).toBeInViewport({ ratio: 1 });
      const truoc = await the.getByRole('row').allInnerTexts();
      await chay.click();
      await expect(the.getByText(/Bài \d+ dạy cách này\./)).toBeInViewport({ ratio: 1 });
      expect(await the.getByRole('row').allInnerTexts()).not.toEqual(truoc);
      expect(await tranNgang(page)).toBeLessThanOrEqual(0);
      expect(await the.getByRole('cell').evaluateAll((os) => os.filter((o) => o.scrollWidth > o.clientWidth).map((o) => o.textContent)), 'ô bị cắt chữ').toEqual([]);
      await the.getByRole('button', { name: 'Làm lại' }).click();
      expect(await the.getByRole('row').allInnerTexts()).toEqual(truoc);
    }
    expect(loi).toEqual([]);
    await context.close();
  });
}

test('bấm Chạy: từng bước nói việc đang làm và sáng đúng khúc mã, xong thì cảnh đổi; bấm giữa chừng là xem luôn', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 674 });
  await page.goto('/bookshelf/python?step=lessons&stage=3', { waitUntil: 'load' });
  const the = page.getByRole('region', { name: 'Thử một dòng mã của chặng 3' });
  const canh = page.locator('[data-tranh]');
  const mo = () => canh.locator('img').last().evaluate((o) => getComputedStyle(o).opacity);
  await expect(canh.locator('img')).toHaveCount(2);
  expect(await canh.locator('img').evaluateAll((os) => Promise.all(os.map(async (o) => { const a = o as HTMLImageElement; await a.decode(); return a.naturalWidth > 0; })))).toEqual([true, true]);
  expect(await mo()).toBe('0');
  await the.getByRole('button', { name: 'Chạy', exact: true }).click();
  await expect(the.locator('code [data-lit]')).toHaveText('groupby("mon")');
  await expect(the.getByText('Tìm các dòng có cùng tên món.')).toBeVisible();
  await expect(the.locator('code [data-lit]')).toHaveText('["coc"].sum()');
  await expect(the.getByText('Trà đào, 5 cốc.')).toBeVisible();
  await expect.poll(mo).toBe('1');
  await the.getByRole('button', { name: 'Làm lại' }).click();
  await the.getByRole('button', { name: 'Chạy', exact: true }).click();
  await the.getByRole('button', { name: 'Xem luôn' }).click();
  await expect(the.getByRole('button', { name: 'Làm lại' })).toBeVisible({ timeout: 500 });

  await page.getByRole('button', { name: 'Xem 32 bài' }).click();
  await expect(page.getByRole('link', { name: /Series: một cột dữ liệu có nhãn/ })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('ArrowLeft');
  await expect(the.getByRole('button', { name: 'Làm lại' })).toBeVisible();
});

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

for (const [ten, cam, w, h, san] of [['laptop thấp', false, 1366, 650, 24], ['máy tính bảng nằm ngang', true, 1024, 768, 44]] as const) {
  test(`nhãn chặng ở mép sách, ${ten}: đủ 14 nhãn trong màn, mỗi nhãn cao ≥ ${san}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: cam, hasTouch: cam });
    const page = await context.newPage();
    await page.goto('/bookshelf/sql?step=syllabus', { waitUntil: 'load' });
    const nhan = page.getByRole('navigation', { name: 'Các chặng' }).getByRole('button');
    await expect(nhan).toHaveCount(14);
    await page.waitForTimeout(600);
    for (const b of await nhan.all()) {
      const r = (await b.boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(san);
      expect(r.x + r.width).toBeLessThanOrEqual(w);
      expect(r.y + r.height).toBeLessThanOrEqual(h);
    }
    await context.close();
  });
}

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
  await page.mouse.move(2, 760);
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
