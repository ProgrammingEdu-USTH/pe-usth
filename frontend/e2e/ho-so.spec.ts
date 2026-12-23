// Hồ sơ người học trên trình duyệt thật: làm sai một câu trong bài rồi sang thẳng Quán Mây, trang tĩnh đó phải đọc được đúng câu
// vừa sai. Khoá Machine Learning là tệp tĩnh nên không cần máy chủ; mọi lượt gọi API đều bị đếm và phải bằng 0.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts "ho-so\.spec"
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const chup = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pe-ho-so-chup-v1') ?? 'null'));

test('câu vừa làm sai trong bài có mặt ở Quán Mây, không gọi máy chủ; người chỉ ghé xem thì máy không có thêm gì', async ({ page }) => {
  const goi: string[] = [];
  await page.route(`${API}/api/**`, (r) => {
    goi.push(r.request().url());
    return r.abort();
  });

  await page.goto('/bookshelf');
  await page.waitForTimeout(3000);
  expect(await chup(page)).toBeNull();

  await page.goto('/lesson/machine_learning?lesson=0');
  const chinh = page.locator('[data-cta="primary"]');
  await expect(chinh).toBeVisible();
  const daSai = () => page.evaluate(() => /"firstTry":\{[^}]*false/.test(localStorage.getItem('pe-studio-lesson-v1:-1:machine_learning:1') ?? ''));
  /* Câu nào cũng chọn phương án đầu, tới khi có một câu sai. */
  for (let i = 0; i < 20 && !(await daSai()); i++) {
    if (await chinh.isDisabled()) await page.locator('main button').filter({ hasText: /^A\./ }).click();
    await chinh.click();
    await page.waitForTimeout(100);
  }
  await page.goto('/quan-may');
  const c = await chup(page);
  expect(c.v).toBe(1);
  expect(c.sai).toEqual([{ khoa: 'machine_learning', ma: 'ML01' }]);
  expect(c.lanSai).toHaveLength(1);
  expect(c.lanSai[0]).toMatchObject({ nguon: 'bai-hoc', kieu: 'tra-loi', muc: expect.stringMatching(/^machine_learning\/ML01\/s\d-/) });
  expect(goi).toEqual([]);
});
