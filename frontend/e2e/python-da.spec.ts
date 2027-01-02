import { readFileSync } from 'fs';
import { join } from 'path';
import { expect, test, type Page, type Route } from '@playwright/test';

const KHOA_GIAO_DIEN = 'pe-giao-dien';
const KHOA_CHE_DO = 'theme';
const NGUON_GD = readFileSync(join(__dirname, '..', 'src', 'lib', 'giao-dien.ts'), 'utf8');
const KHOA_PHIEN_BAN = /KHOA_PHIEN_BAN_GIAO_DIEN\s*=\s*'([^']+)'/.exec(NGUON_GD)?.[1];
const PHIEN_BAN = /PHIEN_BAN_GIAO_DIEN\s*=\s*(\d+)/.exec(NGUON_GD)?.[1];

const DA_BIET_DUOI_SAN: Record<string, string> = {
  tracePredictInput: 'ô gõ dự đoán của cổng dự đoán: 301×37 ở 390px',
  TryItButton_button: 'liên kết "Thử ngay trong IDE": 185×42 ở 390px',
};

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const GOC = join(__dirname, '..', '..');
const BUNDLE = join(GOC, 'scripts', 'pe-da', 'out', 'lessons.json');

type Row = { lesson_code: string; sort_order: number; title: string; xp_reward: number; content_json: unknown };
const rows: Row[] = JSON.parse(readFileSync(BUNDLE, 'utf8')).lessons;
const theoMa = (ma: string) => {
  const r = rows.find((x) => x.lesson_code === ma);
  if (!r) throw new Error(`bản dựng không có bài ${ma}`);
  return r;
};

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

function lopMienSan(): string[] {
  const nguon = readFileSync(join(__dirname, 'unit', 'dich-bam-vo-bai-hoc.test.mjs'), 'utf8');
  const ten = new Set<string>();
  for (const tenHang of ['CHUA_DO', 'KHONG_CO_DUONG_TOI', 'NGOAI_TAM']) {
    const at = nguon.indexOf(`const ${tenHang} = {`);
    if (at < 0) throw new Error(`dich-bam-vo-bai-hoc.test.mjs không còn \`const ${tenHang}\``);
    const het = nguon.indexOf('\n};', at);
    for (const m of nguon.slice(at, het).matchAll(/^ {2}'([^']+)':/gm))
      for (const c of m[1].matchAll(/\.([A-Za-z_][\w-]*)/g)) ten.add(c[1]);
  }
  if (ten.size < 5) throw new Error(`chỉ đọc được ${ten.size} lớp miễn sàn — phép đọc trượt?`);
  return [...ten];
}

const TOKEN_NGUOI_DUNG = 'h.eyJzdWIiOjEsImxvYWkiOiJuZ3VvaS1kdW5nIiwiZW1haWwiOiJmeEB4LnZuIn0.s';

async function mockApi(page: Page, loi: string[]) {
  const cors = { 'Access-Control-Allow-Origin': 'http://localhost:3000', 'Access-Control-Allow-Credentials': 'true' };
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Headers': 'authorization,content-type',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE',
        },
      });
    if (p.startsWith('/auth/')) return json(route, { access: TOKEN_NGUOI_DUNG, refreshExpiresIn: 86400 });
    if (p === '/api/user') return json(route, { ok: true, id: 1, role: 'user', email: 'fx@x.vn', name: 'Người thử' });
    if (p === '/api/enrolled')
      return json(route, {
        ok: true,
        enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length, completedLessons: 0, progress: 0 }],
      });
    if (p === '/api/stats') return json(route, { ok: true, streak: 3 });
    if (p.startsWith('/api/events/consent')) return json(route, { ok: true, shouldAsk: false, granted: false, version: 0 });
    if (p.startsWith('/api/events')) return json(route, { ok: true, refused: 'no-consent' }, 202);
    const noiDung = /^\/api\/courses\/python_advanced\/lessons\/(\d+)\/content$/.exec(p);
    if (noiDung) {
      const r = rows.find((x) => x.sort_order === Number(noiDung[1]));
      if (!r) return json(route, { ok: false, message: 'Không có bài' }, 404);
      return json(route, { ok: true, completed: false, lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
    }
    loi.push(`API chưa giả: ${req.method()} ${p}`);
    return json(route, { ok: true });
  });
}

const BAI = ['PY01', 'NP02'] as const;
const GIAO_DIEN = ['lofi', 'thien-van'] as const;
const CHE_DO = ['sang', 'toi'] as const;
const KHO = [
  { ten: '390x844', width: 390, height: 844 },
  { ten: '1280x720', width: 1280, height: 720 },
] as const;

for (const ma of BAI)
  for (const gd of GIAO_DIEN)
    for (const cd of CHE_DO)
      for (const kho of KHO) {
        test(`pe-da ${ma} · ${gd} · ${cd} · ${kho.ten}`, async ({ page }) => {
          const hang = theoMa(ma);
          const consoleErrors: string[] = [];
          const apiLa: string[] = [];
          page.on('console', (m) => {
            if (m.type() === 'error') consoleErrors.push(m.text());
          });
          page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
          await page.setViewportSize({ width: kho.width, height: kho.height });
          await mockApi(page, apiLa);
          await page.addInitScript((a) => localStorage.setItem('pe_access', a), TOKEN_NGUOI_DUNG);
          await page.addInitScript(
            ([kg, kc, giaoDien, cheDo, kpb, pb]) => {
              try {
                localStorage.setItem(kc, cheDo === 'toi' ? 'dark' : 'light');
                if (giaoDien === 'lofi') localStorage.removeItem(kg);
                else {
                  localStorage.setItem(kg, giaoDien);
                  if (kpb && pb) localStorage.setItem(kpb, pb);
                }
              } catch {
              }
            },
            [KHOA_GIAO_DIEN, KHOA_CHE_DO, gd, cd, KHOA_PHIEN_BAN ?? '', PHIEN_BAN ?? ''] as const,
          );

          await page.goto(`/lesson/python_advanced?lesson=${hang.sort_order - 1}`);
          await expect(page.locator('[data-cta="primary"]')).toBeVisible({ timeout: 120_000 });

          const ap = await page.evaluate(() => ({
            theme: document.documentElement.getAttribute('data-theme'),
            dark: document.body.classList.contains('dark'),
          }));
          expect(ap.theme, 'data-theme trên <html>').toBe(gd === 'lofi' ? null : gd);
          expect(ap.dark, 'body.dark').toBe(cd === 'toi');
          if (process.env.E2E_SHOT) {
            await page.waitForTimeout(900);
            await page.screenshot({ path: join(process.env.E2E_SHOT, `${ma}-${gd}-${cd}-${kho.ten}.png`) });
          }

          const tran = await page.evaluate(() => {
            const vw = document.documentElement.clientWidth;
            return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw;
          });
          expect(tran, 'tràn ngang (px)').toBeLessThanOrEqual(0);

          if (kho.width < 600) {
            const cuon = await page.evaluate(async () => {
              const cao = document.documentElement.scrollHeight - innerHeight;
              window.scrollTo(0, Math.min(400, cao));
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              const bar = document.querySelector('header[class*="topBar"]');
              return { y: bar ? Math.round(bar.getBoundingClientRect().top) : null, scrollY: Math.round(scrollY), cao };
            });
            expect(cuon.y, 'không tìm thấy header.topBar').not.toBeNull();
            expect(cuon.y, `thanh trên y sau khi cuộn ${cuon.scrollY}px (trang cao dư ${cuon.cao}px)`).toBe(0);
            await page.evaluate(() => window.scrollTo(0, 0));
          }

          const mien = lopMienSan();
          const demDichBam = async (nhan: string) => {
            if (kho.width >= 1024) return;
            await page.waitForTimeout(700);
            const nho = await page.evaluate(({ lop, biet }) => {
              const lopCua = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/);
              const duocMien = (el: Element) =>
                lopCua(el).some((c) => lop.some((n) => c === n || c.includes('_' + n + '__') || c.endsWith('__' + n)) || biet.some((n) => {
                  const [dau, ...duoi] = n.split('_');
                  return duoi.length ? c.includes(dau) && c.endsWith(duoi.join('_')) : c.includes(n);
                }));
              const ra: string[] = [];
              for (const el of document.querySelectorAll<HTMLElement>(
                'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]',
              )) {
                const cs = getComputedStyle(el);
                if (cs.visibility === 'hidden' || cs.display === 'none') continue;
                if (el.tagName === 'INPUT' && el.closest('label') && (cs.opacity === '0' || el.offsetWidth < 2)) continue;
                if (el.offsetWidth === 0 && el.offsetHeight === 0) continue;
                if (el.offsetWidth >= 44 && el.offsetHeight >= 44) continue;
                let cha: Element | null = el;
                let mienTru = false;
                while (cha && cha !== document.body) {
                  if (duocMien(cha)) { mienTru = true; break; }
                  cha = cha.parentElement;
                }
                if (mienTru) continue;
                ra.push(`<${el.tagName.toLowerCase()} class="${(el.getAttribute('class') ?? '').slice(0, 60)}"> ${el.offsetWidth}×${el.offsetHeight} «${(el.textContent ?? '').trim().slice(0, 24)}»`);
              }
              return ra;
            }, { lop: mien, biet: Object.keys(DA_BIET_DUOI_SAN) });
            expect(nho, `${nhan}: đích bấm dưới 44×44 ngoài danh sách miễn của dich-bam-vo-bai-hoc`).toEqual([]);
          };
          await demDichBam('màn đầu');

          const MAN_TOI_DA = 24;
          let khoang: { codeBottom: number; aTop: number } | null = null;
          const vet: string[] = [];
          for (let i = 0; i < MAN_TOI_DA && !khoang; i++) {
            khoang = await page.evaluate(() => {
              const the = [...document.querySelectorAll('*')].find(
                (e) => e.children.length === 0 && (e.textContent ?? '').trim() === 'đoạn code của câu hỏi',
              );
              if (!the) return null;
              let khoi: Element | null = the;
              while (khoi && !khoi.parentElement?.querySelector('[role="radio"], [role="radiogroup"], button[class*="optionCard"], [class*="optionCard"]'))
                khoi = khoi.parentElement;
              if (!khoi || !khoi.parentElement) return null;
              const a = khoi.parentElement.querySelector('[class*="optionCard"], [role="radio"]');
              if (!a) return null;
              return { codeBottom: khoi.getBoundingClientRect().bottom, aTop: a.getBoundingClientRect().top };
            });
            if (khoang) break;
            const nut = page.locator('[data-cta="primary"]');
            vet.push(`${i}:${((await nut.textContent()) ?? '').trim()}${(await nut.isEnabled()) ? '' : '(tắt)'}`);
            if (!(await nut.isEnabled())) {
              const the = page.locator('[class*="optionCard"]').first();
              if (!(await the.count())) break;
              await the.click();
              if (!(await nut.isEnabled())) break;
            }
            await nut.click();
            await page.waitForTimeout(120);
          }
          expect(khoang, `không tới được màn trắc nghiệm có khối code — vết nút chính: ${vet.join(' | ')}`).not.toBeNull();
          if (khoang) {
            expect(
              Math.round(khoang.aTop - khoang.codeBottom),
              `khoảng cách đáy khối code → phương án A (code ${Math.round(khoang.codeBottom)}, A ${Math.round(khoang.aTop)})`,
            ).toBeGreaterThanOrEqual(8);
          }
          await demDichBam('màn trắc nghiệm');

          const baoCao = await page.evaluate(() => {
            const an = document.getAnimations().filter((a) => a.playState === 'running');
            return { dangChay: an.length, voHan: an.filter((a) => a.effect?.getComputedTiming().iterations === Infinity).length };
          });
          test.info().annotations.push({ type: 'hoat-anh', description: `đang chạy ${baoCao.dangChay}, vô hạn ${baoCao.voHan}` });

          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.waitForTimeout(400);
          const conChay = await page.evaluate(() =>
            document
              .getAnimations()
              .filter((a) => a.playState === 'running')
              .map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.id ?? '?'),
          );
          expect(conChay, 'hoạt ảnh còn chạy dưới prefers-reduced-motion').toEqual([]);

          expect(consoleErrors, 'console error').toEqual([]);
          expect(apiLa, 'lời gọi API chưa được giả').toEqual([]);
        });
      }
