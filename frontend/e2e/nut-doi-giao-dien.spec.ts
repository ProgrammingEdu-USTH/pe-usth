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
  // (chờ trang dựng xong: neo gõ vào đúng lúc React đang gắn thì Next chép đè địa chỉ, phòng quan trắc cũ cũng vậy)
  await page.goto('/', { waitUntil: 'networkidle' });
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

/** Các lượt tải trang của khung chính, dạng đường + tham số. */
const ghiLuotTai = (page: Page) => {
  const ds: string[] = [];
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) ds.push(new URL(r.url()).pathname + new URL(r.url()).search);
  });
  return ds;
};

// Máy chủ chọn phòng cho "/" theo cookie gửi kèm request, còn `?tv-thu` đổi cookie SAU đó.
test('?tv-thu trên "/" đổi phòng ngay: =1 khi đã chọn đài thì ra đài, =0 khi đang ở đài thì ra Góc học', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pe-giao-dien', 'thien-van'));
  await page.goto('/'); // đã chọn đài từ trước, cổng còn đóng
  await expect(page.locator('#demoBtn')).toBeVisible();
  const ds = ghiLuotTai(page);

  await page.goto('/?tv-thu=1', { waitUntil: 'commit' });
  await expect(so(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect(ds).toEqual(['/?tv-thu=1', '/']);

  ds.length = 0;
  await page.goto('/?tv-thu=0', { waitUntil: 'commit' });
  await expect(page.locator('#demoBtn')).toBeVisible();
  await expect(so(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  expect(ds).toEqual(['/?tv-thu=0', '/']);
});

test('cookie bị chặn hoặc không giữ qua lượt tải: ?tv-thu không làm trang tải đi tải lại', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pe-giao-dien', 'thien-van');
    // Hũ cookie giả chỉ sống trong một trang: có `chan` thì lời ghi không ăn, không thì ghi được mà lượt tải sau mất.
    const chan = location.search.includes('chan');
    const hu = new Map<string, string>();
    Object.defineProperty(document, 'cookie', {
      get: () => [...hu].map(([k, v]) => `${k}=${v}`).join('; '),
      set: (s: string) => {
        const [k, v] = s.split(';')[0].split('=');
        if (!chan) hu.set(k, v);
      },
    });
  });
  const ds = ghiLuotTai(page);
  for (const [duong, mong] of [
    ['/?chan=1&tv-thu=1', ['/?chan=1&tv-thu=1']],
    ['/?tv-thu=1', ['/?tv-thu=1', '/']],
  ] as const) {
    ds.length = 0;
    await page.goto(duong, { waitUntil: 'commit' });
    await expect(page.locator('#demoBtn')).toBeVisible();
    // Chờ đủ lâu để một vòng tải lại (nếu có) lộ ra.
    await page.waitForTimeout(1500);
    expect(ds, duong).toEqual(mong);
  }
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

// Quán Mây là trang tĩnh, theo lựa chọn qua móc giao-dien-tinh.js. Bản đêm sao chỉ thêm HAI lớp hoạt ảnh (sao, mây),
// tắt hẳn khi người học xin giảm chuyển động, và không làm trang 390px tràn ngang.
test('Quán Mây đêm sao: 390px không tràn; giảm chuyển động thì không hoạt ảnh nào', async ({ page, context }) => {
  await context.addCookies([{ name: 'pe-tv-thu', value: '1', domain: 'localhost', path: '/' }]);
  await page.addInitScript(() => localStorage.setItem('pe-giao-dien', 'thien-van'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/quan-may');
  await expect(page.locator('html')).toHaveAttribute('data-giao-dien', 'thien-van');
  await expect(page.locator('.map-svg')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const cuaDem = () => page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName).filter((n) => n.startsWith('qm-')).sort());
  await expect.poll(cuaDem).toEqual(['qm-may', 'qm-sao']);
});
