import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = 'http://localhost:3000';
const KHO: { id: string; de: string; dapAn: string }[] = JSON.parse(readFileSync(path.join(__dirname, '../src/lib/ho-so/cau-hoi.json'), 'utf8'));
const token = (email: string) => ['h', Buffer.from(JSON.stringify({ sub: 7, loai: 'nguoi-dung', email })).toString('base64url'), 's'].join('.');

const dangNhapSan = (page: Page) => page.addInitScript((a) => localStorage.setItem('pe_access', a), token('lan@dung.vn'));
const DOC_DUOC = ['/api/survey', '/api/me/overview', '/api/enrolled', '/api/courses/python_advanced/module-tests', '/api/user', '/api/stats', '/api/leaderboard'];
const khoaHocConLai = (page: Page) => page.evaluate(() => [localStorage, sessionStorage].flatMap((kho) => Object.keys(kho))
  .filter((k) => /^(pe-ho-so-v1|pe-hoi-nhanh-v1|pe-du-an:|pe-khao-sat-vua-lam|pe-ho-so-chup-v1)/.test(k)));

type Goi = { method: string; path: string; body: unknown };
async function giaApi(page: Page, tra: (path: string, method: string) => { status?: number; body: unknown } | null = () => null) {
  const goi: Goi[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
    const p = new URL(req.url()).pathname;
    if (p !== '/health') goi.push({ method: req.method(), path: p, body: req.method() === 'POST' ? req.postDataJSON() : null });
    const r = tra(p, req.method()) ?? { status: 404, body: {} };
    return route.fulfill({ status: r.status ?? 200, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  return goi;
}

const tieuDe = (page: Page) => page.locator('main h2').first();
const nut = (page: Page, name: string | RegExp) => page.locator('main').getByRole('button', { name, exact: typeof name === 'string' });

async function chamRoiThay(page: Page, bam: () => Promise<unknown>, chu: string | RegExp) {
  await bam();
  await expect(tieuDe(page)).toContainText(chu);
  await expect.poll(() => tieuDe(page).evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), { message: `"${chu}" nằm ngoài màn` }).toBe(true);
}
const cauDangHoi = async (page: Page) => {
  const de = await tieuDe(page).innerText();
  const cau = KHO.find((k) => de.includes(k.de));
  expect(cau, `câu lạ: ${de}`).toBeTruthy();
  return cau!;
};
const khongTran = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), page.url()).toBeLessThanOrEqual(0);

async function lamKhaoSat(page: Page) {
  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  await khongTran(page);

  await chamRoiThay(page, () => nut(page, /^Làm việc với dữ liệu/).click(), 'Việc nào bạn đã tự làm được?');
  for (const b of await page.locator('main button:visible, main a:visible').all()) {
    expect(await b.evaluate((el: HTMLElement) => el.offsetHeight), await b.innerText()).toBeGreaterThanOrEqual(44);
  }
  await nut(page, 'Viết hàm và vòng lặp bằng Python').click();
  await chamRoiThay(page, () => nut(page, 'Tiếp').click(), 'Mỗi tuần bạn học được bao lâu?');
  await page.goBack();
  await expect(tieuDe(page)).toContainText('Việc nào bạn đã tự làm được?');
  await page.goBack();
  await expect(tieuDe(page), 'Quay lại về câu đầu mà ra màn khác').toContainText('Bạn muốn học để làm gì?');
  await expect(nut(page, /^Làm việc với dữ liệu/)).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(nut(page, 'Viết hàm và vòng lặp bằng Python')).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await chamRoiThay(page, () => nut(page, '2 tới 4 giờ').click(), 'Bạn thích chuyện nào nhất?');
  await chamRoiThay(page, () => nut(page, 'Bóng đá').click(), 'Bạn đang học năm mấy?');
  await chamRoiThay(page, () => nut(page, 'Năm nhất').click(), 'Câu 1');

  for (let i = 0; i < 12 && await page.getByLabel('Gõ kết quả').count(); i++) {
    const cau = await cauDangHoi(page);
    const o = page.getByLabel('Gõ kết quả');
    expect(await o.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    await o.fill(cau.dapAn);
    await o.press('Enter');
    const kq = page.locator('main [role="status"]');
    await expect(kq).toContainText('Đúng.');
    const tiep = nut(page, /^(Câu tiếp|Xem kết quả)$/);
    for (const [o2, ten2] of [[kq, 'kết quả'], [tiep, 'nút đi tiếp']] as const) {
      await expect.poll(() => o2.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight + 1), { message: `${ten2} nằm dưới mép màn (${cau.id})` }).toBe(true);
    }
    await khongTran(page);
    await nut(page, /^(Câu tiếp|Xem kết quả)$/).click();
  }
  await expect(page).toHaveURL(/#ket-qua$/);
  const bai = page.getByRole('link', { name: 'Vào bài này' });
  const href = (await bai.getAttribute('href'))!;
  expect(href).toMatch(/^\/lesson\/python_advanced\?lesson=\d+$/);
  expect(href, 'trả lời đúng hết mà vẫn bắt đầu từ bài 1').not.toBe('/lesson/python_advanced?lesson=0');
  await expect(page.locator('main')).toContainText('bài phía trước vẫn nằm trong lộ trình');
  await expect(page.locator('main')).toContainText('Nó có thể sai, và không phải điểm số.');
  await khongTran(page);
  const lyDo = await page.locator('main h2 + p').innerText();
  return { href, lyDo };
}

for (const [ten, viewport] of [['điện thoại', { width: 375, height: 812 }], ['máy tính', { width: 1440, height: 900 }]] as const) {
  test(`${ten}: chọn mục tiêu, trả lời câu ngắn, lá cờ dời, Góc học mở đúng bài đó; không gửi gì lên máy chủ`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport, hasTouch: ten === 'điện thoại', isMobile: ten === 'điện thoại' });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    const goi = await giaApi(page);
    await dangNhapSan(page);
    const { href, lyDo } = await lamKhaoSat(page);

    await page.goto('/');
    const vao = page.locator('.hero');
    await expect(vao.locator('#heroVi')).toHaveText(lyDo);
    await khongTran(page);
    await page.waitForTimeout(600);
    expect(goi.filter((g) => g.method !== 'GET'), 'máy chủ chưa có khảo sát mà trang vẫn gửi câu trả lời đi').toEqual([]);
    expect(goi.map((g) => g.path).filter((p) => !DOC_DUOC.includes(p)), 'lượt đọc ngoài danh sách cho phép').toEqual([]);
    expect(loi).toEqual([]);

    await page.goto('/khao-sat');
    await nut(page, 'Học từ bài 1').click();
    await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
    await nut(page, 'Bắt đầu từ chỗ PE gợi ý').click();
    await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', href);

    await page.getByText('PE biết gì về bạn').click();
    await nut(page, 'Tắt gợi ý').click();
    await page.goto('/');
    await expect(page.locator('#heroTitle')).toHaveText('Bắt đầu học');
    await expect(page.locator('#heroVi')).toBeHidden();
    await ctx.close();
  });
}

test('khách: làm hết khảo sát ngay trong trang, đổi và xoá được; không gọi máy chủ, máy không lưu gì', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const loi: string[] = [];
  page.on('pageerror', (e) => loi.push(e.message));
  const goi = await giaApi(page);
  const { href, lyDo } = await lamKhaoSat(page);
  await page.getByRole('link', { name: 'Về góc học' }).click();
  await expect(page.locator('.hero #heroVi'), 'khách về Góc học thì câu trả lời vừa chọn bị mất').toHaveText(lyDo);
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', href);
  await nut(page, 'Học từ bài 1').click();
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', '/lesson/python_advanced?lesson=0');
  await nut(page, 'Bắt đầu từ chỗ PE gợi ý').click();
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', href);
  expect(await khoaHocConLai(page), 'khách mà máy còn lưu câu trả lời').toEqual([]);
  await page.getByText('PE biết gì về bạn').click();
  await nut(page, 'Xoá câu trả lời').click();
  await nut(page, 'Xoá').click();
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  await page.waitForTimeout(600);
  expect(goi, 'khách làm khảo sát mà có lượt gọi máy chủ').toEqual([]);
  expect(await khoaHocConLai(page)).toEqual([]);
  expect(loi).toEqual([]);
  await ctx.close();
});

test('đổi mục tiêu thì đường học, bài đầu tiên và gợi ý đổi theo; xoá câu trả lời thì máy không còn gì', async ({ page }) => {
  await giaApi(page);
  await dangNhapSan(page);
  await page.goto('/khao-sat');
  await nut(page, /^Làm việc với dữ liệu/).click();
  await expect(tieuDe(page)).toContainText('Việc nào');
  await page.goto('/khao-sat');
  const dau = await page.locator('main').getByRole('link', { name: 'Vào bài này' }).getAttribute('href');
  await page.getByText('PE biết gì về bạn').click();
  await nut(page, 'Sửa mục tiêu').click();
  await nut(page, /SQL|cơ sở dữ liệu/i).first().click();
  await expect(page).toHaveURL(/#ket-qua$/);
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toHaveAttribute('href', /^\/lesson\/database\?lesson=/);
  expect(dau).toBe('/lesson/python_advanced?lesson=0');
  await page.goto('/');
  await expect(page.locator('#heroVi')).toContainText('mục tiêu bạn chọn');

  await page.goto('/khao-sat');
  await page.getByText('PE biết gì về bạn').click();
  await nut(page, 'Xoá câu trả lời').click();
  await nut(page, 'Xoá').click();
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  const [hoSo, hoi] = await page.evaluate(() => ['pe-ho-so-v1:u7', 'pe-hoi-nhanh-v1:u7'].map((k) => localStorage.getItem(k)));
  expect(JSON.parse(hoSo!)).toMatchObject({ khaoSat: null });
  expect(hoi).toBeNull();
});

test('"Để sau" là không hỏi nữa; bàn phím đi hết được một câu', async ({ page }) => {
  await giaApi(page);
  await dangNhapSan(page);
  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toBeVisible();
  await page.getByRole('link', { name: 'Để sau' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(page.locator('#heroKhac')).toHaveAttribute('href', '/khao-sat');
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('pe-ho-so-v1:u7')))!)).toMatchObject({ khaoSat: null });

  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  await nut(page, /^Làm việc với dữ liệu/).focus();
  await page.keyboard.press('Enter');
  await expect(tieuDe(page)).toContainText('Việc nào');
  await expect(tieuDe(page), 'đổi câu mà tiêu điểm nằm lại ở nút đã mất').toBeFocused();
});

test('một bài viết mã chưa chạy đúng: Góc học nói đúng bài đó và có lối học tiếp', async ({ page }) => {
  await giaApi(page);
  await dangNhapSan(page);
  await page.addInitScript(() => {
    localStorage.setItem('pe-ho-so-v1:u7', JSON.stringify({ v: 1, khaoSat: { career_target: 'ai' }, luc: 5 }));
    localStorage.setItem('pe-studio-lesson-v1:-1:machine_learning:2:u7', JSON.stringify({ code: '', submitted: true, done: {}, score: { firstTry: {} } }));
  });
  await page.goto('/');
  await expect(page.locator('#heroTitle')).toHaveText(/^(Ôn lại|Quay lại)$/);
  await expect(page.locator('#heroVi')).toContainText('chưa chạy đúng');
  await expect(page.locator('#heroVi'), 'lời nhắc phải mang mã của đúng lần làm sai').toHaveAttribute('data-vi', 'bai-hoc:machine_learning/ML02/s4-sandbox');
  await expect(page.locator('#heroKhac')).toHaveText(/^Học tiếp: /);
  await expect(page.locator('#heroKhac')).toHaveAttribute('href', /^\/lesson\/\w+\?lesson=\d+$/);
});

test('khách trả lời rồi tạo tài khoản: câu trả lời theo sang, gửi lên máy chủ đúng một lần, không hỏi lại', async ({ page }) => {
  const access = token('lan@dung.vn');
  let daCo: unknown = null;
  const goi = await giaApi(page, (p, m) => {
    if (p.endsWith('/auth/register')) return { body: { ok: true, access, refreshExpiresIn: 3600 } };
    if (p === '/api/survey' && m === 'GET') return { body: { ok: true, survey: daCo, created_at: daCo ? new Date().toISOString() : null } };
    if (p === '/api/me/overview') return { body: { ok: true, enrolled: [] } };
    if (p === '/api/survey') daCo = { career_target: 'du-lieu' };
    return p === '/api/survey' ? { body: { ok: true } } : null;
  });
  await page.goto('/khao-sat');
  await nut(page, /^Làm việc với dữ liệu/).click();
  await expect(tieuDe(page)).toContainText('Việc nào');
  for (let i = 0; i < 8 && !page.url().endsWith('#ket-qua'); i++) await nut(page, 'Bỏ qua câu này').click();
  await expect(page).toHaveURL(/#ket-qua$/);
  expect(await khoaHocConLai(page), 'khách mà máy đã lưu câu trả lời').toEqual([]);
  expect(goi).toEqual([]);
  await page.getByText('PE biết gì về bạn').click();
  await page.locator('main').getByRole('link', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.getByLabel('Họ và tên').fill('Lan');
  await page.getByLabel('Email hoặc số điện thoại').fill('lan@dung.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('matkhau123');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  const gui = () => goi.filter((g) => g.path === '/api/survey' && g.method === 'POST').map((g) => g.body);
  await expect.poll(gui, { message: 'gửi ngay sau khi đăng ký, không đợi mở lại /khao-sat' }).toEqual([{ career_target: 'du-lieu' }]);
  await page.goto('/khao-sat');
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toBeVisible();
  await page.getByText('PE biết gì về bạn').click();
  await expect(page.locator('main')).toContainText('Câu trả lời đã lưu vào tài khoản của bạn.');
  await page.reload();
  await expect(page.getByRole('link', { name: 'Vào bài này' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(gui()).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('pe-ho-so-v1')), 'ngăn khách phải trống sau khi chuyển').toBeNull();
});

test('chạm hai lần liền tay thì chỉ đi một câu; rời đi rồi bấm Quay lại, trang vẫn cuộn được', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await giaApi(page);
  await dangNhapSan(page);
  await page.goto('/khao-sat');
  await expect(tieuDe(page)).toContainText('Bạn muốn học để làm gì?');
  await nut(page, /^Làm việc với dữ liệu/).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cham = () => (document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) as HTMLElement | null)?.closest('button')?.click();
    cham();
    window.setTimeout(cham, 120);
  });
  await page.waitForTimeout(700);
  await expect(tieuDe(page)).toContainText('Việc nào bạn đã tự làm được?');
  await expect(page.locator('main button[aria-pressed="true"]'), 'cú chạm thứ hai chọn giùm một câu trả lời').toHaveCount(0);

  await page.getByRole('link', { name: 'Về góc học' }).click();
  await expect(page.locator('#heroVi')).toBeVisible();
  await page.goBack();
  await expect(tieuDe(page)).toBeVisible();
  const cuon = await page.evaluate(async () => {
    window.scrollTo(0, 0);
    window.scrollTo({ top: 400, behavior: 'instant' });
    await new Promise((xong) => requestAnimationFrame(xong));
    return [window.scrollY, document.documentElement.scrollHeight > window.innerHeight];
  });
  expect(cuon[1] ? cuon[0] : 1, 'CSS của Góc học còn khoá cuộn').toBeGreaterThan(0);
  await ctx.close();
});

test('tài khoản đã có câu trả lời, máy mới, máy chủ chậm: "Để sau" không xoá nó; phiên hết giữa chừng thì nói ra', async ({ page }) => {
  const access = token('lan@dung.vn');
  let mo = () => {};
  const cham = new Promise<void>((xong) => { mo = xong; });
  const goi = await giaApi(page);
  await page.route(`${API}/api/survey`, async (route) => {
    const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'authorization,content-type' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (route.request().method() === 'POST') { goi.push({ method: 'POST', path: '/api/survey', body: route.request().postDataJSON() }); return route.fulfill({ status: 200, headers: cors, json: { ok: true } }); }
    await cham;
    return route.fulfill({ status: 200, headers: cors, json: { ok: true, survey: { career_target: 'ai' }, created_at: '2026-12-01T00:00:00Z' } });
  });
  await page.goto('/khao-sat');
  await page.evaluate((a) => localStorage.setItem('pe_access', a), access);
  await page.reload();
  await page.getByRole('link', { name: 'Để sau' }).click();
  await expect(page.locator('#heroTitle')).toBeVisible();
  mo();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pe-ho-so-v1:u7') ?? '{}').khaoSat?.career_target)).toBe('ai');
  expect(goi.filter((g) => g.path === '/api/survey' && g.method === 'POST'), '"Để sau" ghi đè câu trả lời ở máy chủ').toEqual([]);

  await page.goto('/khao-sat#so-thich');
  await expect(tieuDe(page)).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('pe_access'));
  await page.locator('main button[aria-pressed]').first().click();
  await expect(page.getByRole('heading', { name: 'Phiên đăng nhập đã hết' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập lại' })).toBeVisible();
});
