// Spec mobile responsive (memory-plan/08) — viewport 375×812.
//
// TIÊU CHÍ (DoD): không tràn ngang + nội dung chính hiển thị ở mọi trang.
//
// Chỉ còn các trang KHÔNG cần đăng nhập: trang chủ (lưới khóa học) và trang chi
// tiết từng khóa. Bản trước đo thêm login/register/dashboard/questionaire — các
// trang đó đã gỡ khỏi frontend nên spec đi theo, và nhờ không còn gọi
// `helpers.login()` nên chạy được trong CI mà không cần backend.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { test, expect, Page } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });

type Offender = { sel: string; left: number; right: number };
type Audit = { vw: number; scrollW: number; offenders: Offender[] };

/** Đo tràn ngang: scrollWidth + phần tử visible vượt mép phải/trái viewport
 *  (bỏ qua phần tử nằm trong container tự cuộn ngang hoặc bị ancestor clip). */
async function auditMobile(page: Page): Promise<Audit> {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const offenders: { sel: string; left: number; right: number }[] = [];
    const isClippedOrScrollable = (el: Element): boolean => {
      let node = el.parentElement;
      while (node && node !== document.body) {
        const cs = getComputedStyle(node);
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return true;
        node = node.parentElement;
      }
      return false;
    };
    document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      if (r.right <= vw + 2 && r.left >= -2) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') return;
      if (isClippedOrScrollable(el)) return;
      offenders.push({
        sel:
          el.tagName.toLowerCase() +
          (el.id ? '#' + el.id : '') +
          (typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
            : ''),
        left: Math.round(r.left),
        right: Math.round(r.right),
      });
    });
    return { vw, scrollW: document.documentElement.scrollWidth, offenders: offenders.slice(0, 10) };
  });
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const a = await auditMobile(page);
  expect
    .soft(a.scrollW, `${label}: scrollWidth ${a.scrollW} > viewport ${a.vw}`)
    .toBeLessThanOrEqual(a.vw + 1);
  expect
    .soft(a.offenders, `${label}: phần tử tràn viewport → ${JSON.stringify(a.offenders)}`)
    .toHaveLength(0);
}

type TouchOffender = { sel: string; text: string; width: number; height: number };

/** Đo mọi nút/liên kết đang hiển thị (bỏ sr-only và nội dung trong <details> đóng): mọi đích chạm phải ≥ 44×44px. */
async function auditTouchTargets(page: Page): Promise<TouchOffender[]> {
  return page.evaluate(() => {
    const isSrOnly = (el: Element): boolean => {
      let node: Element | null = el;
      while (node && node.nodeType === 1) {
        const cs = getComputedStyle(node);
        if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return true;
        const r = node.getBoundingClientRect();
        if (cs.overflow === 'hidden' && r.width <= 1 && r.height <= 1) return true;
        node = node.parentElement;
      }
      return false;
    };
    const offenders: { sel: string; text: string; width: number; height: number }[] = [];
    document
      .querySelectorAll<HTMLElement>('a, button, [role="button"], summary, input[type="submit"], input[type="button"]')
      .forEach((el) => {
        if (isSrOnly(el)) return;
        const det = el.closest('details');
        if (det && !det.open && el.tagName.toLowerCase() !== 'summary') return;
        let node: Element | null = el;
        while (node && node.nodeType === 1) {
          const cs = getComputedStyle(node);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
          node = node.parentElement;
        }
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        const width = Math.round(r.width * 10) / 10;
        const height = Math.round(r.height * 10) / 10;
        if (width < 44 || height < 44) {
          offenders.push({
            sel:
              el.tagName.toLowerCase() +
              (el.id ? '#' + el.id : '') +
              (typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : ''),
            text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 40),
            width,
            height,
          });
        }
      });
    return offenders;
  });
}

async function expectTouchTargetsAtLeast44(page: Page, label: string) {
  const offenders = await auditTouchTargets(page);
  expect.soft(offenders, `${label}: nút/liên kết dưới 44×44px → ${JSON.stringify(offenders)}`).toHaveLength(0);
}

// ── Trang chủ + chi tiết khóa học ───────────────────────────────────────────
// Đại diện khóa dùng JS legacy (/courses/db_design) đã đi cùng trang của nó ngày
// 25/11/2026 — đường đó nay chuyển hướng về Tủ sách. Bản trước đo thêm /courses/java (giáo trình dài nhất, 110 bài): java đã rời
// danh mục tĩnh 13/10/2026 nên route động trả 404, đo một trang 404 là đo vô ích.
for (const path of ['/', '/courses/python_advanced', '/bookshelf', '/lo-trinh', '/lo-trinh/backend']) {
  test(`không tràn ngang: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500); // chờ font/script legacy dựng xong nội dung
    await expectNoHorizontalOverflow(page, path);
  });
}

test('trang chủ dẫn vào Tủ sách, đường khoá học cũ chuyển về đó', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const link = page.locator('#courseLink');
  await expect(link).toHaveAttribute('href', '/bookshelf/python');
  // Không còn liên kết nào tới trang khoá học cũ.
  await expect(page.locator('a[href^="/courses/"]')).toHaveCount(0);

  await page.goto('/courses/python_advanced?lesson=19', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/bookshelf\/python\?lesson=19$/);
  // `?lesson=` mở đúng mục lục của chặng chứa bài đó (bài 20 thuộc chặng 2).
  await expect(page.getByRole('link', { name: /Bài 20 · Lấy một phần tử/ })).toBeVisible();

  // `/ide` phải còn một lối vào THẤY ĐƯỢC cho người chưa mở bài nào.
  await page.goto('/bookshelf', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('a[href="/ide"]').first()).toBeVisible();
});

// 28/11/2026: đo ở 390px — 93/127 hoạt ảnh đang chạy nằm ngoài màn mà vẫn bị tính style mỗi khung. Engine tạm dừng
// cái ngoài màn (IntersectionObserver); ca này đòi ĐÚNG hai chiều: ngoài màn không cái nào chạy, trong màn vẫn chạy.
test('điện thoại: hoạt ảnh Góc học ngoài màn tạm dừng, trong màn vẫn chạy', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          let trongChay = 0;
          let ngoaiChay = 0;
          for (const el of document.querySelectorAll('.bulb i, .glowi, .star')) {
            const r = el.getBoundingClientRect();
            const trong = r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && r.width * r.height > 0;
            if (!el.getAnimations().some((a) => a.playState === 'running')) continue;
            if (trong) trongChay++;
            else ngoaiChay++;
          }
          return { coTrong: trongChay > 0, ngoaiChay };
        }),
      { timeout: 30_000 },
    )
    .toEqual({ coTrong: true, ngoaiChay: 0 });
});

// 28/11/2026: Monaco ~1,2 MB, mạng điện thoại chậm dựng xong sau ~14,6 s. Trong lúc đó phải thấy mã và bấm Chạy được.
test('/ide điện thoại: trình soạn thảo còn tải thì đã thấy mã và nút Chạy bấm được', async ({ page }) => {
  let tha!: () => void;
  const cong = new Promise<void>((r) => (tha = r));
  await page.route('**/monaco/**', async (route) => {
    await cong;
    await route.continue();
  });
  await page.goto('/ide', { waitUntil: 'domcontentloaded' });
  const xemTruoc = page.locator('pre[aria-label="Mã đang mở (chỉ đọc)"]');
  await expect(xemTruoc).toContainText('Programming EDU');
  await expect(page.getByRole('button', { name: /Chạy/ }).first()).toBeEnabled();
  tha();
  await expect(page.locator('.monaco-editor .view-lines')).toBeVisible({ timeout: 60_000 });
  await expect(xemTruoc).toHaveCount(0);
});

// 28/11/2026: thêm mục "Đăng nhập" làm thanh trên tràn ở màn hẹp, mục cuối bị chém sau một thanh cuộn không dấu hiệu;
// logo cao 25px, mục 37px. Mọi mục phải nằm trong màn và là đích bấm ≥ 44px.
test('điện thoại: thanh trên không cuộn ngang, mục nào cũng trong màn và cao ≥ 44px', async ({ page }) => {
  await page.goto('/ide', { waitUntil: 'domcontentloaded' });
  const nav = page.locator('header nav');
  await expect(nav.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  expect(await nav.evaluate((n) => n.scrollWidth - n.clientWidth), 'thanh điều hướng phải cuộn ngang').toBeLessThanOrEqual(0);
  for (const a of await page.locator('header a').all()) {
    const { phai, cao, chu } = await a.evaluate((el: HTMLElement) => ({
      phai: el.getBoundingClientRect().right,
      cao: el.offsetHeight,
      chu: (el.textContent || '').trim(),
    }));
    expect(phai, `"${chu}" thò ra ngoài màn`).toBeLessThanOrEqual(375);
    expect(cao, `"${chu}" thấp hơn 44px`).toBeGreaterThanOrEqual(44);
  }
});

// 30/11/2026: bảng "Tùy chỉnh khung cảnh" làm lại (bỏ đoạn "Bản thử nghiệm", thêm nút đóng, hàng ≥ 44px).
test('bảng Tùy chỉnh: trong màn, nút ≥ 44px, mốc giờ sáng lên, đóng bằng nút và Esc', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const bang = page.locator('#demo');
    await page.locator('#demoBtn').click();
    await expect(bang).toBeInViewport({ ratio: 1 });
    await expect(bang).not.toContainText('thử nghiệm');
    for (const b of await bang.locator('button').all()) {
      const cao = await b.evaluate((el: HTMLElement) => el.offsetHeight);
      expect(cao, `"${(await b.innerText()).trim()}" thấp hơn 44px`).toBeGreaterThanOrEqual(44);
    }
    const dem = bang.getByRole('button', { name: 'Đêm' });
    await dem.click();
    await expect(dem).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tReal')).toHaveAttribute('aria-pressed', 'false');
    await bang.getByRole('button', { name: 'Đóng bảng tùy chỉnh' }).click();
    await expect(bang).toBeHidden();
    await page.locator('#demoBtn').click();
    await page.keyboard.press('Escape');
    await expect(bang).toBeHidden();
  }
});

// 01/12/2026 (port quyết định từ `test`): điện thoại xoay ngang từng bị tấm đáy 52% đè hết phòng (667×375), cột phải
// bị cắt ở mép (844×390) và điện thoại Hồ sơ còn 104px bề ngang. Máy tính bảng 1024×768: nút Tùy chỉnh thò ra mép.
for (const [width, height] of [
  [844, 390],
  [667, 375],
  [1024, 768],
]) {
  test(`cảm ứng ${width}×${height}: cột phải nằm trọn trong màn, Hồ sơ rộng, nút ≥ 44px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const nut = page.locator('#demoBtn');
    await expect(nut).toBeInViewport({ ratio: 1, timeout: 10_000 });
    const cot = await page.locator('#side').boundingBox();
    expect(cot!.x + cot!.width, 'cột phải thò ra mép').toBeLessThanOrEqual(width + 0.5);
    if (height <= 500) {
      expect(cot!.x, 'cột phải đè cả phòng (tấm đáy thay vì cột)').toBeGreaterThan(width * 0.4);
    }
    expect(await nut.evaluate((el: HTMLElement) => el.offsetHeight)).toBeGreaterThanOrEqual(44);
    await page.goto('/#phone', { waitUntil: 'domcontentloaded' });
    const man = page.locator('.phone .scr');
    await expect(man).toBeVisible();
    if (height <= 500) {
      await expect.poll(() => man.evaluate((el: HTMLElement) => el.offsetWidth)).toBeGreaterThan(width * 0.6);
    }
    await context.close();
  });
}

// 23/11/2026: cảnh Góc học là DOM do engine.js dựng ở CLIENT, nên HTML thô máy chủ trả cho `/` từng có 0 liên kết,
// 0 tiêu đề, 0 chữ (đo trên bản build) — trình thu thập và trình đọc màn hình chỉ thấy <title>. Ca này đọc HTML THÔ
// (không chạy JS, không hydrate) và đòi khối <nav> có đủ: tên khoá, tên MỌI học phần (lấy từ curricula.json chứ không
// gõ tay), và đúng MỘT liên kết tới một trang mở được — cùng "một cửa" mà ca trên canh cho phần người dùng thấy.
test('trang chủ: HTML thô của máy chủ có điều hướng và chữ, không cần chạy JS', async ({ request }) => {
  const res = await request.get('/');
  expect(res.status()).toBe(200);
  const html = await res.text();
  const nav = html.match(/<nav aria-label="Điều hướng chính"[\s\S]*?<\/nav>/)?.[0];
  expect(nav, 'HTML thô của / không còn khối <nav aria-label="Điều hướng chính">').toBeTruthy();

  const hrefs = [...nav!.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  expect(hrefs).toEqual(['/bookshelf/python']); // một cửa: không /ide, không /lesson/…
  expect((await request.get(hrefs[0])).status(), 'liên kết trong nav dẫn tới trang không mở được').toBe(200);

  const curricula = JSON.parse(
    readFileSync(join(__dirname, '..', 'src', 'lib', 'curricula.json'), 'utf8'),
  ) as { CURRICULA: { python_advanced: { modules: { title: string }[] } } };
  const modules = curricula.CURRICULA.python_advanced.modules;
  expect(modules.length).toBeGreaterThan(0);
  for (const m of modules) expect(nav, `thiếu học phần "${m.title}" trong nav SSR`).toContain(m.title);
});

// Issue #3: Mọi nút bấm và liên kết nhìn thấy được trên 5 trang trọng tâm phải đạt ≥ 44×44px
// và không tràn ngang ở 360×640, 375×812 và 768×1024.
for (const [width, height] of [
  [360, 640],
  [375, 812],
  [768, 1024],
]) {
  test(`vùng chạm ≥ 44px và không tràn ngang (${width}×${height}): 5 trang trọng tâm`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: width < 768,
    });
    const page = await context.newPage();

    // 1. Trang chủ `/`: kiểm cả màn mở đầu ("Bỏ qua mở đầu") lẫn sau khi bỏ qua.
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#skip')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(400);
    await expectNoHorizontalOverflow(page, `/ (${width}×${height} mở đầu)`);
    await expectTouchTargetsAtLeast44(page, `/ (${width}×${height} mở đầu)`);
    await page.locator('#skip').click({ force: true });
    await page.waitForTimeout(500);
    await expectNoHorizontalOverflow(page, `/ (${width}×${height} sau mở đầu)`);
    await expectTouchTargetsAtLeast44(page, `/ (${width}×${height} sau mở đầu)`);

    // 2. Quán Mây `/quan-may`: kiểm trạng thái đầu, sau khi bấm "Vào quán →" (hiện nút "Đổi") và mở details.why.
    await page.goto('/quan-may', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#bar .eps a').first()).toBeVisible({ timeout: 10_000 });
    await expectNoHorizontalOverflow(page, `/quan-may (${width}×${height})`);
    await expectTouchTargetsAtLeast44(page, `/quan-may (${width}×${height})`);
    const vaoQuan = page.getByRole('button', { name: /Vào quán/ });
    if ((await vaoQuan.count()) > 0 && (await vaoQuan.isVisible())) {
      await vaoQuan.click();
      await page.waitForTimeout(200);
      await expectTouchTargetsAtLeast44(page, `/quan-may (${width}×${height} sau Vào quán)`);
    }
    const whySummary = page.locator('details.why summary');
    if ((await whySummary.count()) > 0) {
      await whySummary.click();
      await page.waitForTimeout(200);
      await expectTouchTargetsAtLeast44(page, `/quan-may (${width}×${height} details.why)`);
    }

    // 3. `/lo-trinh`, `/bookshelf/python`, `/login`
    for (const path of ['/lo-trinh', '/bookshelf/python', '/login']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await expectNoHorizontalOverflow(page, `${path} (${width}×${height})`);
      await expectTouchTargetsAtLeast44(page, `${path} (${width}×${height})`);
    }

    await context.close();
  });
}
