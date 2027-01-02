import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page, type Request, type Route } from '@playwright/test';

import nguongTep from './hieu-nang-nguong.json';

type GioiHan = { lcpMs: number; tbtMs: number; cls: number; byte: number; request: number; taiPython: boolean };
type Nguong = {
  gioiHan: Record<string, GioiHan>;
  ngoaiDaChan: Record<string, string[]>;
  noTroNang: Record<string, Record<string, number>>;
};
type SoDo = { lcpMs: number; tbtMs: number; cls: number; byte: number; request: number; taiPython: boolean };

const NGUONG: Nguong = nguongTep;
const SO_LUOT = 3;
const CHI_IN = process.env.HIEU_NANG_CHI_IN === '1';
const API = process.env.E2E_API_URL || 'http://localhost:5000';
const GIO_CO_DINH = new Date('2027-03-15T03:00:00Z');
const TRE_MS = 150;
const BYTE_MOI_MS = 1_600_000 / 8 / 1000;
const LANG_MS = 2000;
const HAN_LANG_MS = 60_000;

const BAI = JSON.parse(
  readFileSync(join(__dirname, '../../scripts/pe-da/out/lessons/001-PY01.json'), 'utf8'),
) as { title: string; xp_reward: number; content_json: unknown };

const TRANG: Record<string, (page: Page) => Promise<void>> = {
  '/': async (page) => {
    const man = page.getByRole('region', { name: 'Viết dòng code đầu tiên của bạn' });
    await expect(man.getByRole('button', { name: 'Chạy' })).toBeVisible();
  },
  '/lo-trinh': async (page) => {
    await expect(page.getByText('Mình muốn dựng')).toBeVisible();
    await expect(page.getByText('Chạy một phép tính và đọc kết quả').first()).toBeVisible();
  },
  '/bookshelf/python': async (page) => {
    await expect(page.getByText('Vào bài 1').first()).toBeVisible();
  },
  '/lesson/python_advanced?lesson=0': async (page) => {
    await expect(page.locator('[data-hoc-thu]')).toBeVisible();
    await expect(page.getByText('Bài đọc · phần 1/4')).toBeVisible();
  },
  '/ide': async (page) => {
    await expect(page.getByRole('button', { name: /Chạy/ }).first()).toBeEnabled();
    await expect(page.getByText('Dự án gợi ý')).toBeVisible();
  },
  '/quan-may': async (page) => {
    await expect(page.getByText('Chọn thế giới của bạn')).toBeVisible();
  },
  '/login': async (page) => {
    await expect(page.getByLabel('Email hoặc số điện thoại')).toBeVisible();
  },
};

function maNguonAxe(): string {
  try {
    return readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  } catch (loi) {
    throw new Error(
      `Thiếu axe-core trong node_modules nên KHÔNG kiểm được trợ năng. Chạy npm ci trong frontend. (${String(loi)})`,
    );
  }
}

const ngu = (ms: number) => new Promise((xong) => setTimeout(xong, ms));

function traApi(duong: string) {
  if (duong === '/api/hoc-thu/lessons/1/content') {
    return {
      ok: true,
      completed: false,
      lesson: { title: BAI.title, xpReward: BAI.xp_reward, contentJson: BAI.content_json },
    };
  }
  if (duong === '/api/auth/providers' || duong === '/health') return { ok: true };
  return null;
}

async function moPhien(browser: Browser, goc: string, giamChuyenDong: boolean) {
  const context = await browser.newContext({
    baseURL: goc,
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    reducedMotion: giamChuyenDong ? 'reduce' : 'no-preference',
  });
  await context.clock.setFixedTime(GIO_CO_DINH);

  const ghi = {
    dangTai: new Set<Request>(),
    lanCuoi: Date.now(),
    kichThuoc: new Map<string, Promise<number>>(),
    ngoai: new Set<string>(),
    lotRa: [] as string[],
    apiLa: [] as string[],
    loiTrang: [] as string[],
    taiPython: false,
  };
  const nguonGoc = new URL(goc).origin;
  const laPython = (u: URL) => u.origin === nguonGoc && u.pathname.startsWith('/pyodide/');
  const tinhVaoTai = (r: Request) => {
    const u = new URL(r.url());
    return u.origin === nguonGoc && !laPython(u);
  };

  await context.route(
    (u) => u.origin !== nguonGoc || laPython(u),
    async (route: Route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (laPython(u)) {
        ghi.taiPython = true;
        return;
      }
      if (u.origin !== API) {
        ghi.ngoai.add(u.host);
        return route.abort();
      }
      const than = traApi(u.pathname);
      if (than === null) ghi.apiLa.push(`${req.method()} ${u.pathname}`);
      const chu = JSON.stringify(than ?? {});
      await ngu(TRE_MS + Buffer.byteLength(chu) / BYTE_MOI_MS);
      await route
        .fulfill({
          status: than === null ? 404 : 200,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': nguonGoc, 'Access-Control-Allow-Credentials': 'true' },
          body: chu,
        })
        .catch(() => {});
    },
  );
  context.on('request', (r) => {
    if (!tinhVaoTai(r)) return;
    ghi.dangTai.add(r);
    ghi.lanCuoi = Date.now();
  });
  context.on('requestfailed', (r) => {
    if (ghi.dangTai.delete(r)) ghi.lanCuoi = Date.now();
  });
  context.on('requestfinished', (r) => {
    if (!ghi.dangTai.delete(r)) return;
    ghi.lanCuoi = Date.now();
    if (!ghi.kichThuoc.has(r.url())) {
      ghi.kichThuoc.set(
        r.url(),
        r.sizes().then((s) => s.responseBodySize + s.responseHeadersSize),
      );
    }
  });
  context.on('response', (r) => {
    const goiDi = new URL(r.url());
    if (!['http:', 'https:'].includes(goiDi.protocol)) return;
    if (goiDi.origin !== nguonGoc && goiDi.origin !== API) ghi.lotRa.push(r.url());
  });

  const page = await context.newPage();
  page.on('pageerror', (e) => ghi.loiTrang.push(e.message));
  return { context, page, ghi };
}

async function choLang(ghi: { dangTai: Set<Request>; lanCuoi: number }) {
  const han = Date.now() + HAN_LANG_MS;
  ghi.lanCuoi = Date.now();
  while (ghi.dangTai.size > 0 || Date.now() - ghi.lanCuoi < LANG_MS) {
    if (Date.now() > han) {
      const treo = [...ghi.dangTai].map((r) => r.url()).join(', ');
      throw new Error(`Trang không lặng mạng sau ${HAN_LANG_MS} ms. Còn đang tải: ${treo}`);
    }
    await ngu(100);
  }
}

async function moTrang(page: Page, duong: string, ghi: Awaited<ReturnType<typeof moPhien>>['ghi']) {
  const tra = await page.goto(duong, { waitUntil: 'load', timeout: 120_000 });
  expect(tra?.status(), `${duong} trả mã lỗi`).toBe(200);
  await TRANG[duong](page);
  await choLang(ghi);
  expect(ghi.loiTrang, `${duong} ném lỗi JavaScript`).toEqual([]);
  expect(ghi.apiLa, `${duong} gọi API chưa được giả`).toEqual([]);
}

async function datMayYeu(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: TRE_MS,
    downloadThroughput: BYTE_MOI_MS * 1000,
    uploadThroughput: 750_000 / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await context.addInitScript(() => {
    const so = { lcp: 0, cls: 0, fcp: 0, viecDai: [] as [number, number][] };
    (window as unknown as { soDo: typeof so }).soDo = so;
    const theoDoi = (type: string, nhan: (e: PerformanceEntry) => void) =>
      new PerformanceObserver((ds) => ds.getEntries().forEach(nhan)).observe({ type, buffered: true });
    theoDoi('largest-contentful-paint', (e) => (so.lcp = e.startTime));
    theoDoi('paint', (e) => {
      if (e.name === 'first-contentful-paint') so.fcp = e.startTime;
    });
    theoDoi('longtask', (e) => so.viecDai.push([e.startTime, e.duration]));
    let tong = 0;
    let dau = 0;
    let cuoi = 0;
    theoDoi('layout-shift', (e) => {
      const dich = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
      if (dich.hadRecentInput) return;
      if (e.startTime - cuoi > 1000 || e.startTime - dau > 5000) {
        tong = 0;
        dau = e.startTime;
      }
      tong += dich.value;
      cuoi = e.startTime;
      so.cls = Math.max(so.cls, tong);
    });
  });
}

function kiemRaNgoai(duong: string, ngoai: Set<string>, lotRa: string[]) {
  expect(lotRa, `${duong}: có byte đi từ dịch vụ ngoài về`).toEqual([]);
  expect(
    [...ngoai].sort(),
    `${duong}: danh sách máy chủ ngoài bị chặn lệch với "ngoaiDaChan" trong hieu-nang-nguong.json`,
  ).toEqual([...(NGUONG.ngoaiDaChan[duong] ?? [])].sort());
}

async function doMotLuot(browser: Browser, goc: string, duong: string) {
  const { context, page, ghi } = await moPhien(browser, goc, false);
  try {
    await datMayYeu(context, page);
    await moTrang(page, duong, ghi);
    const so = await page.evaluate(
      () => (window as unknown as { soDo: { lcp: number; cls: number; fcp: number; viecDai: [number, number][] } }).soDo,
    );
    expect(so.lcp, `${duong}: không đo được LCP`).toBeGreaterThan(0);
    const byte = (await Promise.all(ghi.kichThuoc.values())).reduce((a, b) => a + b, 0);
    const ketQua: SoDo = {
      lcpMs: Math.round(so.lcp),
      tbtMs: Math.round(so.viecDai.filter(([bat]) => bat >= so.fcp).reduce((a, [, dai]) => a + Math.max(0, dai - 50), 0)),
      cls: Math.round(so.cls * 1000) / 1000,
      byte,
      request: ghi.kichThuoc.size,
      taiPython: ghi.taiPython,
    };
    return { ketQua, ngoai: ghi.ngoai, lotRa: ghi.lotRa };
  } finally {
    await context.close();
  }
}

const trungVi = (ds: number[]) => [...ds].sort((a, b) => a - b)[Math.floor(ds.length / 2)];
const KHOA_SO = ['lcpMs', 'tbtMs', 'cls', 'byte', 'request'] as const;

for (const duong of Object.keys(TRANG)) {
  test(`hiệu năng điện thoại: ${duong}`, async ({ browser, baseURL }) => {
    const luot: SoDo[] = [];
    for (let i = 0; i < SO_LUOT; i++) {
      const { ketQua, ngoai, lotRa } = await doMotLuot(browser, baseURL!, duong);
      kiemRaNgoai(duong, ngoai, lotRa);
      luot.push(ketQua);
    }
    const giua = Object.fromEntries(KHOA_SO.map((k) => [k, trungVi(luot.map((l) => l[k]))])) as Omit<SoDo, 'taiPython'>;
    const taiPython = luot.some((l) => l.taiPython);
    const chiTiet = KHOA_SO.map((k) => `${k} ${giua[k]} [${luot.map((l) => l[k]).join(' / ')}]`).join(' · ');
    console.log(`SỐ ĐO ${duong}: ${chiTiet} · taiPython ${taiPython}`);
    if (CHI_IN) return;

    const tran = NGUONG.gioiHan[duong];
    expect(tran, `${duong} chưa có ngưỡng trong hieu-nang-nguong.json`).toBeTruthy();
    for (const k of KHOA_SO) {
      expect.soft(giua[k], `${duong}: ${k} vượt ngưỡng (${luot.map((l) => l[k]).join(' / ')})`).toBeLessThanOrEqual(tran[k]);
    }
    expect.soft(taiPython, `${duong}: trang tự tải Python khác với "taiPython" đã khai`).toBe(tran.taiPython);
  });

  test(`trợ năng axe: ${duong}`, async ({ browser, baseURL }) => {
    const axe = maNguonAxe();
    const { context, page, ghi } = await moPhien(browser, baseURL!, true);
    try {
      await moTrang(page, duong, ghi);
      kiemRaNgoai(duong, ghi.ngoai, ghi.lotRa);
      await page.evaluate(axe);
      const viPham = await page.evaluate(async () => {
        const chay = (window as unknown as {
          axe: {
            run: (goc: Document) => Promise<{
              violations: { id: string; impact: string | null; nodes: { target: unknown[]; html: string }[] }[];
            }>;
          };
        }).axe;
        return (await chay.run(document)).violations.map((v) => ({
          luat: v.id,
          muc: v.impact,
          so: v.nodes.length,
          cho: v.nodes.slice(0, 5).map((n) => `${n.target.join(' ')} :: ${n.html.slice(0, 140)}`),
        }));
      });
      for (const v of viPham) console.log(`AXE ${duong} ${v.muc} ${v.luat} ×${v.so}\n  ${v.cho.join('\n  ')}`);

      const nang = viPham.filter((v) => v.muc === 'serious' || v.muc === 'critical');
      const that = Object.fromEntries(nang.map((v) => [v.luat, v.so]));
      const khai = NGUONG.noTroNang[duong] ?? {};
      for (const luat of new Set([...Object.keys(that), ...Object.keys(khai)])) {
        const co = that[luat] ?? 0;
        const no = khai[luat] ?? 0;
        expect
          .soft(co, `${duong} · ${luat}: ${co > no ? `lỗi mới (đã khai ${no})` : `đã sửa bớt, hạ "noTroNang" từ ${no} xuống ${co}`}`)
          .toBe(no);
      }
    } finally {
      await context.close();
    }
  });
}
