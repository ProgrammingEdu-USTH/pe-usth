// Thẻ hồ sơ ở góc trái trên của Góc học (`/`) — chỉ hiện khi ĐÃ ĐĂNG NHẬP tài khoản thật.
//
// VÌ SAO CÓ SPEC NÀY. Người dùng báo: chưa đăng nhập mà góc trên đã in tên (gõ ở khảo sát) + "0 XP · đã
// xong 0/179 bài" như một hồ sơ thật. Cảnh trước đây chỉ biết "có phiên hay không", mà phiên KHÁCH
// (@guest.local, tự tạo khi mở bài học) cũng là "có phiên". Nay StudyRoom đọc email ở /api/user
// (classifyOnboardingViewer) → RoomUser.account, và engine.js đặt #app.khach khi chưa đăng nhập: thẻ thành
// nút Đăng nhập, ba ô số cá nhân (bài xong · XP · huy hiệu) ẩn.
//
// KHÔNG CHẠM DB DÙNG CHUNG: mọi request tới cổng 5000 do spec trả lời (page.route), phiên là chuỗi giả
// trong localStorage. Trình duyệt: PW_CHANNEL=chrome nếu máy không có bản Chromium của Playwright.
import { test, expect, BrowserContext } from '@playwright/test';

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

type Nguoi = { email: string; name: string };
const KHACH: Nguoi = { email: 'guest_0f0e9a7c-1111-4222-8333-944455556666@guest.local', name: 'Khách' };
const THAT: Nguoi = { email: 'son@example.vn', name: 'Hà Thái Sơn' };

async function giaMayChu(context: BrowserContext, ai: Nguoi | null) {
  await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):5000\//, async (r) => {
    const p = new URL(r.request().url()).pathname;
    const json = (body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (!ai) return r.abort('connectionrefused');
    if (p.endsWith('/api/user')) return json({ id: 42, name: ai.name, email: ai.email, role: 'student' });
    if (p.endsWith('/api/stats')) return json({ xp: 120 });
    if (p.endsWith('/api/enrolled')) return json({ enrolled: [{ course_id: 'python_advanced', completedLessonNumbers: [1, 2, 3] }] });
    if (p.endsWith('/api/achievements')) return json({ achievements: [] });
    if (p.endsWith('/api/leaderboard')) return json({ entries: [] });
    return json({});
  });
  if (ai) {
    // phiên giả: hasStoredSession() chỉ cần pe_access khác rỗng; mọi lời gọi đi qua page.route ở trên
    await context.addInitScript(() => { try { localStorage.setItem('pe_access', 'gia.gia.gia'); } catch { /* */ } });
  }
  // tên gõ ở khảo sát (TEN.doc) — chính thứ từng lộ ra khi chưa đăng nhập
  await context.addInitScript(() => {
    try { localStorage.setItem('pe_goc_hoc_ten', 'Hà Thái Sơn'); } catch { /* */ }
  });
}

const doThe = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const p = document.querySelector<HTMLElement>('#profile')!;
  const thay = (el: Element | null) => !!el && getComputedStyle(el).display !== 'none' && (el as HTMLElement).offsetWidth > 0;
  return {
    khach: document.getElementById('app')!.classList.contains('khach'),
    chu: p.innerText.replace(/\s+/g, ' ').trim(),
    aria: p.getAttribute('aria-label'),
    cao: p.offsetHeight,
    oSo: ['dn', 'xpp', 'bd'].map((c) => thay(document.querySelector(`#side .pill.${c}`))),
  };
});

test.describe('Góc học · thẻ hồ sơ chỉ khi đã đăng nhập', () => {
  for (const [ten, ai] of [['khách vãng lai (chưa có phiên)', null], ['phiên KHÁCH @guest.local', KHACH]] as Array<[string, Nguoi | null]>) {
    test(`${ten}: không in tên / XP / số bài; thẻ là nút Đăng nhập dẫn tới /login`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await giaMayChu(context, ai);
      const page = await context.newPage();
      // khách vẫn CÓ phiên: đợi /api/user về rồi mới đo — thẻ không được đổi sang hồ sơ khi số tới
      const veUser = ai ? page.waitForResponse((r) => r.url().endsWith('/api/user')) : null;
      await page.goto('/');
      await expect(page.locator('#profile')).toHaveAttribute('aria-label', 'Đăng nhập', { timeout: 20_000 });
      if (veUser) await veUser;
      await page.waitForTimeout(500);
      const d = await doThe(page);
      expect(d.khach).toBe(true);
      expect(d.chu).toContain('Đăng nhập');
      expect(d.chu).not.toContain('Hà Thái Sơn');
      expect(d.chu).not.toMatch(/XP|bài/);
      expect(d.oSo, 'ô bài xong · XP · huy hiệu').toEqual([false, false, false]);
      expect(d.cao).toBeGreaterThanOrEqual(44);
      await page.locator('#profile').click();
      await expect(page).toHaveURL(/\/login$/);
      await context.close();
    });
  }

  test('đã đăng nhập tài khoản thật: thẻ hồ sơ hiện tên + XP + số bài', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await giaMayChu(context, THAT);
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('#profile')).toHaveAttribute('aria-label', 'Mở hồ sơ trên điện thoại', { timeout: 20_000 });
    const d = await doThe(page);
    expect(d.khach).toBe(false);
    expect(d.chu).toContain('Hà Thái Sơn');
    expect(d.chu).toMatch(/120 XP · đã xong \d+\/\d+ bài/);
    expect(d.oSo).toEqual([true, true, true]);
    await context.close();
  });

  // Lỗi người dùng báo 30/11: đăng nhập xong về Góc học mà góc trên vẫn là nút Đăng nhập. /login khi ấy là bản xem
  // trước — không gọi máy chủ, không lưu phiên. Ca này đi trọn đường: thẻ Đăng nhập → /login → gửi form → về / →
  // thẻ hồ sơ của tài khoản thật.
  test('bấm thẻ Đăng nhập → /login → đăng nhập ĐÚNG → về Góc học thấy thẻ hồ sơ, không còn nút Đăng nhập', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const ACCESS = `${b64({ alg: 'HS256' })}.${b64({ sub: 42, email: THAT.email })}.chu-ky`;
    const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
    const login: unknown[] = [];
    await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):5000\//, async (r) => {
      const req = r.request();
      const p = new URL(req.url()).pathname;
      if (req.method() === 'OPTIONS') {
        return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' } });
      }
      const json = (body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
      if (p === '/auth/login') { login.push(req.postDataJSON()); return json({ ok: true, access: ACCESS, refreshExpiresIn: 3600 }); }
      const auth = await req.headerValue('authorization');
      if (auth !== `Bearer ${ACCESS}`) return json({ error: { message: 'Unauthorized' } }, 401);
      if (p.endsWith('/api/user')) return json({ id: 42, name: THAT.name, email: THAT.email, role: 'student' });
      if (p.endsWith('/api/stats')) return json({ xp: 120 });
      if (p.endsWith('/api/enrolled')) return json({ enrolled: [] });
      if (p.endsWith('/api/achievements')) return json({ achievements: [] });
      if (p.endsWith('/api/leaderboard')) return json({ entries: [] });
      return json({ ok: true });
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('#profile')).toHaveAttribute('aria-label', 'Đăng nhập', { timeout: 20_000 });
    await page.locator('#profile').click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel('Email hoặc số điện thoại').fill(THAT.email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau-thu-123');
    await page.locator('form button[type=submit]').click();
    await expect(page).toHaveURL('http://localhost:3000/', { timeout: 20_000 });
    expect(login).toEqual([{ email: THAT.email, password: 'matkhau-thu-123' }]);
    await expect(page.locator('#profile')).toHaveAttribute('aria-label', 'Mở hồ sơ trên điện thoại', { timeout: 20_000 });
    const d = await doThe(page);
    expect(d.khach).toBe(false);
    expect(d.chu).toContain(THAT.name);
    expect(d.chu).not.toContain('Đăng nhập');
    await context.close();
  });
});
