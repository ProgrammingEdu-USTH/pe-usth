import { readFileSync } from 'node:fs';

import { expect, test, type Locator, type Page } from '@playwright/test';

import { DU_AN_NAM_BUOC, MA_DUNG } from '../src/lib/du-an/nam-buoc';
import { MA_DUNG_DOI } from '../src/lib/du-an/nam-buoc-cham';

const URL_DU_AN = `/du-an/${DU_AN_NAM_BUOC.id}`;
const ANH = process.env.E2E_ANH;
const nut = (page: Page, ten: string | RegExp) => page.getByRole('button', { name: ten, exact: typeof ten === 'string' });
const thay = (o: Locator) => expect(o).toBeInViewport({ ratio: 0.6 });
const buoc = (page: Page, n: number) => expect(page.locator(`[data-buoc="${n}"]`)).toBeVisible();
const chup = async (page: Page, ten: string) => {
  if (ANH) await page.screenshot({ path: `${ANH}/${page.viewportSize()!.width}-${ten}.png`, fullPage: true });
};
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
const nutNho = (page: Page) => page.locator('main [data-buoc] :is(button, input:not([type="checkbox"], [type="radio"]), summary, label, textarea):visible').evaluateAll((ds) =>
  ds.map((d) => [d.textContent, Math.round(d.getBoundingClientRect().height)] as const).filter(([, cao]) => cao < 44));
const TOKEN_NGUOI_DUNG = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';
const khoaHocConLai = (page: Page) => page.evaluate(() => [localStorage, sessionStorage].flatMap((kho) => Object.keys(kho))
  .filter((k) => /^(pe-ho-so-v1|pe-hoi-nhanh-v1|pe-du-an:|pe-khao-sat-vua-lam|pe-ho-so-chup-v1)/.test(k)));
const soat = async (page: Page, ten: string) => {
  await khongTran(page);
  expect(await nutNho(page), ten).toEqual([]);
  await chup(page, ten);
};
const tra = async (page: Page, so: string, lo = false) => {
  if (lo) await nut(page, 'Lỗ').click();
  await page.getByRole('textbox', { name: /Số nghìn đồng$/ }).fill(so);
};

for (const [ten, use] of [
  ['điện thoại 390×664', { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }],
  ['máy tính 1440×900', { viewport: { width: 1440, height: 900 } }],
] as const) {
  test.describe(ten, () => {
    test.use(use);

    for (const laNguoiDung of [false, true]) test(laNguoiDung
      ? 'người dùng: đi hết năm bước rồi tải hồ sơ, không gì rời máy, tải lại không mất bài'
      : 'khách: đi hết năm bước rồi tải hồ sơ, không gì rời máy, máy không lưu gì', async ({ page }) => {
      test.setTimeout(240_000);
      if (laNguoiDung) await page.addInitScript((a) => localStorage.setItem('pe_access', a), TOKEN_NGUOI_DUNG);
      const raNgoai = demRaNgoai(page);
      await page.goto(URL_DU_AN);
      await buoc(page, 1);
      await expect(nut(page, 'Lập kế hoạch').last()).toBeDisabled();
      await tra(page, '10');
      await nut(page, 'Kiểm').click();
      await thay(page.getByText('Số này ra khi tính cả đơn khách đã huỷ.'));
      await tra(page, '30', true);
      await nut(page, 'Kiểm').click();
      await thay(page.getByText('Số này ra khi chưa trừ tiền nguyên liệu.'));
      await tra(page, '50', true);
      await nut(page, 'Kiểm').click();
      await thay(page.getByText('Đúng, đêm thứ Hai lỗ 50 nghìn.'));
      await page.getByLabel(/Bạn hiểu việc này/).fill('Linh cần biết giờ mở thêm có lãi từ 50 nghìn một đêm không.');
      await soat(page, 'buoc-1');
      await nut(page, 'Lập kế hoạch').last().click();

      await buoc(page, 2);
      await nut(page, /T2 · 22:05/).click();
      await nut(page, '2').last().click();
      await tra(page, '15');
      await nut(page, 'Thêm ca').click();
      await thay(page.getByText('Số này ra khi chỉ trừ chi phí của một đêm cho cả đợt.'));
      await tra(page, '0');
      await nut(page, 'Thêm ca').click();
      await thay(page.getByText('Tính đúng. Ca thử đã nằm trong danh sách.'));
      await nut(page, /T3 · 22:30/).click();
      await tra(page, '30', true);
      await nut(page, 'Thêm ca').click();
      await expect(page.getByRole('list', { name: 'Các ca thử của bạn' }).getByRole('listitem')).toHaveCount(2);
      await page.getByLabel(/Kế hoạch của bạn/).fill('Bỏ đơn huỷ và đơn sớm, cộng lãi, chia số đêm rồi trừ chi phí.');
      await soat(page, 'buoc-2');
      await nut(page, 'Giao việc cho Nhanh').click();

      await buoc(page, 3);
      for (const cau of [/22:00 trở đi/, /đã huỷ/, /tiền nguyên liệu/, /phải trừ cho từng đêm/, /số đêm mở cửa/]) await page.getByRole('checkbox', { name: cau }).check();
      await nut(page, 'Giao việc').click();
      await thay(page.getByText('Giờ mở thêm lãi 107,1 nghìn mỗi đêm.'));
      await soat(page, 'buoc-3');
      await nut(page, 'Đem ca thử ra kiểm').click();

      await buoc(page, 4);
      await nut(page, 'Chạy ca thử').click();
      const bat = page.getByText('Ca của bạn đã bắt được lỗi.');
      await expect(bat).toBeVisible({ timeout: 90_000 });
      await thay(page.locator('[data-kiem]'));
      await soat(page, 'buoc-4-lech');
      await page.getByRole('textbox', { name: /Mã Nhanh viết/ }).fill(MA_DUNG);
      await nut(page, 'Chạy ca thử').click();
      await expect(page.locator('[data-kiem="dat"]')).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('[data-kiem="dat"]')).toContainText('lãi 30 nghìn');
      await page.getByLabel(/Bạn đã dùng trợ lý/).fill('Tôi dặn năm luật, Nhanh vẫn trừ chi phí một lần cho cả đợt.');
      await page.getByLabel(/Bạn kiểm bằng cách nào/).fill('Ca một đơn hai đêm làm lộ chỗ trừ chi phí sai.');
      await page.getByRole('radio', { name: /Không, tôi chỉ dùng/ }).check();
      await soat(page, 'buoc-4-dat');

      if (laNguoiDung) await page.reload();
      await buoc(page, 4);
      await expect(page.getByLabel(/Bạn kiểm bằng cách nào/)).toHaveValue(/Ca một đơn/);
      await nut(page, 'Làm chủ kết luận').click();

      await buoc(page, 5);
      await tra(page, '140');
      await nut(page, 'Kiểm').click();
      await thay(page.getByText('Còn thiếu một bước'));
      await tra(page, '50');
      await nut(page, 'Kiểm').click();
      await thay(page.getByText('vừa chạm mốc 50 của Linh.'));
      await nut(page, 'Chạy thử').click();
      await expect(page.locator('[data-doi="chua"]')).toBeVisible({ timeout: 90_000 });
      await thay(page.getByText('Chưa đúng. Ở sổ này mã tính lệch:'));
      await page.getByRole('textbox', { name: /^Mã hàm/ }).fill(MA_DUNG_DOI);
      await nut(page, 'Chạy thử').click();
      await expect(page.getByText('Chỉ mở ba đêm cuối tuần thì lãi 120 nghìn mỗi đêm.')).toBeVisible({ timeout: 30_000 });
      await page.getByRole('radio', { name: /Chỉ mở thứ Sáu/ }).check();
      await page.getByLabel(/Lời khuyên và lý do/).fill('Ba đêm cuối tuần lãi 120 nghìn, cả tuần chỉ 30. Mới có một tuần nên cần thử thêm.');
      await expect(nut(page, 'Xem hồ sơ dự án')).toBeDisabled();
      await page.getByRole('checkbox', { name: /chịu trách nhiệm/ }).check();
      await soat(page, 'buoc-5');
      await nut(page, 'Xem hồ sơ dự án').click();

      await buoc(page, 6);
      await soat(page, 'ho-so');
      const cho = page.waitForEvent('download');
      await nut(page, 'Tải tệp hồ sơ').click();
      const tep = readFileSync(await (await cho).path(), 'utf8');
      const h = JSON.parse(tep);
      expect(h).toMatchObject({ loai: 'pe-ho-so-du-an', v: 1, duAn: { id: DU_AN_NAM_BUOC.id }, baiNop: { aiUsed: false } });
      expect(h.baiNop.answer).toContain('Chỉ nên mở thêm giờ từ thứ Sáu tới Chủ nhật.');
      expect(h.mayKiem.every((m: { ketQua: string }) => m.ketQua === 'dat')).toBe(true);
      expect(raNgoai).toEqual([]);
      if (laNguoiDung) expect(await khoaHocConLai(page)).toContain(`pe-du-an:${DU_AN_NAM_BUOC.id}:u1`);
      else expect(await khoaHocConLai(page), 'khách mà máy còn lưu bài dự án').toEqual([]);

      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('region', { name: 'Hồ sơ dự án' })).toBeVisible();
      await expect(nut(page, 'Tải tệp hồ sơ')).toBeHidden();
      await expect(page.locator('[data-thanh-tren]')).toBeHidden();
      if (ANH && page.viewportSize()!.width > 1000) await page.pdf({ path: `${ANH}/ho-so.pdf`, format: 'A4' });
    });
  });
}
