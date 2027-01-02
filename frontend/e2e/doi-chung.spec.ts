import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

const GOC = process.env.E2E_BASE_URL ?? '';
test.skip(!GOC, 'ảnh đối chứng cần E2E_BASE_URL trỏ vào máy chủ đã dựng sẵn (xem đầu tệp)');

test.describe.configure({ retries: 2 });

test.use({
  locale: 'vi-VN',
  timezoneId: 'Asia/Ho_Chi_Minh',
  colorScheme: 'light',
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: {
    args: [
      ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : []),
      '--disable-gpu-compositing',
    ],
  },
});

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'không có WebGL 2';
  });
  console.log(`renderer: ${renderer}`);
  await page.close();
});

const NGUONG_MAU = 0.008;

type Trang = {
  ten: string;
  url: string;
  san: (page: Page) => Locator;
  ma?: number;
  chuaCoPhien?: boolean;
  tinh?: boolean;
};

const nutChinh = (p: Page) => p.locator('[data-cta="primary"]');
const tieuDe = (p: Page) => p.getByRole('heading', { level: 1 }).first();
const LOI = 'Trang này vừa gặp lỗi';

const TRANG: Trang[] = [
  { ten: 'trang-chu', url: '/', san: (p) => p.locator('#app .snote').first() },
  { ten: 'tu-sach', url: '/bookshelf', san: (p) => p.locator('a[href^="/bookshelf/"]').first() },
  { ten: 'tu-sach-python', url: '/bookshelf/python', san: tieuDe },
  { ten: 'dang-nhap', url: '/login', san: (p) => p.locator('input[type="password"]').first(), chuaCoPhien: true },
  { ten: 'dang-ky', url: '/register', san: (p) => p.locator('input[type="password"]').first(), chuaCoPhien: true },
  { ten: 'lo-trinh', url: '/lo-trinh', san: tieuDe },
  { ten: 'lo-trinh-backend', url: '/lo-trinh/backend', san: tieuDe },
  { ten: 'du-an', url: '/du-an/bao-cao-doanh-thu', san: tieuDe },
  { ten: 'ide', url: '/ide', san: (p) => p.locator('.monaco-editor .view-lines') },
  { ten: 'may-tinh', url: '/may-tinh', san: (p) => p.frameLocator('iframe').locator('#clock') },
  { ten: 'quan-may', url: '/quan-may', san: (p) => p.locator('#view > *').first(), tinh: true },
  { ten: 'dau-truong', url: '/goc-hoc/may-tinh/arena.html', san: (p) => p.locator('#arPy.ok'), tinh: true },
  { ten: 'bai-python', url: '/lesson/python_advanced?lesson=0', san: nutChinh },
  { ten: 'bai-database', url: '/lesson/database?lesson=0', san: nutChinh },
  { ten: 'bai-database-nc', url: '/lesson/database_advanced?lesson=0', san: nutChinh },
  { ten: 'bai-ml', url: '/lesson/machine_learning?lesson=0', san: nutChinh },
  { ten: 'khong-co-trang', url: '/khong-co-trang-nay', san: tieuDe, ma: 404 },
  { ten: 'trang-loi', url: '/lesson/database?lesson=1', san: (p) => p.getByRole('heading', { name: LOI }) },
];

type ToHop = { ten: string; theme: boolean; cookie: boolean; dem: boolean };
const TO_HOP: ToHop[] = [
  { ten: 'lofi', theme: false, cookie: false },
  { ten: 'tv-tat', theme: true, cookie: false },
  ...(process.env.DC_COOKIE ? [{ ten: 'tv-mo', theme: true, cookie: true }] : []),
].flatMap((t) => [
  { ...t, ten: `${t.ten}-ngay`, dem: false },
  { ...t, ten: `${t.ten}-dem`, dem: true },
]);

type Bai = { sort_order: number; title: string; xp_reward: number; content_json: unknown };
const BAI: Bai[] = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;
const DA_XONG = Array.from({ length: 19 }, (_, i) => i + 1);

function duLieuGia(duong: string): unknown {
  if (duong.startsWith('/auth/')) return { ok: true, access: 'fx', refreshExpiresIn: 86400 };
  const nd = /\/lessons\/(\d+)\/content$/.exec(duong);
  if (nd) {
    const b = BAI.find((x) => x.sort_order === Number(nd[1]))!;
    return { ok: true, completed: false, lesson: { title: b.title, xpReward: b.xp_reward, contentJson: b.content_json } };
  }
  if (duong === '/api/user') return { ok: true, id: 1, role: 'student', email: 'fx@x.vn', name: 'Người thử' };
  if (duong === '/api/enrolled')
    return {
      ok: true,
      enrolled: [
        { id: 'python_advanced', courseId: 'python_advanced', totalLessons: BAI.length, completedLessons: DA_XONG.length, completedLessonNumbers: DA_XONG, progress: 11 },
      ],
    };
  if (duong === '/api/stats') return { ok: true, xp: 120, streak: 3 };
  if (duong === '/api/leaderboard') return { ok: true, entries: [{ rank: 1, name: 'Khách thử', value: 120, is_me: true }] };
  if (duong === '/api/me/overview')
    return {
      ok: true,
      name: 'Khách thử',
      xp: 120,
      streak: 3,
      enrolled: (duLieuGia('/api/enrolled') as { enrolled: unknown[] }).enrolled,
      leaderboard: { entries: (duLieuGia('/api/leaderboard') as { entries: unknown[] }).entries, me: null },
      mastered_units: { python_advanced: [] },
      study_days: [],
    };
  if (duong === '/api/events/consent') return { ok: true, shouldAsk: false, granted: false, version: 1 };
  return { ok: true };
}

const KHO_PHONG = new Map<string, { status: number; headers: Record<string, string>; body: Buffer }>();

async function phatPhong(route: Route, hong: string[]) {
  const url = route.request().url();
  let tep = KHO_PHONG.get(url);
  if (!tep) {
    const res = await route.fetch().catch(() => null);
    if (!res?.ok()) {
      hong.push(url);
      return route.abort();
    }
    tep = { status: res.status(), headers: res.headers(), body: await res.body() };
    KHO_PHONG.set(url, tep);
  }
  return route.fulfill(tep);
}

async function chan(route: Route, lot: string[], phongHong: string[]) {
  const req = route.request();
  const url = new URL(req.url());
  const goc = new URL(GOC).origin;
  if (url.pathname === '/static/courses/database/lessons/2.json')
    return route.fulfill({ json: { title: 'Bài hỏng cố ý', contentJson: { step_1: { read: [[{ type: 'table' }]] } } } });
  if (url.pathname.startsWith('/api/arena/')) return route.abort('connectionrefused');
  if (url.origin === goc) return route.continue();
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return phatPhong(route, phongHong);
  const cors = { 'Access-Control-Allow-Origin': goc, 'Access-Control-Allow-Credentials': 'true' };
  if (/^\/(api|auth|health)(\/|$)/.test(url.pathname)) {
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE' },
      });
    return route.fulfill({ status: 200, headers: cors, json: duLieuGia(url.pathname) });
  }
  lot.push(url.origin);
  return route.abort();
}

for (const th of TO_HOP) {
  for (const rong of [1280, 390]) {
    test.describe(`${th.ten} ${rong}`, () => {
      test.use(
        rong === 390
          ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
          : { viewport: { width: 1280, height: 800 } },
      );

      for (const tr of TRANG) {
        test(tr.ten, async ({ page, context }) => {
          await page.clock.setFixedTime(new Date(th.dem ? '2026-06-15T21:00:00+07:00' : '2026-06-15T10:00:00+07:00'));
          await context.addInitScript(
            ({ theme, dem, phien }) => {
              let s = 20261208;
              Math.random = () => {
                s = (s + 0x6d2b79f5) | 0;
                let t = Math.imul(s ^ (s >>> 15), 1 | s);
                t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
              };
              try {
                if (theme) localStorage.setItem('pe-giao-dien', 'thien-van');
                localStorage.setItem('theme', dem ? 'dark' : 'light');
                sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1');
                if (phien) {
                  localStorage.setItem('pe_access', 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s');
                  document.cookie = 'pe_has_session=1; path=/';
                }
              } catch {
              }
            },
            { theme: th.theme, dem: th.dem, phien: !tr.chuaCoPhien },
          );
          if (th.theme) await context.addCookies([{ name: 'pe-giao-dien', value: 'thien-van', url: GOC }]);
          if (th.cookie) await context.addCookies([{ name: 'pe-tv-thu', value: '1', url: GOC }]);

          const lot: string[] = [];
          const phongHong: string[] = [];
          await context.route('**/*', (route) => chan(route, lot, phongHong));

          const res = await page.goto(tr.url, { waitUntil: 'load' });
          expect(res?.status(), 'mã trạng thái của trang').toBe(tr.ma ?? 200);
          await expect(tr.san(page), 'màn chưa dựng xong').toBeVisible({ timeout: 30_000 });
          await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
          await page.evaluate(async () => {
            for (const i of document.querySelectorAll('img[loading="lazy"]')) (i as HTMLImageElement).loading = 'eager';
            const anh = Promise.all(
              [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => (i.onload = i.onerror = r))),
            );
            await Promise.race([anh, new Promise((r) => setTimeout(r, 5000))]);
            await document.fonts.ready;
          });
          await page.waitForTimeout(800);

          if (!tr.tinh) expect(await page.locator('html').getAttribute('data-theme')).toBe(th.theme ? 'thien-van' : null);
          if (tr.ten !== 'trang-loi') await expect(page.getByRole('heading', { name: LOI })).toHaveCount(0);
          expect(phongHong, 'phông Google không tải được: ảnh sẽ dùng phông dự phòng, đo lại').toEqual([]);

          await expect(page).toHaveScreenshot(`${tr.ten}-${th.ten}-${rong}.png`, {
            fullPage: true,
            maxDiffPixels: 0,
            threshold: NGUONG_MAU,
            animations: 'disabled',
            caret: 'hide',
            mask: [page.locator('.monaco-editor .decorationsOverviewRuler')],
            timeout: 30_000,
          });
          expect(lot, 'trang gọi ra một máy lạ (đã huỷ)').toEqual([]);
        });
      }
    });
  }
}
