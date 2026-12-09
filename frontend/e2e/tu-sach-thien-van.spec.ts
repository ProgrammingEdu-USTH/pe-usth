// TỦ SÁCH ở "Đài thiên văn" trên trình duyệt thật: bìa là SVG vẽ từ chòm của khoá, còn lofi giữ nguyên ảnh (không lazy,
// vẫn tải bốn bìa ngay). Người xem đài vẫn bị tải ảnh bìa lofi một lần vì ảnh nằm trong HTML tĩnh: nợ (e) của TV-08b,
// KHÔNG khẳng định gì về nó ở đây. Không cần backend: mọi request tới API bị chặn (chưa có phiên nên tiến độ là "—").
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';

/** Mọi yêu cầu tới ảnh bìa lofi (`/bookshelf/cover-*.webp`), theo tên tệp. */
function ghiAnhBia(page: Page): string[] {
  const ds: string[] = [];
  page.on('request', (r) => {
    const duong = new URL(r.url()).pathname;
    if (/^\/bookshelf\/cover-[\w-]+\.webp$/.test(duong)) ds.push(duong);
  });
  return ds;
}

test.beforeEach(async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.abort());
});

test('đài: bìa là SVG sinh ra, chấm = số bài, chưa có phiên thì "—" và 0 chấm vàng', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pe-giao-dien', 'thien-van'));

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/bookshelf?tv-thu=1', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-tv-dot', '2');
    // bìa đổi từ màu da (HTML tĩnh) sang SVG sau khi trang gắn kết
    await expect(page.locator('svg[data-bia-chom]')).toHaveCount(4);
    // bốn <img> lofi đã được thay bằng SVG; còn lại là ảnh của ba cuốn "sắp ra mắt", ẩn bằng CSS của đài
    expect(await page.locator('[data-bia] > img').evaluateAll((es) => es.map((e) => getComputedStyle(e).visibility))).toEqual(
      Array(3).fill('hidden'),
    );

    // chấm quanh sao = số bài: so với chính dòng số in dưới bìa Python, đọc từ DOM
    const dong = await page.locator('[data-course="python"] [data-sach]').innerText();
    const soBai = Number(/(\d+) bài/.exec(dong)?.[1]);
    expect(soBai, `không đọc được số bài từ "${dong}"`).toBeGreaterThanOrEqual(100);
    await expect(page.locator('[data-course="python"] svg[data-bia-chom] [data-bia-cham] circle')).toHaveCount(soBai);
    // cỡ DOM một bìa (ghi vào báo cáo)
    const phanTu = await page.locator('[data-course="python"] svg[data-bia-chom] *').count();
    test.info().annotations.push({ type: `cỡ DOM bìa Python ${width}px`, description: `${phanTu} phần tử SVG, ${soBai} chấm` });

    // Chưa có phiên: Python (tiến độ ở máy chủ) KHÔNG đọc được, nên "—", không thanh, không chấm vàng, nút "Vào khoá".
    // Ba khoá tĩnh giữ dấu hoàn thành NGAY TRÊN MÁY (useBookshelfProgress → readDone): máy trống là 0 THẬT, nên
    // "đã xong 0", có thanh, nút "Bắt đầu". Không bịa số nào khác, và không bài nào có chấm vàng.
    await expect(page.locator('svg[data-bia-chom] [data-xong]')).toHaveCount(0);
    const dongSo = page.getByText(/học phần · \d+ bài · đã xong/);
    await expect(dongSo).toHaveCount(4);
    await expect(page.locator('[data-course="python"]').getByText(/đã xong —$/)).toHaveCount(1);
    for (const t of ['sql', 'database-advanced', 'machine-learning']) {
      await expect(page.locator(`[data-course="${t}"]`).getByText(/đã xong 0$/), t).toHaveCount(1);
    }
    await expect(page.locator('[data-course="python"] [role="progressbar"]')).toHaveCount(0);
    await expect(page.locator('[data-course]:not([data-course="python"]) [role="progressbar"]')).toHaveCount(3);
    await expect(page.getByRole('link', { name: 'Vào khoá' })).toHaveCount(1);
    await expect(page.locator('[data-course="python"]').getByRole('link', { name: 'Vào khoá' })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Bắt đầu', exact: true })).toHaveCount(3);

    // lối vào vũ trụ và các nút: đích ≥ 44px
    await expect(page.getByRole('link', { name: 'Xem cả bốn trong vũ trụ', exact: true })).toHaveAttribute('href', '/dai-thien-van/vu-tru');
    const dich = page.getByRole('link', { name: /^(Vào khoá|Bắt đầu|Xem khoá|Xem cả bốn trong vũ trụ)$/ });
    const n = await dich.count();
    expect(n).toBe(9);
    for (let i = 0; i < n; i++) {
      const hop = await dich.nth(i).boundingBox();
      expect(Math.round(hop!.height), `${width}px: ${await dich.nth(i).innerText()}`).toBeGreaterThanOrEqual(44);
    }
    const tran = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(tran, `${width}px: cuộn ngang`).toBeLessThanOrEqual(0);
  }
});

test('lofi: bìa vẫn là ảnh webp, không SVG chòm, không nút của đài', async ({ page }) => {
  const anh = ghiAnhBia(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/bookshelf', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).not.toHaveAttribute('data-tv-dot', /.*/);
  // bốn khoá + ba cuốn "sắp ra mắt"
  await expect(page.locator('[data-bia] > img')).toHaveCount(7);
  await expect(page.locator('svg[data-bia-chom]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Xem cả bốn trong vũ trụ', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Xem khoá' })).toHaveCount(0);
  // lofi giữ NGUYÊN: <img> không lazy, nên bốn bìa của bốn khoá về ngay khi trang mở
  await expect(page.locator('[data-bia] > img[loading]')).toHaveCount(0);
  for (const t of ['python', 'sql', 'database-advanced', 'machine-learning']) expect(anh, t).toContain(`/bookshelf/cover-${t}.webp`);
});
