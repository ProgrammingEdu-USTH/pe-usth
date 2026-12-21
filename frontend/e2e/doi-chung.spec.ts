// ẢNH ĐỐI CHỨNG: chứng minh giao diện không đổi giữa hai bản dựng (giao diện Đài thiên văn, TV-05, #60).
//
// Chụp mọi màn trên bản dựng GỐC (main) rồi so với bản dựng của nhánh: `maxDiffPixels: 0`, `threshold: NGUONG_MAU`.
// KHÔNG nằm trong `test:e2e`: cần HAI bản dựng nên không chạy trên CI. Không có E2E_BASE_URL thì bỏ qua cả tệp.
//
// Hai lượt chạy từ CÙNG một cây làm việc (ảnh mẫu nằm cạnh tệp này, đã gitignore), một máy chủ một lúc:
//   cd frontend
//   # 1. cổng 3100 = bản dựng của main (worktree khác: npm run build, rồi npx next start -p 3100)
//   E2E_BASE_URL=http://localhost:3100 npx playwright test -c e2e/playwright.config.ts doi-chung --update-snapshots
//   # 2. tắt máy chủ đó; cổng 3101 = bản dựng của nhánh
//   E2E_BASE_URL=http://localhost:3101 npx playwright test -c e2e/playwright.config.ts doi-chung
//
// Tổ hợp: lofi và "đã chọn Đài thiên văn, cổng đợt 2 tắt" × ngày/đêm × 1280/390. Lọc bằng -g ("lofi-", "tv-tat-",
// "trang-chu"). DC_COOKIE=1 thêm tổ hợp tv-mo (có cookie xem trước pe-tv-thu): chỉ dùng cho PR KHÔNG được đổi
// màn của theme, vì PR dựng theme thì tổ hợp đó khác là đúng.
//
// API giả toàn bộ, không một yêu cầu nào tới backend hay production. Chỉ Google Fonts đi ra mạng (một lần mỗi tệp).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

const GOC = process.env.E2E_BASE_URL ?? '';
test.skip(!GOC, 'ảnh đối chứng cần E2E_BASE_URL trỏ vào máy chủ đã dựng sẵn (xem đầu tệp)');

// Chromium thỉnh thoảng tô vài pixel mép chữ khác hẳn màu giữa hai lượt tải của CÙNG bản dựng (chữ không khử răng
// cưa trên máy này). Không đếm bù: thử lại bằng trình duyệt mới, vẫn đòi 0 pixel. Khác THẬT thì trượt cả ba lượt;
// "flaky" ở dòng tổng = khớp ở lượt sau.
test.describe.configure({ retries: 2 });

test.use({
  locale: 'vi-VN',
  timezoneId: 'Asia/Ho_Chi_Minh',
  colorScheme: 'light',
  // Giảm chuyển động: engine Góc học ngừng gõ mã, lá rơi, đếm số — thứ `animations: 'disabled'` không dừng được.
  contextOptions: { reducedMotion: 'reduce' },
  // WebGL chạy GPU thật trên Windows (chuỗi renderer in ra ở dưới), còn GHÉP LỚP thì tắt GPU: đo 08/12 trên Góc
  // học (lọc + mặt nạ + blur), 8 lượt chụp cùng một bản dựng ra 7 ảnh khác nhau khi GPU ghép, 1 ảnh khi tắt.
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

// `threshold` mặc định của Playwright là 0,2, tức một pixel lệch tới ~75 mức xanh lá vẫn tính là "giống": đổi
// --amber 16 mức thì cả trang chủ vẫn "0 pixel khác". 0,008 chỉ tha lệch ±2 mức mỗi kênh, đúng cỡ nhiễu đo được ở
// rìa nút bo góc của trang 404 (trình duyệt vừa mở tô khác trình duyệt đã chạy vài chục trang: 62 pixel, <= 2 mức).
const NGUONG_MAU = 0.008;

type Trang = {
  ten: string;
  url: string;
  /** Phần tử chỉ có khi màn đã dựng xong: thiếu nó là đang chụp một màn hỏng. */
  san: (page: Page) => Locator;
  ma?: number;
  /** Trang công khai chụp như khách chưa có phiên. */
  chuaCoPhien?: boolean;
  /** Tài liệu tĩnh trong public/: không chạy script đặt `data-theme` trước khi vẽ. */
  tinh?: boolean;
};

const nutChinh = (p: Page) => p.locator('[data-cta="primary"]');
const tieuDe = (p: Page) => p.getByRole('heading', { level: 1 }).first();
const LOI = 'Trang này vừa gặp lỗi';

const TRANG: Trang[] = [
  // Tờ ghi chú đầu tiên của Góc học xuất hiện 5 s sau khi vào phòng: đợi nó, đừng chụp lúc 50/50.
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
  // Sảnh Đấu trường khi máy chủ trận đấu tắt (xem `chan`). Chờ Python nạp xong để dòng trạng thái đứng yên.
  { ten: 'dau-truong', url: '/goc-hoc/may-tinh/arena.html', san: (p) => p.locator('#arPy.ok'), tinh: true },
  { ten: 'bai-python', url: '/lesson/python_advanced?lesson=0', san: nutChinh },
  { ten: 'bai-database', url: '/lesson/database?lesson=0', san: nutChinh },
  { ten: 'bai-database-nc', url: '/lesson/database_advanced?lesson=0', san: nutChinh },
  { ten: 'bai-ml', url: '/lesson/machine_learning?lesson=0', san: nutChinh },
  { ten: 'khong-co-trang', url: '/khong-co-trang-nay', san: tieuDe, ma: 404 },
  // error.tsx: tệp bài bị thay bằng một khối bảng không có cột (xem `chan`) nên màn đọc ném ngay khi dựng.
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

/** Câu trả lời cố định cho mọi đường API mà các màn trên hỏi tới. */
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
  if (duong === '/api/achievements') return { ok: true, achievements: [{ code: 'a', name: 'Bài đầu tiên', unlocked: true }] };
  if (duong === '/api/leaderboard') return { ok: true, entries: [{ rank: 1, name: 'Khách thử', value: 120, is_me: true }] };
  // Góc học đọc số bằng MỘT lượt gọi gộp (#112); ghép từ đúng năm câu trả lời trên để ảnh đối chứng không đổi.
  if (duong === '/api/me/overview')
    return {
      ok: true,
      name: 'Khách thử',
      xp: 120,
      streak: 3,
      enrolled: (duLieuGia('/api/enrolled') as { enrolled: unknown[] }).enrolled,
      achievements: (duLieuGia('/api/achievements') as { achievements: unknown[] }).achievements,
      leaderboard: { entries: (duLieuGia('/api/leaderboard') as { entries: unknown[] }).entries, me: null },
      mastered_units: { python_advanced: [] },
      study_days: [],
    };
  if (duong === '/api/events/consent') return { ok: true, shouldAsk: false, granted: false, version: 1 };
  return { ok: true };
}

// Google Fonts đi qua MỘT kho trong tiến trình: tải thật một lần rồi phát lại. Để mạng quyết lúc nào tệp phông về
// thì cùng một bản dựng ra vài pixel khác (đo 08/12, trang 404: 2 biến thể trong 24 lượt; phát từ kho: 1 trong 36).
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

/** Mọi yêu cầu ra khỏi máy chủ đang đo đi qua đây: API → dữ liệu giả, phông → kho, còn lại → huỷ. */
async function chan(route: Route, lot: string[], phongHong: string[]) {
  const req = route.request();
  const url = new URL(req.url());
  const goc = new URL(GOC).origin;
  if (url.pathname === '/static/courses/database/lessons/2.json')
    return route.fulfill({ json: { title: 'Bài hỏng cố ý', contentJson: { step_1: { read: [[{ type: 'table' }]] } } } });
  // Máy chủ trận đấu coi như tắt: sảnh Đấu trường có một trạng thái đứng yên cho đúng tình huống đó. Dòng này đứng TRƯỚC
  // dòng cho đi cùng gốc, để kết quả không phụ thuộc E2E_BASE_URL có cùng gốc với API hay không.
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
          // Cảnh Góc học, đồng hồ của Máy tính và các câu "hôm nay" đọc giờ máy: ghim lại.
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
                  localStorage.setItem('pe_access', 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s'); // token tài khoản thật (T-03)
                  document.cookie = 'pe_has_session=1; path=/';
                }
              } catch {
                /* khung sandbox không có lưu trữ */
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

          // Đo nhầm tổ hợp (khoá localStorage đổi tên) hay đo hai trang lỗi giống nhau đều cho "0 khác" giả.
          if (!tr.tinh) expect(await page.locator('html').getAttribute('data-theme')).toBe(th.theme ? 'thien-van' : null);
          if (tr.ten !== 'trang-loi') await expect(page.getByRole('heading', { name: LOI })).toHaveCount(0);
          expect(phongHong, 'phông Google không tải được: ảnh sẽ dùng phông dự phòng, đo lại').toEqual([]);

          await expect(page).toHaveScreenshot(`${tr.ten}-${th.ten}-${rong}.png`, {
            fullPage: true,
            maxDiffPixels: 0,
            threshold: NGUONG_MAU,
            animations: 'disabled',
            caret: 'hide',
            // Thước tổng quan của Monaco (dải hẹp mép phải ô soạn mã) vẽ có hoặc không tuỳ lượt tải: 560 pixel khác
            // giữa hai lượt trên CÙNG bản dựng. Che đúng dải đó, không che gì khác.
            mask: [page.locator('.monaco-editor .decorationsOverviewRuler')],
            timeout: 30_000,
          });
          expect(lot, 'trang gọi ra một máy lạ (đã huỷ)').toEqual([]);
        });
      }
    });
  }
}
