import { expect, test, type Locator, type Page } from '@playwright/test';

import { DU_AN_NHO } from '../src/lib/du-an/nho';

const nut = (page: Page, ten: string | RegExp) => page.getByRole('button', { name: ten, exact: typeof ten === 'string' });
const thay = (o: Locator) => expect(o).toBeInViewport({ ratio: 0.99 });
const buoc = (page: Page, n: number) => expect(page.locator(`[data-buoc="${n}"]`)).toBeVisible();
const oMa = (page: Page) => page.getByRole('textbox', { name: /^Mã của hàm/ });
const ket = (page: Page, loai: string) => expect(page.locator(`[data-ket="${loai}"]`)).toBeVisible({ timeout: 90_000 });
const the = (page: Page) => page.getByRole('region', { name: 'Dự án gợi ý' });
const lechCua = (page: Page) => page.locator('dl');
function demRaNgoai(page: Page) {
  const ds: string[] = [];
  const nha = new URL(test.info().project.use.baseURL!).origin;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && (u.origin !== nha || u.pathname.startsWith('/api/'))) ds.push(r.url());
  });
  return ds;
}
const khongTran = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const TOKEN_NGUOI_DUNG = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';
const dangNhapSan = (page: Page) => page.addInitScript((a) => localStorage.setItem('pe_access', a), TOKEN_NGUOI_DUNG);
const khoaHocConLai = (page: Page) => page.evaluate(() => [localStorage, sessionStorage].flatMap((kho) => Object.keys(kho))
  .filter((k) => /^(pe-ho-so-v1|pe-hoi-nhanh-v1|pe-du-an:|pe-khao-sat-vua-lam|pe-ho-so-chup-v1)/.test(k)));
async function demGhi(page: Page) {
  const ds: string[] = [];
  await page.route(/^https?:\/\/(localhost|127\.0\.0\.1):5000\//, (r) => {
    const req = r.request();
    const duong = new URL(req.url()).pathname;
    if (req.method() !== 'GET' && req.method() !== 'OPTIONS') ds.push(`${req.method()} ${duong}`);
    return r.abort('connectionrefused');
  });
  return ds;
}
const nutNho = (page: Page) => page.locator('main [data-buoc] :is(button, input, summary):visible').evaluateAll((ds) =>
  ds.map((d) => [d.textContent, Math.round(d.getBoundingClientRect().height)] as const).filter(([, cao]) => cao < 44));

const SUA_THIEU = 'def thoi_luong(giay):\n    phut = giay // 60\n    con_lai = giay % 60\n    if con_lai == 0:\n        return f"{phut}:00"\n    return f"{phut}:{con_lai}"';

test.describe('điện thoại 390×664', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

  for (const laNguoiDung of [false, true]) test(laNguoiDung
    ? 'người dùng: từ thẻ gợi ý tới chương trình chạy được, tải lại không mất bài, tiến độ không bị gửi đi'
    : 'khách: từ thẻ gợi ý tới chương trình chạy được, chạm nút nào cũng thấy kết quả trong màn, không gì rời máy, máy không lưu gì', async ({ page }) => {
    test.setTimeout(240_000);
    const ghi = laNguoiDung ? await demGhi(page) : [];
    if (laNguoiDung) await dangNhapSan(page);
    const raNgoai = demRaNgoai(page);
    const [d] = DU_AN_NHO;
    await page.goto('/ide');
    await expect(the(page)).toContainText(d.ten);
    await expect(the(page)).toContainText('chưa cần biết viết mã');
    await expect(the(page)).toBeInViewport();
    await the(page).getByRole('link', { name: 'Bắt đầu' }).tap();

    await buoc(page, 1);
    await thay(nut(page, 'Thử'));
    await nut(page, 'Thử').tap();
    const dung = page.getByText('đúng như đề bài');
    await expect(dung).toBeVisible({ timeout: 90_000 });
    await thay(dung);
    await expect(nut(page, 'Bí rồi, máy tìm giúp')).toHaveCount(0);
    await page.getByLabel('Bài hát dài (giây)').fill('chín mươi');
    await nut(page, 'Thử').tap();
    await thay(page.getByText('Gõ một số nguyên'));
    await page.getByLabel('Bài hát dài (giây)').fill('200');
    await nut(page, 'Thử').tap();
    await thay(nut(page, 'Bí rồi, máy tìm giúp'));
    await page.getByLabel('Bài hát dài (giây)').fill('180');
    await nut(page, 'Thử').tap();
    await expect(lechCua(page)).toContainText('3:00');
    await thay(lechCua(page));
    await thay(nut(page, 'Sửa mã'));
    expect(await nutNho(page)).toEqual([]);
    await nut(page, 'Sửa mã').tap();

    await buoc(page, 2);
    await thay(nut(page, 'Thử cho hỏng'));
    await oMa(page).fill(SUA_THIEU);
    await nut(page, 'Thử cho hỏng').tap();
    await ket(page, 'lech');
    await thay(lechCua(page));
    await nut(page, 'Gợi ý 1 trên 2').tap();
    await thay(page.locator('main ol li').first());
    await oMa(page).fill(d.ham[0].cachViet);
    await nut(page, 'Thử cho hỏng').tap();
    await ket(page, 'dat');
    await thay(page.locator('[data-ket="dat"] p'));
    await thay(nut(page, 'Viết thêm một hàm'));
    expect(await nutNho(page)).toEqual([]);

    if (laNguoiDung) {
      await page.reload();
    } else {
      await nut(page, 'Viết thêm một hàm').tap();
    }
    await buoc(page, 3);
    const ma = await oMa(page).inputValue();
    expect(ma).toContain(d.ham[0].cachViet);
    expect(ma).toContain(d.ham[1].coSan);
    await oMa(page).fill(`${d.ham[0].cachViet}\n\n\n${d.ham[1].cachViet}`);
    await nut(page, 'Thử cho hỏng').tap();
    await ket(page, 'dat');
    await nut(page, 'Chạy thử thành phẩm').tap();

    await buoc(page, 4);
    await expect(page.locator('main')).toContainText('thoi_luong: làm được, có dùng trợ giúp');
    await expect(page.locator('main')).toContainText('thanh_chay: tự làm được ngay');
    await khongTran(page);
    await thay(nut(page, 'Mở trong Bàn thí nghiệm'));
    await nut(page, 'Mở trong Bàn thí nghiệm').tap();
    await page.waitForURL('**/ide');
    await nut(page, /^▶ Chạy/).tap();
    const o = page.getByRole('region', { name: 'Kết quả' }).getByRole('textbox');
    for (const chu of ['Mưa', '200', '90']) {
      await expect(o).toHaveValue('', { timeout: 90_000 });
      await o.fill(chu);
      await o.press('Enter');
    }
    await expect(page.getByRole('region', { name: 'Kết quả' })).toContainText('1:30 [####------] 3:20');
    if (laNguoiDung) {
      expect(ghi.filter((x) => x !== 'POST /api/python/run'), 'chỉ lượt chạy mã ở Bàn thí nghiệm được gửi đi').toEqual([]);
      expect(await khoaHocConLai(page)).toContain(`pe-du-an:${d.id}:u1`);
    } else {
      expect(raNgoai).toEqual([]);
      expect(await khoaHocConLai(page), 'khách mà máy còn lưu bài dự án').toEqual([]);
    }
  });
});

test.describe('điện thoại 360×640', () => {
  test.use({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });

  for (const d of DU_AN_NHO) {
    test(`${d.ten}: máy tìm giúp, cách viết mẫu qua được, một lần sai được ghi vào gợi ý`, async ({ page }) => {
      test.setTimeout(180_000);
      await dangNhapSan(page);
      await page.goto(`/du-an/${d.id}`);
      await buoc(page, 1);
      const kqGo = page.getByText('đúng như đề bài');
      await nut(page, 'Thử').tap();
      await expect(kqGo).toBeVisible({ timeout: 90_000 });
      await nut(page, 'Thử').tap();
      await nut(page, 'Bí rồi, máy tìm giúp').tap();
      await expect(lechCua(page)).toBeVisible();
      await nut(page, 'Sửa mã').tap();
      await nut(page, 'Thử cho hỏng').tap();
      await ket(page, 'lech');
      const truot = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).ham[0].truot, `pe-du-an:${d.id}:u1`);
      expect(await truot()).toBe(0);
      await oMa(page).fill(`${d.ham[0].coSan.split('\n')[0]}\n    return 0`);
      await nut(page, 'Thử cho hỏng').tap();
      await expect.poll(truot).toBe(1);
      await oMa(page).fill(d.ham[0].cachViet);
      await nut(page, 'Thử cho hỏng').tap();
      await ket(page, 'dat');
      await nut(page, 'Viết thêm một hàm').tap();
      await buoc(page, 3);
      await oMa(page).fill(`${d.ham[0].cachViet}\n\n\n${d.ham[1].cachViet}`);
      await nut(page, 'Thử cho hỏng').tap();
      await ket(page, 'dat');
      await khongTran(page);
      await nut(page, 'Chạy thử thành phẩm').tap();
      await buoc(page, 4);
      await expect(the(page)).not.toContainText(d.ten);
      await khongTran(page);
    });
  }
});

test('máy tính: Tab thụt dòng, Ctrl+Enter thử, Esc ra khỏi ô; làm sai thì dự án khác nêu đúng lần đó', async ({ page }) => {
  test.setTimeout(180_000);
  const [, d] = DU_AN_NHO;
  await dangNhapSan(page);
  await page.goto(`/du-an/${d.id}`);
  await page.getByLabel('Hoá đơn (nghìn đồng)').fill('100');
  await page.getByLabel('Số người').fill('3');
  await page.keyboard.press('Enter');
  await nut(page, 'Sửa mã').click({ timeout: 90_000 });
  await oMa(page).fill('def phan_moi_nguoi(tong, so_nguoi):');
  await oMa(page).press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('return 1');
  await page.keyboard.press('Home');
  await page.keyboard.press('Tab');
  await expect(oMa(page)).toHaveValue(/\n {8}return 1$/);
  await page.keyboard.press('Control+Enter');
  await ket(page, 'lech');
  await oMa(page).focus();
  await page.keyboard.press('Escape');
  await expect(nut(page, 'Thử cho hỏng')).toBeFocused();

  await page.goto('/ide');
  const nutThe = the(page).getByRole('link').first();
  const mau = () => nutThe.evaluate((e) => getComputedStyle(e).color);
  const lucDau = await mau();
  await nutThe.hover();
  await page.waitForTimeout(400);
  expect(await mau()).toBe(lucDau);
  await expect(the(page)).toContainText('Bạn đang làm dở, ở bước "Sửa lại"');
  for (let i = 0; i < 5 && !(await the(page).innerText()).includes('Đoán số nóng lạnh'); i++) await nut(page, 'Dự án khác').click();
  await expect(the(page)).toContainText('còn 1 bài viết mã chưa chạy đúng ở bài đó');
  await expect(the(page)).toHaveAttribute('data-vi', /playground.*chia-tien-tra-sua\/phan_moi_nguoi/);
});
