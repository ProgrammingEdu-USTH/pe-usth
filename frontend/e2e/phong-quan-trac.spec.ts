import { expect, test } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';

test('đài còn khoá: không cookie xem trước thì 404, kể cả lần đầu gõ ?tv-thu=1 vào thẳng', async ({ page, context }) => {
  const chua = await page.request.get('/dai-thien-van/phong.webp');
  expect(chua.status()).toBe(404);
  expect(chua.headers()['cache-control'] ?? '').not.toContain('max-age=86400');
  expect((await page.goto('/dai-thien-van'))!.status()).toBe(404);
  expect((await page.goto('/dai-thien-van/phong'))!.status()).toBe(404);
  expect((await page.goto('/dai-thien-van?tv-thu=1'))!.status(), 'tham số trên URL không được mở cổng ở máy chủ').toBe(404);
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === 'pe-tv-thu')?.value).toBe('1');
  const duoc = await page.request.get('/dai-thien-van/phong.webp');
  expect(duoc.status()).toBe(200);
  expect(duoc.headers()['cache-control']).toContain('max-age=86400');
});

test('xem trước: sổ quan trắc dùng được bằng chữ, đích ≥ 44px, chưa có phiên thì chỉ một lượt đánh thức máy chủ', async ({
  page,
  context,
  baseURL,
}) => {
  const goiApi: string[] = [];
  await page.route(`${API}/**`, (route) => {
    goiApi.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: baseURL! }]);

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [1100, 600],
  ]) {
    await page.setViewportSize({ width, height });
    const r = await page.goto('/dai-thien-van/phong', { waitUntil: 'networkidle' });
    expect(r!.status()).toBe(200);
    const so = page.getByRole('navigation', { name: 'Sổ quan trắc' });
    await expect(so.getByRole('link', { name: /Mở bài PY01/ })).toBeInViewport({ ratio: 1 });
    if (width >= 1100) {
      const o = so.getByRole('list').last().getByRole('link');
      await expect(o).toHaveCount(6);
      await expect(o.first()).toHaveAttribute('href', '/lo-trinh');
      for (let i = 0; i < 6; i++) await expect(o.nth(i)).toBeInViewport({ ratio: 1 });
    }
    const muc = so.getByRole('listitem');
    const soMuc = await muc.count();
    expect(soMuc).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < soMuc; i++) await expect(muc.nth(i).getByRole('link', { name: /\S/ })).toHaveCount(1);
    const dich = page.getByRole('main').getByRole('link').or(page.getByRole('main').getByRole('button'));
    const n = await dich.count();
    expect(n).toBeGreaterThanOrEqual(soMuc + 4);
    for (let i = 0; i < n; i++) {
      const hop = await dich.nth(i).evaluate((el) => {
        const rieng = el.getBoundingClientRect();
        if (rieng.width > 0 && rieng.height > 0) return { width: rieng.width, height: rieng.height };
        const con = [...el.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height);
        return {
          width: Math.max(0, ...con.map((r) => r.right)) - Math.min(...con.map((r) => r.left)),
          height: Math.max(0, ...con.map((r) => r.bottom)) - Math.min(...con.map((r) => r.top)),
        };
      });
      const ten = `${width}px: ${await dich.nth(i).innerText()}`;
      expect(Math.round(hop.height), ten).toBeGreaterThanOrEqual(44);
      expect(Math.round(hop.width), ten).toBeGreaterThanOrEqual(44);
    }
    const tran = await page.getByRole('main').evaluate((m) => m.scrollWidth - m.clientWidth);
    expect(tran, `${width}px: cuộn ngang`).toBeLessThanOrEqual(0);
  }
  expect(goiApi).toEqual(['GET /health']);
});

test('cảnh: 6 hoạt ảnh vô hạn ở máy tính, 2 ở bố cục danh sách; tạm dừng và giảm chuyển động thì không còn cái nào chạy', async ({
  page,
}) => {
  await page.route(`${API}/**`, (route) => route.abort());
  const dangChay = (chiVoHan: boolean) =>
    page.evaluate(
      (voHan) =>
        document
          .getAnimations()
          .filter((a) => a.playState === 'running' && (!voHan || a.effect?.getTiming().iterations === Infinity)).length,
      chiVoHan,
    );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?tv-thu=1', { waitUntil: 'domcontentloaded' });
  await page.goto('/dai-thien-van/phong', { waitUntil: 'networkidle' });
  await expect.poll(() => dangChay(true)).toBe(6);

  await page.getByRole('button', { name: 'Tạm dừng chuyển động' }).click();
  await expect.poll(() => dangChay(false)).toBe(0);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Cho chuyển động' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dangChay(false)).toBe(0);
  await page.getByRole('button', { name: 'Cho chuyển động' }).click();
  await expect.poll(() => dangChay(true)).toBe(6);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => dangChay(true)).toBe(2);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/dai-thien-van/phong', { waitUntil: 'networkidle' });
    await expect.poll(() => dangChay(false), { message: `${width}px, giảm chuyển động` }).toBe(0);
  }
});

test('cảnh: mỗi vật là một liên kết mang tên đích, tên luôn hiện', async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?tv-thu=1', { waitUntil: 'domcontentloaded' });
  await page.goto('/dai-thien-van/phong', { waitUntil: 'networkidle' });
  for (const [ten, dich] of [
    [/^Tủ sách · \d+ quyển$/, '/bookshelf'],
    [/^Bàn thí nghiệm$/, '/ide'],
    [/^Thành tựu$/, '/goc-hoc#achievements'],
    [/^Bắt đầu · PY01$/, '/lesson/python_advanced?lesson=0'],
    [/^Vũ trụ khoá học →/, '/dai-thien-van/vu-tru'],
  ] as const) {
    const vat = page.getByRole('link', { name: ten }).last();
    expect(await vat.evaluate((a) => !a.closest('nav'))).toBe(true);
    await expect(vat).toHaveAttribute('href', dich);
    const nhan = vat.getByText(ten);
    await expect(nhan).toBeVisible();
    await nhan.click({ trial: true, timeout: 5000 });
  }
  const cua = page.getByRole('link', { name: /^Vũ trụ khoá học →/ }).last();
  const trungCua = await cua.evaluate((a) => {
    const r = (a.firstElementChild as HTMLElement).getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 4)?.closest('a') === a;
  });
  expect(trungCua, 'ô cửa bị lớp khác đè').toBe(true);
});

test('vũ trụ: đứng sau cổng, đi hệ → chặng → bài bằng bàn phím, Back và Esc lùi một tầng, khách không gọi API', async ({
  page,
  request,
}) => {
  expect((await request.get('/dai-thien-van/vu-tru/python')).status(), 'chưa có cookie xem trước').toBe(404);
  const goiApi: string[] = [];
  await page.route(`${API}/**`, (route) => {
    goiApi.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?tv-thu=1', { waitUntil: 'networkidle' });
  const tho = await (await page.request.get('/dai-thien-van/vu-tru/python/3')).text();
  expect(tho).toContain('href="/dai-thien-van/vu-tru/python/3/PD14"');
  expect((await page.request.get('/dai-thien-van/vu-tru/python/99')).status()).toBe(404);

  await page.goto('/dai-thien-van/vu-tru', { waitUntil: 'networkidle' });
  goiApi.length = 0;
  await page.evaluate(() => Object.assign(window, { khongTaiLai: true }));
  const muc = page.getByRole('complementary', { name: 'Mục lục' });
  const mo = async (ten: RegExp) => {
    await muc.getByRole('link', { name: ten }).focus();
    await page.keyboard.press('Enter');
  };
  await mo(/^Python/);
  await expect(page).toHaveURL(/\/vu-tru\/python$/);
  await mo(/pandas/);
  await expect(page).toHaveURL(/\/vu-tru\/python\/3$/);
  await mo(/^PD14/);
  await expect(page).toHaveURL(/\/vu-tru\/python\/3\/PD14$/);
  await expect(muc.getByRole('heading', { level: 2 })).toBeFocused();
  await expect(muc.getByRole('link', { name: 'Mở bài PD14' })).toHaveAttribute('href', /^\/lesson\/python_advanced\?lesson=\d+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/vu-tru\/python\/3$/);
  await expect(page.locator('main[data-bay]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/vu-tru\/python$/);
  await expect(muc.getByRole('heading', { level: 2 })).toHaveText('Python');
  expect(await page.evaluate(() => (window as unknown as { khongTaiLai?: boolean }).khongTaiLai)).toBe(true);
  expect(goiApi, 'chưa có phiên mà gọi API là tự tạo tài khoản khách').toEqual([]);

  await page.setViewportSize({ width: 375, height: 812 });
  const tran = await page.getByRole('main').evaluate((m) => m.scrollWidth - m.clientWidth);
  expect(tran, '375px: cuộn ngang').toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 375, height: 480 });
  const khung = page.getByRole('main');
  await khung.evaluate((m) => (m.scrollTop = m.scrollHeight));
  expect(await khung.evaluate((m) => m.scrollTop)).toBeGreaterThan(0);
  await muc.getByRole('link').last().click();
  await expect(page).toHaveURL(/\/vu-tru\/python\/\d+$/);
  await expect(muc.getByRole('heading', { level: 2 })).toBeFocused();
  expect(await khung.evaluate((m) => m.scrollHeight - m.clientHeight), 'tầng mới phải còn cuộn được').toBeGreaterThan(0);
  expect(await khung.evaluate((m) => m.scrollTop), 'tầng mới mở ra giữa chừng').toBe(0);
});
