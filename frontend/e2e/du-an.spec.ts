// Mini project "Báo cáo doanh thu" (/du-an/bao-cao-doanh-thu) trên trình duyệt thật, với Pyodide THẬT.
//
// Không cần backend: chấm chạy ở trình duyệt và kết quả chỉ lưu localStorage. Spec đi hết đường người học:
// mở project, thấy mã khởi đầu trượt, dán lời giải mẫu, làm lần lượt sáu chặng, tải lại vẫn còn, và bản đồ hiện "đã xong".
// Lời giải mẫu lấy từ e2e/unit/fixtures (không nằm trong bundle của trang).
// Chưa nằm trong `test:e2e` của CI (như arena.spec.ts, lo-trinh.spec.ts): chạy riêng
//   PW_CHANNEL=chrome npx playwright test -c e2e/playwright.config.ts "du-an\.spec\.ts"
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { test, expect, Page } from '@playwright/test';

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const MAU = readFileSync(join(__dirname, 'unit', 'fixtures', 'du-an-bao-cao-mau.py'), 'utf8');
const URL_DU_AN = '/du-an/bao-cao-doanh-thu';

const chay = async (page: Page, chang: number) => {
  await page.getByRole('button', { name: new RegExp(`^Chặng ${chang}:`) }).click();
  await page.getByRole('button', { name: new RegExp(`Chạy và chấm chặng ${chang}`) }).click();
};

test.describe('Mini project · báo cáo doanh thu', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  // T-03: /du-an đóng với khách (lời mời đăng nhập); các ca dưới làm project như người đã đăng nhập.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((a) => localStorage.setItem('pe_access', a), 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s');
  });

  test('mã khởi đầu trượt; lời giải mẫu qua cả sáu chặng; tải lại vẫn còn; bản đồ hiện đã xong', async ({ page }) => {
    test.setTimeout(240_000);
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.goto(URL_DU_AN);
    await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo doanh thu của quán' })).toBeVisible();
    await expect(page.getByText('tự kiểm', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('0/6 chặng')).toBeVisible();

    // mã khởi đầu: chặng 1 chưa làm gì → không được tính là xong
    await chay(page, 1);
    await expect(page.getByRole('region', { name: 'Kết quả chấm' })).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText('0/6 chặng')).toBeVisible();

    await page.locator('#du-an-code').fill(MAU);
    for (let i = 1; i <= 6; i++) {
      await chay(page, i);
      await expect(page.getByText('chặng này đã xong ✓')).toBeVisible({ timeout: 120_000 });
      await expect(page.getByText(`${i}/6 chặng`)).toBeVisible();
    }
    await expect(page.getByText('✓ Hoàn thành project')).toBeVisible();

    await page.reload();
    await expect(page.getByText('6/6 chặng')).toBeVisible();
    await expect(page.locator('#du-an-code')).toHaveValue(/def bao_cao\(\)/);

    await page.goto('/lo-trinh?kieu=du-an&da=bao-cao-doanh-thu');
    await expect(page.getByRole('link', { name: /Mini project đã xong/ })).toBeVisible();
    expect(loi).toEqual([]);
  });

  test('chặng sai hàm: báo ca nào trượt và vì sao, KHÔNG đánh dấu xong', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(URL_DU_AN);
    const sai = MAU.replace("ban.groupby('coffee_name')['money'].sum()", "ban.groupby('coffee_name')['money'].mean()");
    await page.locator('#du-an-code').fill(sai);
    await chay(page, 1);
    await expect(page.getByText('chặng này đã xong ✓')).toBeVisible({ timeout: 120_000 });
    await chay(page, 2);
    await expect(page.getByText(/\d\/3 ca đạt/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('0/3 ca đạt')).toBeVisible();
    await expect(page.getByText('1/6 chặng')).toBeVisible();
  });

  test('chưa xong chặng 1 thì chặng 2 chấm ra lỗi dễ hiểu, không treo', async ({ page }) => {
    await page.goto(URL_DU_AN);
    await chay(page, 2);
    await expect(page.getByRole('region', { name: 'Kết quả chấm' })).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText('0/6 chặng')).toBeVisible();
  });
});

test.describe('Mini project · cảm ứng', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('điện thoại: không tràn ngang, mọi nút ≥ 44px', async ({ page }) => {
    await page.goto(URL_DU_AN);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const r = await page.evaluate(() => {
      const nho = [...document.querySelectorAll<HTMLElement>('main button, main a[href], main summary')]
        .filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44))
        .map((e) => `${(e.textContent ?? '').trim().slice(0, 24)} ${e.offsetWidth}x${e.offsetHeight}`);
      return { tran: document.documentElement.scrollWidth - innerWidth, nho };
    });
    expect(r.tran).toBeLessThanOrEqual(0);
    expect(r.nho).toEqual([]);
  });
});
