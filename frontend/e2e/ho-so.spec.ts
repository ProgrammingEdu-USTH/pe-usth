import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const TOKEN = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';
const chup = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pe-ho-so-chup-v1') ?? 'null'));

test('câu vừa làm sai trong bài có mặt ở Quán Mây, không gửi gì lên máy chủ; khách chỉ ghé xem thì máy không có thêm gì và không gọi máy chủ', async ({ page }) => {
  const goi: string[] = [];
  await page.route(`${API}/api/**`, (r) => {
    goi.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`);
    return r.abort();
  });

  await page.goto('/bookshelf');
  await page.waitForTimeout(3000);
  expect(await chup(page)).toBeNull();
  expect(goi).toEqual([]);
  await page.evaluate((a) => localStorage.setItem('pe_access', a), TOKEN);

  await page.goto('/lesson/machine_learning?lesson=0');
  const chinh = page.locator('[data-cta="primary"]');
  await expect(chinh).toBeVisible();
  const daSai = () => page.evaluate(() => /"firstTry":\{[^}]*false/.test(localStorage.getItem('pe-studio-lesson-v1:-1:machine_learning:1:u1') ?? ''));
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
  expect(goi.filter((g) => !g.startsWith('GET '))).toEqual([]);
  expect([...new Set(goi)].sort()).toEqual(['GET /api/events/consent']);
});
