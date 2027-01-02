import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', 'frontend', 'package.json'));
const { chromium } = require('playwright');

const arg = (k, mac) => {
  const i = process.argv.indexOf(k);
  return i < 0 ? mac : process.argv[i + 1];
};
const CONG = arg('--cong', '3100');
const CHI = arg('--chi', null);
const JSON_OUT = process.argv.includes('--json');
const DOT2 = process.argv.includes('--dot2');
const GOC = `http://localhost:${CONG}`;
const FX = readFileSync(join(HERE, '..', 'frontend', 'public', '__fx', 'init.js'), 'utf8');

const TO_HOP = [
  { giaoDien: 'lofi', che: 'ngay' }, { giaoDien: 'lofi', che: 'dem' },
  { giaoDien: 'thien-van', che: 'ngay' }, { giaoDien: 'thien-van', che: 'dem' },
].filter((t) => !CHI || t.giaoDien === CHI);
const KHO = [{ ten: '1280', w: 1280, h: 800, mobile: false }, { ten: '390', w: 390, h: 844, mobile: true }];

function kiemTuongPhan() {
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
  };
  const hopThanh = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const tuyen = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const sang = (c) => 0.2126 * tuyen(c.r) + 0.7152 * tuyen(c.g) + 0.0722 * tuyen(c.b);
  const tp = (a, b) => { const x = sang(a), y = sang(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const nenCua = (el) => {
    const lop = [];
    let anh = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') anh = true;
      const bg = parse(cs.backgroundColor);
      if (bg && bg.a > 0) { lop.push(bg); if (bg.a >= 1) break; }
    }
    let nen = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = lop.length - 1; i >= 0; i--) nen = hopThanh(lop[i], nen);
    return { nen, anh };
  };
  let chu = 0, nenAnh = 0, boQua = 0;
  const loi = [];
  const bo = document.querySelectorAll('.monaco-editor, .monaco-editor *, script, style, noscript, svg, svg *, img, canvas');
  const boSet = new Set(bo);
  for (const el of document.body.querySelectorAll('*')) {
    if (boSet.has(el)) continue;
    const co = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!co) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.closest('[disabled], [aria-disabled="true"], [aria-hidden="true"]')) { boQua += 1; continue; }
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (cs.clipPath !== 'none' && cs.position === 'absolute') continue;
    let opa = 1;
    for (let e = el; e; e = e.parentElement) opa *= Number(getComputedStyle(e).opacity);
    if (opa < 0.05) continue;
    chu += 1;
    const { nen, anh } = nenCua(el);
    if (anh) { nenAnh += 1; continue; }
    let fg = parse(cs.color);
    if (!fg) continue;
    fg = { ...fg, a: fg.a * opa };
    const f = hopThanh(fg, nen);
    const t = tp(f, nen);
    const px = parseFloat(cs.fontSize);
    const dam = Number(cs.fontWeight) >= 700;
    const lon = px >= 24 || (px >= 18.66 && dam);
    const nguong = lon ? 3 : 4.5;
    if (t < nguong) {
      loi.push({
        t: Math.round(t * 100) / 100, nguong, px, chu: el.textContent.trim().slice(0, 40),
        fg: `rgb(${Math.round(f.r)},${Math.round(f.g)},${Math.round(f.b)})`, nen: `rgb(${Math.round(nen.r)},${Math.round(nen.g)},${Math.round(nen.b)})`,
        lop: String(el.className || el.tagName).slice(0, 50),
      });
    }
  }
  return { chu, loi, nenAnh, boQua };
}

const BAI_RONG = [0, 4, 8, 20, 43, 60, 73, 90, 110, 140, 165, 178];
const baiArg = arg('--bai', null);
const dsBai = baiArg ? baiArg.split(',').map(Number) : process.argv.includes('--rong') ? BAI_RONG : [0, 4];
const KHOA_TINH = ['database', 'database_advanced', 'machine_learning'];
const TRANG = [
  { ten: 'trang chủ', url: '/', man: false },
  { ten: 'tủ sách', url: '/bookshelf', man: false },
  { ten: 'trang khoá', url: '/bookshelf/python', man: false },
  { ten: 'đăng nhập', url: '/login', man: false },
  { ten: 'đăng ký', url: '/register', man: false },
  { ten: 'lộ trình', url: '/lo-trinh', man: false },
  { ten: 'lộ trình backend', url: '/lo-trinh/backend', man: false },
  { ten: 'mini project', url: '/du-an/bao-cao-doanh-thu', man: false },
  { ten: 'máy tính', url: '/may-tinh', man: false },
  { ten: 'máy tính (trong khung)', url: '/goc-hoc/may-tinh/index.html', man: false },
  { ten: 'quán mây', url: '/quan-may', man: false },
  ...dsBai.map((i) => ({ ten: `bài #${i + 1}`, url: `/lesson/python_advanced?lesson=${i}`, man: true })),
  ...KHOA_TINH.map((k) => ({ ten: `bài ${k}`, url: `/lesson/${k}?lesson=0`, man: true })),
  { ten: '/ide', url: '/ide', man: false },
  { ten: '404', url: '/khong-co-trang-nay', man: false },
];

const lang = (page) => page.waitForFunction(
  () => !document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity),
  null, { timeout: 8000 },
).catch(() => {});

const moKhoiDong = async (page) => {
  for (let vong = 0; vong < 4; vong++) {
    await page.evaluate(() => { for (const b of document.querySelectorAll('button[class*=traceOpen]')) b.click(); }).catch(() => {});
    const o = page.locator('[class*=tracePredictInput]');
    const n = await o.count();
    for (let i = 0; i < n; i++) {
      const el = o.nth(i);
      if (await el.isVisible().catch(() => false)) await el.fill('x').catch(() => {});
    }
    const go = page.locator('button[class*=tracePredictGo]:not([disabled])');
    const m = await go.count();
    if (m === 0 && n === 0) break;
    for (let i = 0; i < m; i++) await go.nth(0).click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await lang(page);
};

const browser = await chromium.launch();
const ket = [];
for (const th of TO_HOP) {
  for (const kho of KHO) {
    const ctx = await browser.newContext({ viewport: { width: kho.w, height: kho.h }, deviceScaleFactor: 1, isMobile: kho.mobile, hasTouch: kho.mobile });
    if (th.giaoDien === 'thien-van') await ctx.addCookies([{ name: 'pe-giao-dien', value: 'thien-van', url: GOC }]);
    if (DOT2) await ctx.addCookies([{ name: 'pe-tv-thu', value: '1', url: GOC }]);
    await ctx.addInitScript(({ gd, che, tinh }) => {
      try {
        if (gd === 'thien-van') localStorage.setItem('pe-giao-dien', 'thien-van'); else localStorage.removeItem('pe-giao-dien');
        localStorage.setItem('theme', che === 'dem' ? 'dark' : 'light');
        localStorage.setItem('__fx_done', JSON.stringify(Array.from({ length: 179 }, (_, i) => i + 1)));
        for (const k of tinh) localStorage.setItem(`pe-doc-done:${k}`, '[1]');
        localStorage.setItem('pe_access', 'fx');
        document.cookie = 'pe_has_session=1; path=/';
      } catch (e) { }
    }, { gd: th.giaoDien, che: th.che, tinh: KHOA_TINH });
    await ctx.addInitScript(FX);
    const page = await ctx.newPage();
    for (const tr of TRANG) {
      const nhan = `${th.giaoDien}/${th.che}/${kho.ten} · ${tr.ten}`;
      try {
        await page.goto(GOC + tr.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(tr.url.startsWith('/ide') ? 5000 : 2500);
        await lang(page);
        const manList = [];
        if (tr.man) {
          const n = await page.locator('button[class*=segment]').count();
          for (let i = 0; i < n; i++) manList.push(i);
        } else manList.push(null);
        let tran = 0, chu = 0, nenAnh = 0, boQua = 0;
        const loi = [];
        for (const i of manList) {
          if (i !== null) {
            await page.locator('button[class*=segment]').nth(i).click({ force: true }).catch(() => {});
            await page.waitForTimeout(500);
            await lang(page);
            await moKhoiDong(page);
          }
          const r = await page.evaluate(kiemTuongPhan);
          const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (sw > 0) tran = Math.max(tran, sw);
          chu += r.chu; nenAnh += r.nenAnh; boQua += r.boQua;
          for (const l of r.loi) loi.push({ ...l, man: i === null ? undefined : i + 1 });
        }
        const cong = await page.evaluate(() => ({
          cookie: document.cookie.includes('pe-tv-thu=1'),
          dot: document.documentElement.getAttribute('data-tv-dot') === '2',
        }));
        ket.push({ nhan, tran, chu, nenAnh, boQua, loi, man: tr.man ? manList.length : 1, ...cong });
      } catch (e) {
        ket.push({ nhan, loiTrang: String(e).slice(0, 120), tran: 0, chu: 0, nenAnh: 0, loi: [] });
      }
    }
    await ctx.close();
  }
}
await browser.close();

if (JSON_OUT) {
  console.log(JSON.stringify(ket, null, 1));
} else {
  let tongLoi = 0, tongTran = 0, tongTrang = 0;
  for (const k of ket) {
    const gop = new Map();
    for (const l of k.loi) { const kk = `${l.lop}|${l.t}`; gop.set(kk, { ...l, n: (gop.get(kk)?.n ?? 0) + 1 }); }
    tongLoi += k.loi.length; tongTran += k.tran > 0 ? 1 : 0; tongTrang += k.loiTrang ? 1 : 0;
    console.log(`${k.loiTrang ? '✗' : k.loi.length || k.tran ? '!' : '✓'} ${k.nhan}  · ${k.man ?? 1} màn · ${k.chu} chữ · nền ảnh ${k.nenAnh} · bỏ qua (vô hiệu/aria-hidden) ${k.boQua} · tràn ${k.tran}px · ${k.loi.length} chữ dưới ngưỡng${k.loiTrang ? ' · LỖI TRANG ' + k.loiTrang : ''}`);
    for (const l of [...gop.values()].sort((a, b) => a.t - b.t).slice(0, 6)) {
      console.log(`      ${l.t}:1 (cần ${l.nguong}) ${l.px}px ×${l.n} "${l.chu}" .${l.lop} · ${l.fg} trên ${l.nen}${l.man ? ` · màn ${l.man}` : ''}`);
    }
  }
  console.log(`\nTỔNG: ${ket.length} ô · ${tongLoi} chữ dưới ngưỡng · ${tongTran} ô tràn ngang · ${tongTrang} ô lỗi trang`);
  console.log(`CỔNG ĐỢT 2 (${DOT2 ? 'có' : 'không'} --dot2): cookie pe-tv-thu ở ${ket.filter((k) => k.cookie).length} ô · data-tv-dot="2" ở ${ket.filter((k) => k.dot).length} ô`);
}
