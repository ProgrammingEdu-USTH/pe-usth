// Boong quan sát (`/dai-thien-van`) trên trình duyệt thật: dùng được bằng chữ ở mọi khổ, ghé một khoá rồi lùi lại đúng chỗ,
// và cảnh sống bay được. Mọi request tới API bị chặn và đếm — 0 request tới backend thật.
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const so = (page: Page) => page.getByRole('navigation', { name: 'Sổ quan trắc' });

let goiApi: string[] = [];
test.beforeEach(async ({ page, context, baseURL }) => {
  goiApi = [];
  await page.route(`${API}/**`, (route) => {
    goiApi.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: baseURL! }]);
});

test('khổ nào cũng thấy ngay "Mở bài", đích ≥ 44px, không cuộn ngang; chưa có phiên thì chỉ đánh thức máy chủ', async ({ page }) => {
  for (const [width, height] of [
    [1440, 900],
    [1100, 600],
    [820, 1180],
    [844, 390],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height });
    const r = await page.goto('/dai-thien-van', { waitUntil: 'networkidle' });
    expect(r!.status()).toBe(200);
    await expect(so(page).getByRole('link', { name: /Mở bài PY01/ }), `${width}×${height}`).toBeInViewport({ ratio: 1 });
    // Tranh bị giấu khỏi cây trợ năng, nên đây là mọi đích bàn phím và trình đọc màn hình gặp.
    const nho = await page.getByRole('main').evaluate((m) =>
      [...m.querySelectorAll('a, button')]
        .filter((e) => !e.closest('[aria-hidden]') && (e as HTMLElement).offsetParent)
        .map((e) => ({ ten: e.textContent!.trim(), r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
        .map(({ ten, r }) => `${ten} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
    expect(nho, `${width}×${height}`).toEqual([]);
    expect(await page.getByRole('main').evaluate((m) => m.scrollWidth - m.clientWidth), `${width}px: cuộn ngang`).toBeLessThanOrEqual(0);
  }
  expect(goiApi).toEqual(['GET /health']);
  // Không có card đồ hoạ (CI) thì dừng ở ảnh toàn cảnh, không dựng canvas nào.
  await expect(page.locator('main canvas')).toHaveCount(0);
});

test('điện thoại: ghé một khoá, chạm một chặng trong ảnh thì sổ mở đúng chặng với bài thật; Back về boong', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dai-thien-van', { waitUntil: 'networkidle' });
  await so(page).getByRole('link', { name: /^Database\s*13 chặng/ }).click();
  await expect(page).toHaveURL(/\?khoa=sql$/);
  await expect(page.getByRole('heading', { name: 'Database', exact: true })).toBeFocused();
  await page.locator('main [aria-hidden] span', { hasText: /^4$/ }).click();
  const chang = so(page).getByRole('button', { expanded: true });
  await expect(chang).toHaveText(/^4 SQL/);
  await expect(chang).toBeInViewport();
  await expect(so(page).getByRole('link', { name: /^S01 / })).toHaveAttribute('href', /^\/lesson\/database\?lesson=\d+$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Sổ quan trắc' })).toBeVisible();
  // Gửi link: mở thẳng một khoá.
  await page.goto('/dai-thien-van?khoa=machine-learning');
  await expect(page.getByRole('heading', { name: 'Machine Learning', exact: true })).toBeVisible();
});

test('cảnh sống: kéo để nhìn quanh, bấm một khoá thì bay tới, Esc về boong; tạm dừng thì đứng yên', async ({ page }) => {
  test.setTimeout(120_000);
  // Máy CI vẽ bằng CPU nên bình thường bị chặn (D7): giả làm máy có card, và bật "Tạm dừng" để chỉ vẽ khi có thay đổi.
  await page.addInitScript(() => {
    localStorage.setItem('pe-quan-trac-tinh', '1');
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    const goc = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (x: number) {
      return x === 37446 ? 'Card giả' : goc.call(this, x);
    };
    const lay = HTMLCanvasElement.prototype.getContext as (k: string, o?: object) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, o?: object) {
      return lay.call(this, k, { ...o, failIfMajorPerformanceCaveat: false });
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.setViewportSize({ width: 1100, height: 600 });
  await page.goto('/dai-thien-van');
  const nhan = page.locator('[data-vat="k:0"]');
  await expect(page.locator('main canvas')).toHaveCount(1, { timeout: 60_000 });
  // Trong lúc cảnh sống được dựng, nhãn vẫn là nhãn của ảnh toàn cảnh, ở chỗ khác: chờ tới khi nó thay hẳn ảnh.
  await expect(page.getByText('Kéo để nhìn quanh')).toBeVisible({ timeout: 60_000 });
  await expect(nhan).toBeVisible();
  const truoc = (await nhan.boundingBox())!;
  await page.mouse.move(420, 330);
  await page.mouse.down();
  await page.mouse.move(520, 330, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await nhan.boundingBox())!.x - truoc.x, { timeout: 15_000 }).toBeGreaterThan(60);
  await expect(page, 'kéo không được tính là bấm').toHaveURL(/\/dai-thien-van$/);

  await nhan.click();
  await expect(page).toHaveURL(/\?khoa=python$/);
  await expect(page.locator('[data-vat="c:10"]')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/dai-thien-van$/);
  await expect(nhan).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Cho chuyển động' })).toBeVisible();
});
