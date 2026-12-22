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
  await expect(page.getByRole('link', { name: /Bài 20 · Lấy một phần tử/ })).toBeInViewport();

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

// 28/11/2026: Monaco ~1,2 MB, mạng chậm dựng xong sau ~14,6 s. Trong lúc đó phải thấy mã và bấm Chạy được.
// Màn cảm ứng không dùng Monaco nữa: xem `sach-va-go-ma.spec.ts`.
test('/ide cửa sổ hẹp dùng chuột: trình soạn thảo còn tải thì đã thấy mã và nút Chạy bấm được', async ({ page }) => {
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
// và không tràn ngang ở 360×640, 375×812, 768×1024 và 844×390 (xoay ngang).
for (const [width, height] of [
  [360, 640],
  [375, 812],
  [768, 1024],
  [844, 390],
]) {
  test(`vùng chạm ≥ 44px và không tràn ngang (${width}×${height}): 5 trang trọng tâm`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: width < 768 || height <= 500,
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

    // 2. Quán Mây `/quan-may` & `/quan-may#case-c`: đủ 13 ô trong màn, ô C nằm trong màn và chạm trúng.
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

    await page.goto('/quan-may#case-c', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#bar .eps a.on')).toBeVisible({ timeout: 10_000 });
    const epsCheck = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const items = [...document.querySelectorAll<HTMLAnchorElement>('#bar .eps a')];
      const clipped = items
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { text: (el.textContent || '').trim(), left: Math.round(r.left), right: Math.round(r.right) };
        })
        .filter((x) => x.left < -1 || x.right > vw + 1);
      const active = document.querySelector<HTMLAnchorElement>('#bar .eps a.on');
      const ar = active ? active.getBoundingClientRect() : null;
      const hitAtCenter =
        ar && ar.left >= 0 && ar.right <= vw && ar.top >= 0 && ar.bottom <= vh
          ? document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2)?.closest('a') === active
          : false;
      return { count: items.length, clipped, activeText: active?.textContent?.trim() ?? '', hitAtCenter };
    });
    expect(epsCheck.count, 'phải đủ 13 ô tập/vụ').toBe(13);
    expect(epsCheck.clipped, `/quan-may#case-c (${width}×${height}): có ô bị cắt khỏi màn`).toEqual([]);
    expect(epsCheck.activeText).toBe('C');
    expect(epsCheck.hitAtCenter, `/quan-may#case-c (${width}×${height}): ô C không chạm trúng`).toBe(true);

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

// Phản hồi PR #52: đo điểm chạm thật bằng `elementFromPoint` để bắt vùng chạm đè nhau ở giấy nhớ (kể cả xoay ngang/tablet)
// và ở các đồ vật tiền cảnh (Cuốn sổ, Laptop, Cốc, Loa, Điện thoại), đồng thời kiểm chữ giấy nhớ không bị cắt mép trái.
test('điểm chạm thật (elementFromPoint): giấy nhớ và đồ vật không giành chạm lẫn nhau', async ({ browser }) => {
  const configs: Array<[number, number, boolean]> = [
    [375, 812, true],
    [844, 390, true],
    [1024, 768, true],
    [1440, 900, false],
  ];
  for (const [width, height, hasTouch] of configs) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch,
      isMobile: hasTouch && (width < 768 || height <= 500),
    });
    const page = await context.newPage();
    await page.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app:not(.intro)', { timeout: 10_000 });
    await page.waitForFunction(() => document.querySelectorAll('#notes .snote').length >= 2, { timeout: 10_000 });
    await page.waitForTimeout(400);

    const audit = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const noteErrors: string[] = [];
      const notes = [...document.querySelectorAll<HTMLButtonElement>('#notes .snote')];
      for (const note of notes) {
        const cs = getComputedStyle(note);
        if (Math.abs(parseFloat(cs.paddingLeft) - 8) > 0.5) {
          noteErrors.push(`${note.getAttribute('aria-label')}: paddingLeft=${cs.paddingLeft} (mất đệm chữ gốc 8px)`);
        }
        const r = note.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (cx >= 0 && cx <= vw && cy >= 0 && cy <= vh) {
          const hit = document.elementFromPoint(cx, cy)?.closest('.snote');
          if (hit !== note) {
            noteErrors.push(
              `${note.getAttribute('aria-label')}: chạm tâm mở nhầm ${hit?.getAttribute('aria-label') ?? 'null'}`,
            );
          }
        }
      }

      const blockers = ['#side', '#profile', '#hint', '#notes']
        .map((s) => document.querySelector<HTMLElement>(s))
        .filter((el): el is HTMLElement => Boolean(el && getComputedStyle(el).display !== 'none'))
        .map((el) => el.getBoundingClientRect());
      const inBlocker = (x: number, y: number) =>
        blockers.some((b) => x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1);
      const ptInPoly = (x: number, y: number, pts: [number, number][]) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i];
          const [xj, yj] = pts[j];
          if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
      };

      const targets = ['Cuốn sổ', 'Laptop', 'Cốc cà phê', 'Loa', 'Điện thoại'];
      const stolen: string[] = [];
      const hotHit = document.querySelector<SVGSVGElement>('#hotHit');
      const ctm = hotHit?.getScreenCTM();
      for (const g of document.querySelectorAll<SVGGElement>('#hotHit g.o')) {
        const label = g.getAttribute('aria-label') || '';
        if (!targets.some((t) => label.startsWith(t)) || !ctm) continue;
        for (const poly of g.querySelectorAll<SVGPolygonElement>('polygon')) {
          const pts: [number, number][] = [];
          for (let i = 0; i < poly.points.numberOfItems; i++) {
            const p = poly.points.getItem(i).matrixTransform(ctm);
            pts.push([p.x, p.y]);
          }
          const xs = pts.map((p) => p[0]);
          const ys = pts.map((p) => p[1]);
          const x0 = Math.max(1, Math.min(...xs));
          const x1 = Math.min(vw - 1, Math.max(...xs));
          const y0 = Math.max(1, Math.min(...ys));
          const y1 = Math.min(vh - 1, Math.max(...ys));
          for (let i = 1; i <= 6; i++) {
            for (let j = 1; j <= 6; j++) {
              const x = x0 + ((x1 - x0) * i) / 7;
              const y = y0 + ((y1 - y0) * j) / 7;
              if (!ptInPoly(x, y, pts) || inBlocker(x, y)) continue;
              const hit = document.elementFromPoint(x, y);
              const hitGroup = hit?.closest('#hotHit g.o');
              const hitPad = hit?.closest('#hotPad rect');
              if (hitGroup !== g) {
                stolen.push(
                  `${label} tại (${Math.round(x)},${Math.round(y)}) → trúng ${
                    hitGroup?.getAttribute('aria-label') ?? hitPad?.getAttribute('data-for') ?? hit?.tagName
                  }`,
                );
              }
            }
          }
        }
      }
      return { noteCount: notes.length, noteErrors, stolen };
    });

    expect(audit.noteCount).toBeGreaterThanOrEqual(2);
    expect(audit.noteErrors, `(${width}×${height}) lỗi giấy nhớ`).toEqual([]);
    expect(audit.stolen, `(${width}×${height}) đồ vật bị giành điểm chạm`).toEqual([]);
    await context.close();
  }
});

// Issue #4: điện thoại dọc phải DÙNG được máy tính. Trước đây khung chỉ 335×201, kèm dòng "hãy xoay ngang".
test('/may-tinh 375×812: máy tính ăn hết màn, mở được Sổ Học, Bàn thí nghiệm, Đấu trường', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await context.route(/\/(api|auth)\//, (r) => r.abort()); // không cần backend, và không được tạo khách
  const page = await context.newPage();
  const loi: string[] = [];
  page.on('pageerror', (e) => loi.push(e.message));
  await page.goto('/may-tinh');

  const khung = (await page.locator('iframe[title="Máy tính Góc học"]').boundingBox())!;
  expect(khung.width, 'bề ngang máy tính').toBeGreaterThanOrEqual(340);
  expect(khung.height, 'chiều cao máy tính').toBeGreaterThanOrEqual(680);
  const ve = page.getByRole('link', { name: 'Góc học' });
  expect((await ve.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await ve.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Be Vietnam Pro');
  const le = await page.evaluate(() => [getComputedStyle(document.body).marginTop, document.documentElement.scrollHeight - innerHeight]);
  expect(le, 'viền trắng quanh trang / cuộn dọc thừa').toEqual(['0px', 0]);
  await expectNoHorizontalOverflow(page, '/may-tinh');

  const may = page.frameLocator('iframe[title="Máy tính Góc học"]');
  for (const [app, ten] of [['learn', 'Sổ Học'], ['project', 'Bàn thí nghiệm']]) {
    await may.locator(`.ic[data-app="${app}"]`).tap();
    const cuaSo = may.locator(`section.win[aria-label="${ten}"]`);
    await expect(cuaSo).toBeVisible();
    await cuaSo.getByRole('button', { name: 'Đóng' }).tap();
    await expect(cuaSo).toHaveCount(0);
  }
  await may.locator('.ic[data-app="arena"]').tap();
  await expect(page.locator('iframe[title="Đấu trường"]')).toBeVisible({ timeout: 20_000 });
  expect(loi).toEqual([]);
  await context.close();
});

// #11: tiết kiệm dữ liệu thì không tự tải Python. Lượt tắt là đối chứng, để "0 request" không phải "chưa kịp".
test('mini project điện thoại: bật Save-Data thì không tự tải Python, tắt thì tải trước', async ({ browser }) => {
  const dem = async (saveData: boolean) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await ctx.addInitScript((v) => Object.defineProperty(navigator, 'connection', { value: { saveData: v, effectiveType: '4g' } }), saveData);
    let n = 0;
    ctx.on('request', (r) => { if (r.url().includes('/pyodide/')) n += 1; });
    const page = await ctx.newPage();
    await page.goto('/du-an/bao-cao-doanh-thu');
    await expect(page.getByRole('button', { name: /Chạy và chấm/ })).toBeVisible();
    await page.waitForTimeout(3000);
    await ctx.close();
    return n;
  };
  expect(await dem(false)).toBeGreaterThan(0);
  expect(await dem(true)).toBe(0);
});

// #11: bấm Chạy giữa lúc đang tải trước thì dùng tiếp worker đó (wasm chỉ xin MỘT lần) và thấy thanh tiến trình.
test('mini project điện thoại: Chạy giữa lúc tải trước hiện tiến trình, không tải lại từ đầu', async ({ page, context }) => {
  test.setTimeout(150_000);
  let wasm = 0;
  let tha!: () => void;
  const cong = new Promise<void>((r) => (tha = r));
  await context.route('**/pyodide.asm.wasm', async (route) => {
    wasm += 1;
    await cong;
    await route.continue();
  });
  await page.goto('/du-an/bao-cao-doanh-thu');
  await expect.poll(() => wasm).toBe(1);
  await page.getByRole('button', { name: /Chạy và chấm/ }).click();
  const thanh = page.getByRole('progressbar', { name: 'Tiến độ tải Python' });
  await expect(thanh).toBeVisible();
  // Thanh nổi không được đè điều hướng: người học phải rời trang được trong lúc chờ.
  const hop = (await thanh.locator('..').boundingBox())!;
  const nav = (await page.getByRole('link', { name: 'Góc học' }).first().boundingBox())!;
  expect(hop.y).toBeGreaterThanOrEqual(nav.y + nav.height);
  tha();
  await expect(page.getByRole('region', { name: 'Kết quả chấm' })).toBeVisible({ timeout: 120_000 });
  await expect(thanh).toHaveCount(0);
  expect(wasm).toBe(1);
});

// 08/12/2026 (#60, cổng đợt 2): selector đợt 1 của "Đài thiên văn" khớp `[data-tv-surface=""]`. JSX viết trần thuộc
// tính thì React dựng ra "true" và theme tắt IM LẶNG trên màn đó — chỉ DOM đã dựng mới nói được. Kèm cổng: đã chọn
// theme mà chưa mở `/?tv-thu=1` thì <html> không có `data-tv-dot`.
test('giao diện: năm màn đợt 1 có data-tv-surface="" và nhận theme; cổng đợt 2 chỉ mở bằng ?tv-thu=1', async ({ page, context }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pe-giao-dien', 'thien-van');
    sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1');
  });
  await page.route('http://localhost:5000/**', (r) => r.abort());
  // Bài hỏng cố ý: màn đọc ném khi dựng, ra error.tsx.
  await page.route('**/static/courses/database/lessons/2.json', (r) =>
    r.fulfill({ json: { title: 'Bài hỏng cố ý', contentJson: { step_1: { read: [[{ type: 'table' }]] } } } }),
  );
  const cong = () => page.locator('html').getAttribute('data-tv-dot');
  const h1 = () => page.getByRole('heading', { level: 1 }).first();
  // [đường, phần tử báo màn đã dựng, biến chỉ có khi CSS của theme khớp được màn đó]
  for (const [duong, san, bien, giaTri] of [
    ['/', () => page.locator('#app'), '--ground', '#15100B'],
    ['/lesson/database?lesson=0', () => page.locator('[data-cta="primary"]'), '--tv-brass', '#8A6D1E'],
    ['/ide', () => page.locator('header nav'), '--tv-brass', '#8A6D1E'],
    ['/khong-co-trang-nay', h1, '--tv-brass', '#8A6D1E'],
    ['/lesson/database?lesson=1', () => page.getByRole('heading', { name: 'Trang này vừa gặp lỗi' }), '--tv-brass', '#8A6D1E'],
  ] as const) {
    await page.goto(duong, { waitUntil: 'domcontentloaded' });
    await expect(san(), duong).toBeVisible({ timeout: 30_000 });
    const be = page.locator('[data-tv-surface]');
    await expect(be, duong).toHaveCount(1);
    expect(await be.getAttribute('data-tv-surface'), duong).toBe('');
    // chữ thường: CSS đi qua bundler (scene-thien-van.css) bị bộ nén đổi mã màu thành chữ thường
    await expect
      .poll(() => page.evaluate((b) => getComputedStyle(document.documentElement).getPropertyValue(b).trim().toLowerCase(), bien), { message: duong })
      .toBe(giaTri.toLowerCase());
    expect(await cong(), `${duong}: cổng đợt 2 phải đóng`).toBeNull();
  }

  const xemTruoc = async () => (await context.cookies()).find((c) => c.name === 'pe-tv-thu')?.value;
  // `?tv-thu` đổi cookie ở "/" thì trang tự chuyển sang "/" lần nữa để máy chủ chọn lại phòng: đợi lượt đó.
  const doiCong = async (gia: '0' | '1') => {
    await page.goto(`/?tv-thu=${gia}`, { waitUntil: 'commit' });
    await page.waitForURL((u) => u.search === '', { waitUntil: 'domcontentloaded' });
  };
  await doiCong('1');
  expect([await cong(), await xemTruoc()]).toEqual(['2', '1']);
  await page.goto('/ide');
  expect(await cong(), 'cookie giữ cổng mở ở trang sau').toBe('2');
  await doiCong('0');
  expect([await cong(), await xemTruoc()]).toEqual([null, undefined]);
});

// Issue #49: /, /lo-trinh và trang bài học dùng phông tự lưu trữ, 0 lượt gọi Google Fonts.
test('phông chữ tự lưu trữ (#49): 0 lượt gọi Google Fonts trên /, /lo-trinh và bài học', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1'));
  await context.route('http://localhost:5000/**', (r) => r.abort());
  const cases = [
    ['/', () => (p: import('@playwright/test').Page) => p.locator('#app'), null],
    ['/lo-trinh', () => (p: import('@playwright/test').Page) => p.getByRole('heading', { level: 1 }), '/static/fonts/patrick-hand/'],
    ['/lesson/database?lesson=0', () => (p: import('@playwright/test').Page) => p.locator('[data-cta="primary"]'), '/static/fonts/montserrat/'],
  ] as const;

  for (const [path, readyLoc, expectedDir] of cases) {
    const page = await context.newPage();
    const googleReqs: string[] = [];
    const ok200: string[] = [];
    page.on('request', (req) => {
      const u = req.url();
      if (u.includes('fonts.googleapis.com') || u.includes('fonts.gstatic.com')) googleReqs.push(u);
    });
    page.on('response', (res) => {
      if (res.status() === 200) ok200.push(res.url());
    });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(readyLoc()(page), path).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => ok200.some((u) => u.includes('/static/css/edu-fonts.css')), { message: `${path}: thiếu edu-fonts.css` }).toBe(true);
    if (expectedDir) {
      await expect
        .poll(() => ok200.some((u) => u.includes(expectedDir) && u.endsWith('.woff2')), { message: `${path}: thiếu .woff2 ở ${expectedDir}` })
        .toBe(true);
    }
    expect(googleReqs, `${path}: không được gọi tới Google Fonts`).toEqual([]);
    await page.close();
  }
  await context.close();
});

// Issue #33: /lo-trinh và /lo-trinh/backend chỉ được hiện đúng một thanh điều hướng trên cùng (không bóng đôi).
test('lộ trình: /lo-trinh và /lo-trinh/backend chỉ có đúng một thanh điều hướng trên cùng', async ({ browser }) => {
  for (const [width, height] of [
    [375, 812],
    [1440, 900],
  ]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    for (const path of ['/lo-trinh', '/lo-trinh/backend']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const navs = page.locator('nav[aria-label="Các khu trong phòng"]');
      await expect(navs.first()).toBeVisible({ timeout: 10_000 });
      await expect(navs, `${path} (${width}×${height}): phải có đúng 1 nav "Các khu trong phòng"`).toHaveCount(1);
      await expect(
        page.locator('header:has(nav[aria-label="Các khu trong phòng"])'),
        `${path} (${width}×${height}): phải có đúng 1 header topBar`,
      ).toHaveCount(1);
    }
    await context.close();
  }
});
