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

/** Người học GIẢ đã nộp hỏng bài 14 trên máy này; máy chủ không có thật nên mọi lời gọi tới nó đều đứt. */
const VUONG = 'total = 0\nfor weight in weights:\n    if weight > 3:\n        total += weight\n';
async function vuongBai14(page: Page) {
  await page.route(/\/api\//, (r) => r.abort());
  await page.addInitScript((code) => {
    const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    localStorage.setItem('pe_access', `${b64({ alg: 'none' })}.${b64({ sub: 7, email: 'gia@example.test', exp: 4102444800 })}.x`);
    localStorage.setItem('pe-studio-lesson-v1:7:python_advanced:14', JSON.stringify({ code, submitted: true, done: {}, score: { firstTry: {} } }));
  }, VUONG);
}

test('mã đang vướng ở bài 14: một chạm là đem ra thử, thấy cả đề lẫn câu hỏi, đoạn mã cũ lấy lại được', async ({ page }) => {
  test.setTimeout(180_000);
  await vuongBai14(page);
  await page.goto('/ide', { waitUntil: 'load' });
  await expect(oMa(page)).toBeEditable();
  await oMa(page).fill('nhap_cu = 1\n');
  const the = ketQua(page).locator('[data-du-an="ma-bai-PY14"]');
  await expect(the).toHaveAttribute('data-vi', 'bai-hoc:python_advanced/PY14/s4-sandbox');
  const nut = the.getByRole('button', { name: 'Thử mã này' });
  expect((await nut.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await nut.tap();
  await expect(ketQua(page).getByText(/Câu 1 trên/)).toBeVisible({ timeout: 90_000 });
  const cau = ketQua(page).locator('form');
  await expect(ketQua(page)).toContainText('Chỉ những kiện từ 3 kg trở lên');
  await thay(cau.getByRole('heading'));
  await thay(cau.getByRole('button', { name: 'Trả lời' }));
  await expect(oMa(page)).toHaveValue(/def tinh\(weights\):\n {4}total = 0\n {4}for weight in weights:/);
  // Trả lời theo đề (từ 3 kg trở lên) thì lộ ra ngay ở câu đầu: mã bỏ sót đúng 3 kg.
  const so = JSON.parse(/tinh\((\[.*\])\)/.exec(await cau.getByRole('heading').innerText())![1]) as number[];
  const tong = (tu: number) => so.filter((x) => x >= tu).reduce((a, b) => a + b, 0);
  await cau.getByRole('textbox').fill(String(tong(3)));
  await cau.getByRole('button', { name: 'Trả lời' }).tap();
  await expect(ketQua(page)).toContainText(`Bạn nói ${tong(3)}, mã ra ${tong(4)}`);
  await expect(ketQua(page).getByRole('link', { name: 'Về bài 14' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=13');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Mã đang gõ trước đó vẫn lấy lại được, và lúc ấy đề bài 14 không còn đứng đó nữa.
  await page.getByRole('button', { name: 'Lấy lại mã trước đó' }).tap();
  await expect(oMa(page)).toHaveValue('nhap_cu = 1\n');
  await expect(ketQua(page)).not.toContainText('Đề bài 14');
});

test('không muốn thử mã bài học thì vẫn tới được dự án nhỏ', async ({ page }) => {
  await vuongBai14(page);
  await page.goto('/ide', { waitUntil: 'load' });
  await ketQua(page).getByRole('button', { name: 'Làm dự án nhỏ' }).tap();
  await expect(ketQua(page).getByRole('link', { name: 'Bắt đầu' })).toBeVisible();
});
