import { expect, test, type Page } from '@playwright/test';

const PHIEN = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';
test.use({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:3000', localStorage: [{ name: 'pe-da-chao', value: '1' }, { name: 'pe_access', value: PHIEN }] }] } });

async function moMan(page: Page, id: string, luot: object, thiet: Record<string, string> = {}) {
  await page.goto('/quan-may');
  await page.evaluate(([i, l, t]) => {
    localStorage.setItem('quanmay.runs.v1:u1', JSON.stringify({ [i as string]: l }));
    localStorage.setItem('quanmay.v1:u1', JSON.stringify({ lang: 'vi', done: {}, fx: {} }));
    for (const [k, v] of Object.entries(t)) localStorage.setItem(k, v);
    Storage.prototype.setItem = () => {};
  }, [id, luot, thiet] as const);
  await page.goto('about:blank');
  await page.goto(`/quan-may#${id}`);
}

const cao = (page: Page, sel: string) => page.locator(sel).evaluate((x) => x.getBoundingClientRect().height);

test('điện thoại 390×844: thanh trên một hàng; cảnh, lời thoại và nút Tiếp cùng nằm trong một màn', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/quan-may#ep1');
  await expect(page.locator('.stage .scene-wrap')).toBeVisible();
  expect(await cao(page, '#bar')).toBeLessThanOrEqual(60);
  const o = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return { canh: r('.stage').top, canhDuoi: r('.stage').bottom, thoai: r('.talk').bottom, nutTren: r('.acts').top, nutDuoi: r('.acts').bottom, tran: document.documentElement.scrollWidth - innerWidth };
  });
  expect(o.canh).toBeLessThan(320);
  expect(o.canhDuoi).toBeLessThanOrEqual(o.nutTren);
  expect(o.thoai).toBeLessThanOrEqual(o.nutTren);
  expect(o.nutDuoi).toBeLessThanOrEqual(844);
  expect(o.tran).toBeLessThanOrEqual(0);
  for (const sel of ['.mo-ngan', '#bar .brand', '.phases li:first-child button']) expect(await cao(page, sel), sel).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 390, height: 664 });
  const thap = await page.evaluate(() => ({ thoai: document.querySelector('.talk')!.getBoundingClientRect().bottom, nut: document.querySelector('.acts')!.getBoundingClientRect().top }));
  expect(thap.thoai, 'lời thoại khi thanh địa chỉ đang hiện').toBeLessThanOrEqual(thap.nut);

  for (const [width, height] of [[390, 844], [390, 664], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await moMan(page, 'ep5', { phase: 'intro', beat: 99 });
    await expect(page.locator('.guess-list > *')).toHaveCount(3);
    const doan = await page.evaluate(() => ({ cuoi: document.querySelector('.guess-list > :last-child')!.getBoundingClientRect().bottom, nut: document.querySelector('.acts')!.getBoundingClientRect().top }));
    expect(doan.cuoi, `phương án thứ ba ở ${width}×${height}`).toBeLessThanOrEqual(doan.nut);
  }
});

test('điện thoại: chữ trong hình đọc được, bảng và thang điểm không bị cắt hay sập', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const doan = Array.from({ length: 21 }, (_, i) => 5 + i * 0.9);
  const man: [string, object, string][] = [
    ['ep6', { phase: 'intro', beat: 0 }, '.stage .iso-pill text'],
    ['ep4', { phase: 'play', guess: doan, revealed: true, two: true }, '.stage .chart text'],
    ['ep9', { phase: 'play', level: 1, one: true }, '.stage svg text'],
    ['ep6', { phase: 'play', level: 1 }, '.stage svg text'],
  ];
  for (const [id, luot, sel] of man) {
    await moMan(page, id, luot);
    await expect(page.locator(sel).first()).toBeAttached();
    const nho = () => page.locator(sel).evaluateAll((xs) => Math.min(...xs.filter((x) => x.textContent!.trim()).map((x) => {
      const m = (x as SVGTextElement).getScreenCTM()!;
      return parseFloat(getComputedStyle(x).fontSize) * Math.hypot(m.c, m.d);
    })));
    await expect.poll(nho, { message: `${id} ${sel}` }).toBeGreaterThanOrEqual(12);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${id} tràn ngang`).toBeLessThanOrEqual(0);
  }
  await moMan(page, 'ep3', { phase: 'play' });
  const thua = await page.locator('.stage').evaluate((the) => Math.max(...[...the.querySelectorAll('.tr > *')].map((x) => x.getBoundingClientRect().right)) - the.getBoundingClientRect().right);
  expect(thua).toBeLessThanOrEqual(0);
  await moMan(page, 'ep4', { phase: 'play', guess: doan.map((x) => x + 4.4), revealed: true });
  await expect(page.locator('.stage .chart .note')).toHaveCSS('paint-order', 'stroke');
  const mep = await page.locator('.stage .chart .end').evaluateAll((xs) => Math.max(...xs.map((x) => { const b = (x as SVGTextElement).getBBox(); return b.x + b.width; })));
  expect(mep, 'mép phải của nhãn trên khung rộng 340').toBeLessThanOrEqual(336);
  await moMan(page, 'ep3', { phase: 'debrief' }, { 'quanmay.v1:u1': JSON.stringify({ lang: 'vi', done: { ep3: true }, base: { ep3: 3 }, stars: { ep3: 2 }, fx: {} }) });
  await expect(page.locator('.acts .btn')).toHaveCount(3);
  expect(await cao(page, '.acts')).toBeLessThanOrEqual(140);
  await moMan(page, 'ep10', { phase: 'play', picks: [0, 1] });
  const thang = await page.locator('.stage .meter .mbar').evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map((r) => [Math.round(r.width), Math.round(r.height)]));
  expect(thang).toHaveLength(3);
  for (const [rong, day] of thang) { expect(rong).toBeGreaterThan(120); expect(day).toBeGreaterThan(8); }
});

test('nút tạm dừng: mọi hoạt ảnh chạy mãi đứng lại và vẫn đứng sau khi tải lại, ngăn kéo vẫn mở được; giảm chuyển động thì không có nút', async ({ page, context, baseURL }) => {
  const mai = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect!.getTiming().iterations === Infinity).map((a) => a.playState));
  for (const dem of [false, true]) {
    await context.clearCookies();
    if (dem) await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: baseURL! }]);
    await page.goto('/quan-may');
    await page.evaluate(([d, phien]) => { localStorage.clear(); localStorage.setItem('pe_access', phien as string); if (d) localStorage.setItem('pe-giao-dien', 'thien-van'); }, [dem, PHIEN] as const);
    await page.goto('about:blank');
    await page.goto('/quan-may#ep2');
    const nut = page.getByRole('button', { name: 'Tạm dừng chuyển động' });
    const chay = await mai();
    expect(chay.length, `đêm: ${dem}`).toBeGreaterThan(dem ? 8 : 5);
    expect(new Set(chay)).toEqual(new Set(['running']));
    await nut.click();
    await expect(nut).toHaveAttribute('aria-pressed', 'true');
    expect(new Set(await mai()), `đêm: ${dem}`).toEqual(new Set(['paused']));
    await page.reload();
    await expect(nut).toHaveAttribute('aria-pressed', 'true');
    expect(new Set(await mai())).toEqual(new Set(['paused']));
    await page.getByRole('button', { name: /Các tập/ }).click();
    await expect.poll(() => page.getByRole('dialog', { name: 'Các tập' }).evaluate((x) => x.getBoundingClientRect().left)).toBe(0);
    await page.keyboard.press('Escape');
    await nut.click();
    expect(new Set(await mai())).toEqual(new Set(['running']));
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('.mo-ngan')).toBeVisible();
  await expect(page.locator('.yen')).toHaveCount(0);
});

test('mùa lễ: có thêm nút bông tuyết thì thanh trên của máy cảm ứng vẫn không gãy thêm hàng; tạm dừng thì tuyết thôi rơi', async ({ browser }) => {
  const muaLe = new Date('2026-12-24T03:00:00Z');
  const may = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await may.newPage();
  await page.clock.setFixedTime(muaLe);
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 740 });
    for (const [duong, tran] of [['/quan-may', 112], ['/quan-may#ep2', 60]] as const) {
      await page.goto('about:blank');
      await page.goto(duong);
      const nut = page.locator('#bar .tuyet-nut');
      await expect(nut).toBeVisible();
      for (const o of [nut, page.locator('#bar .yen')]) expect((await o.boundingBox())!.width, `${duong} ở ${width}px`).toBeGreaterThanOrEqual(44);
      expect((await page.locator('#bar').boundingBox())!.height, `${duong} ở ${width}px`).toBeLessThanOrEqual(tran);
    }
  }
  await may.close();

  const ban = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const rong = await ban.newPage();
  await rong.clock.setFixedTime(muaLe);
  await rong.goto('/quan-may#ep2');
  const tuyet = rong.locator('.tuyet-lop');
  await expect(tuyet).toHaveCSS('opacity', '1');
  await rong.locator('.yen').click();
  await expect(tuyet).toHaveCSS('opacity', '0');
  await rong.locator('.yen').click();
  await expect(tuyet).toHaveCSS('opacity', '1');
  await ban.close();
});

test('mọi bề ngang từ 360 tới 1100px: thanh trên không tràn, chữ không gãy dòng, trong tập từ 621px là một hàng', async ({ browser }) => {
  const may = await browser.newContext({ viewport: { width: 700, height: 800 }, hasTouch: true, isMobile: true });
  const page = await may.newPage();
  await page.clock.setFixedTime(new Date('2026-12-24T03:00:00Z'));
  const khac = [621, 761, 801, 901];
  const rong = [...Array.from({ length: 38 }, (_, i) => 360 + i * 20), ...khac];
  for (const lang of ['vi', 'en']) {
    for (const [id, luot] of [['', {}], ['ep10', { phase: 'debrief', beat: 1 }], ['ep10', { phase: 'intro', beat: 0 }]] as const) {
      await moMan(page, id, luot, { 'quanmay.v1:u1': JSON.stringify({ lang, done: {}, fx: {} }) });
      await expect(page.locator('#bar .tuyet-nut')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      const hong: string[] = [];
      for (const width of rong) {
        await page.setViewportSize({ width, height: 800 });
        const o = await page.evaluate(() => {
          const thay = [...document.querySelectorAll('#bar *')].filter((x) => !x.closest('dialog') && x.getClientRects().length);
          return {
            mep: Math.max(...thay.map((x) => x.getBoundingClientRect().right)),
            keo: document.documentElement.scrollWidth,
            cao: document.querySelector('#bar')!.getBoundingClientRect().height,
            gay: thay.filter((x) => x.matches('.brand > span:last-child')).some((x) => x.getBoundingClientRect().height > 30),
          };
        });
        if (o.mep > width || o.keo > width) hong.push(`${width}: tràn ${Math.round(Math.max(o.mep, o.keo) - width)}px`);
        if (o.gay) hong.push(`${width}: tên quán gãy dòng`);
        if (o.cao > (id && width > 620 ? 60 : 112)) hong.push(`${width}: thanh cao ${Math.round(o.cao)}px`);
      }
      expect(hong, `${lang} ${id || 'sơ đồ quán'} ${JSON.stringify(luot)}`).toEqual([]);
    }
  }
  await may.close();
});

test('điện thoại cầm ngang: ở mọi nhịp truyện, cảnh, lời thoại và nút Tiếp nằm vừa trong một màn', async ({ browser }) => {
  for (const [width, height] of [[667, 375], [740, 360], [932, 360]]) {
    const may = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await may.newPage();
    for (const id of ['ep1', 'ep6', 'ep10']) {
      await moMan(page, id, { phase: 'intro', beat: 0 });
      await expect(page.locator('.stage .scene-wrap')).toBeVisible();
      let nhip = 0;
      for (; await page.locator('.guess-list').count() === 0; nhip++) {
        const o = await page.evaluate(() => {
          const xs = ['.stage', '.talk', '.acts'].map((s) => document.querySelector(s)!.getBoundingClientRect());
          return { can: Math.max(...xs.map((r) => r.bottom)) - Math.min(...xs.map((r) => r.top)), canh: xs[0].height, che: (xs[2].top < xs[0].bottom && xs[2].left < xs[0].right) || xs[2].top < xs[1].bottom };
        });
        expect(o.can, `${id} nhịp ${nhip} ở ${width}×${height}`).toBeLessThanOrEqual(height);
        expect(o.canh).toBeGreaterThanOrEqual(200);
        expect(o.che, 'hàng nút đè lên cảnh hoặc lời thoại').toBe(false);
        await page.locator('.acts .btn.primary').click();
      }
      expect(nhip).toBeGreaterThan(2);
    }
    await may.close();
  }
});

test('bản đêm: chữ đứng thẳng trên trời đọc được ở màn Làm, Viết mã và vụ việc', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: baseURL! }]);
  await page.setViewportSize({ width: 390, height: 844 });
  const vu = { passed: [], data: [], miss: 0, hints: [], seed: 5 };
  const xong = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`ep${i + 1}`, true]));
  for (const [id, luot] of [['ep2', { phase: 'play' }], ['ep2', { phase: 'solo' }], ['ep8', { phase: 'play' }], ['ep9', { phase: 'play', level: 1, one: true }], ['ep6', { phase: 'play', level: 1 }],
    ['case-a', { ...vu, stage: 0 }], ['case-b', { ...vu, stage: 1 }], ['case-b', { ...vu, stage: 2 }], ['case-c', { ...vu, stage: 3 }]] as [string, object][]) {
    await moMan(page, id, luot, { 'pe-giao-dien': 'thien-van', 'quanmay.v1:u1': JSON.stringify({ lang: 'vi', done: xong, fx: {} }) });
    await expect(page.locator('html')).toHaveAttribute('data-giao-dien', 'thien-van');
    await expect(page.locator('.ep-grid')).toBeVisible();
    const mo = await page.evaluate(() => {
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const px = (c: string) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      const sang = (c: number[]) => c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const troi = sang(px(getComputedStyle(document.documentElement).getPropertyValue('--bg')));
      const ra: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('#view *')) {
        if (el.closest('svg, .sr, :disabled') || !el.getClientRects().length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
        let giay = false;
        for (let x: HTMLElement | null = el; x && x !== document.body; x = x.parentElement) if (px(getComputedStyle(x).backgroundColor)[3] > 0 && !x.matches('.acts')) giay = true;
        if (giay) continue;
        const chu = sang(px(getComputedStyle(el).color)), ti = (Math.max(chu, troi) + 0.05) / (Math.min(chu, troi) + 0.05);
        if (ti < 4.5) ra.push(`${ti.toFixed(1)} ${el.className || el.tagName}: ${el.textContent!.trim().slice(0, 30)}`);
      }
      return ra;
    });
    expect(mo, `${id} ${JSON.stringify(luot)}`).toEqual([]);
  }
});

test('máy xách tay màn thấp: nút chính nằm trọn trong màn, lúc kể chuyện, lúc đoán và lúc đúc kết', async ({ page }) => {
  for (const viewport of [{ width: 1536, height: 730 }, { width: 1366, height: 650 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/quan-may');
    await page.goto('/quan-may#ep1');
    const nut = page.locator('.acts');
    const day = () => nut.evaluate((x) => x.getBoundingClientRect().bottom);
    if (await page.locator('.guess-list').count()) await page.getByRole('button', { name: 'Nghe lại chuyện' }).click();
    await expect(page.locator('.stage .scene-wrap')).toBeVisible();
    expect(await day(), `chuyện ${viewport.height}`).toBeLessThanOrEqual(viewport.height);
    await page.getByRole('button', { name: 'Tới câu đoán' }).click();
    await expect(page.locator('.guess-list')).toBeVisible();
    expect(await day(), `đoán ${viewport.height}`).toBeLessThanOrEqual(viewport.height);

    for (const xong of [false, true]) {
      await moMan(page, 'ep3', { phase: 'debrief' }, { 'quanmay.v1:u1': JSON.stringify({ lang: 'vi', done: xong ? { ep3: true } : {}, base: { ep3: 3 }, stars: { ep3: 2 }, fx: {} }) });
      await expect(page.locator('.ep-grid.ph-debrief')).toBeVisible();
      const o = await page.evaluate(() => {
        const the = document.querySelector('.stage')!;
        const cuoi = [...the.children].filter((x) => !x.matches('.tuyet-mu')).pop()!;
        return { nut: document.querySelector('.acts .btn')!.getBoundingClientRect().bottom, trong: the.getBoundingClientRect().bottom - cuoi.getBoundingClientRect().bottom };
      });
      expect(o.nut, `đúc kết ${viewport.height}, xong: ${xong}`).toBeLessThanOrEqual(viewport.height);
      expect(o.trong, 'thẻ trống phía dưới').toBeLessThanOrEqual(24);
    }
  }
});

test('ngăn kéo "Các tập": bàn phím mở và đóng được, tiêu điểm trả về nút mở; chọn tập thì tới tên tập', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/quan-may');
  const mo = page.getByRole('button', { name: /Các tập/ });
  await mo.focus();
  await page.keyboard.press('Enter');
  const ngan = page.getByRole('dialog', { name: 'Các tập' });
  await expect(ngan).toBeVisible();
  await expect(ngan.getByRole('button', { name: 'Đóng' })).toBeFocused();
  await expect(ngan.locator('.eps a')).toHaveCount(13);
  await page.keyboard.press('Escape');
  await expect(ngan).toBeHidden();
  await expect(mo).toBeFocused();

  await mo.click();
  await ngan.getByRole('link', { name: /Dọn quán trước giờ khai trương/ }).click();
  await expect(ngan).toBeHidden();
  await expect(page).toHaveURL(/#ep1$/);
  await expect(page.locator('#view h1')).toBeFocused();
});
