/**
 * "Thử cho hỏng" và ô gõ cho input() ở /ide (23/12/2026), đo trên trình duyệt thật ở khổ điện thoại nhỏ. Không cần backend.
 *
 * Ca đơn vị (`unit/thu-hong.test.mjs`) đã canh bộ thử nghĩ ra gì. Ở đây chỉ canh thứ trình duyệt mới biết: chạm xong thì kết
 * quả có nằm trong màn không, không lời gọi nào rời máy, và Python đứng hẳn lúc mất mạng thì lượt sau còn chạy không.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

const ketQua = (page: Page) => page.getByRole('region', { name: 'Kết quả' });
const oMa = (page: Page) => page.getByRole('textbox', { name: 'Mã Python' });
async function mo(page: Page) {
  const raNgoai: string[] = [];
  const nha = new URL(test.info().project.use.baseURL!).origin;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && (u.origin !== nha || u.pathname.startsWith('/api/'))) raNgoai.push(r.url());
  });
  await page.goto('/ide', { waitUntil: 'load' });
  await expect(oMa(page)).toBeEditable();
  return raNgoai;
}
/** Nút đầu là ở thanh công cụ; sau khi sửa mã, nút thứ hai nằm ngay trong khung kết quả. */
async function thu(page: Page, doi: string | RegExp) {
  await page.getByRole('button', { name: /^(Thử cho hỏng|Mã đã đổi, thử lại)$/ }).first().tap();
  await expect(ketQua(page).getByText(doi).first()).toBeVisible({ timeout: 90_000 });
}
const thay = (o: Locator) => expect(o).toBeInViewport({ ratio: 0.99 });

const LON = (dau: string) => `def cao_nhat(diem):\n    lon = ${dau}\n    for d in diem:\n        if d > lon:\n            lon = d\n    return lon\n\n\nprint(cao_nhat([7, 9, 5]))\n`;

test('hỏi, trả lời lệch, sửa mã, thử lại: thứ nào cũng nằm trong màn, không gì rời máy', async ({ page }) => {
  test.setTimeout(180_000);
  const raNgoai = await mo(page);
  await oMa(page).fill(LON('0'));
  await thu(page, /Câu 1 trên/);
  const cau = ketQua(page).locator('form');
  await thay(cau.getByRole('heading'));
  await thay(cau.getByRole('button', { name: 'Trả lời' }));
  // Câu đầu là một danh sách toàn số âm: bản mã này trả 0, và câu hỏi không được nói ra số 0 đó.
  await expect(cau.getByRole('heading')).toHaveText(/cao_nhat\(\[-\d+(, -\d+)*\]\)/);
  await expect(cau).not.toContainText('mã ra');
  const goi = /cao_nhat\(\[(.*)\]\)/.exec(await cau.getByRole('heading').innerText())!;
  const so = String(Math.max(...goi[1].split(',').map(Number)));
  await cau.getByRole('textbox').fill(so);
  await cau.getByRole('button', { name: 'Trả lời' }).tap();
  await expect(ketQua(page)).toContainText(`Bạn nói ${so}, mã ra 0`);
  const sua = ketQua(page).getByRole('button', { name: 'Mình đúng, để mình sửa mã' });
  await thay(sua);
  await sua.tap();
  await oMa(page).fill(LON('diem[0]'));
  await thu(page, /Đã sửa được/);
  await expect(ketQua(page)).toContainText(`${goi[0]} giờ ra ${so}`);
  expect(raNgoai).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('mất mạng rồi gặp phép tính làm Python đứng hẳn: trang nói đầu vào nào, và lượt sau vẫn thử được', async ({ page, context }) => {
  test.setTimeout(180_000);
  await mo(page);
  await thu(page, /so_ban = 0/);
  await context.setOffline(true);
  await oMa(page).fill('def mu(a, b):\n    return a ** b ** a\n\n\nprint(mu(2, 3))\n');
  await thu(page, /làm Python đứng hẳn/);
  await oMa(page).fill('def chia(a, b):\n    return a / b\n\n\nprint(chia(6, 3))\n');
  await thu(page, /chia\(\d+, 0\) làm chương trình báo lỗi/);
});

test('input(): chương trình hỏi thì có ô để gõ, gõ xong chạy tiếp', async ({ page }) => {
  test.setTimeout(180_000);
  await mo(page);
  await oMa(page).fill('ten = input("Tên bạn là gì? ")\ntuoi = int(input("Tuổi: "))\nprint("Chào", ten, "sang năm", tuoi + 1)\n');
  await page.getByRole('button', { name: /^▶ Chạy/ }).tap();
  const o = ketQua(page).getByRole('textbox');
  await expect(o).toBeVisible({ timeout: 90_000 });
  await thay(o);
  await o.fill('Hoa');
  await o.press('Enter');
  await expect(ketQua(page)).toContainText('Tuổi:');
  await o.fill('18');
  await o.press('Enter');
  await expect(ketQua(page)).toContainText('Chào Hoa sang năm 19');
  await expect(o).toHaveCount(0);
});
