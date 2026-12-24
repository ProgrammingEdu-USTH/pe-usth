// #34 · node scripts/do-dien-thoai.mjs > so-do.md
// Chi tiết cách đọc và giới hạn ở scripts/do-dien-thoai.md.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const here = fileURLToPath(import.meta.url);
const requireFrontend = createRequire(new URL('../frontend/package.json', import.meta.url));
const origin = 'https://www.programmingedu.io.vn';
const api = 'https://api.programmingedu.io.vn';
const runs = 3;
const timeout = 90_000;
const idle = 5000;
const profile = { width: 390, height: 844, cpu: 4, latency: 150, bps: 1_600_000 };
export const pages = new Map([
  ['/', '#app .snote'],
  ['/lo-trinh', 'h1'],
  ['/bookshelf/python', 'a[href*="/lesson/python_advanced"]'],
  ['/lesson/python_advanced?lesson=0', '[data-cta="primary"]'],
  ['/quan-may', '#view > *'],
  ['/ide', 'textarea[aria-label="Mã Python"]'],
  ['/login', 'input[type="password"]'],
]);

// Chặn theo cả đường dẫn lẫn máy chủ. Kể cả GET /auth/guest cũng không được ra mạng.
export function policy(url, method) {
  const u = new URL(url);
  if (u.origin === api || /^\/(api|auth|health)(\/|$)/i.test(u.pathname)) return 'mock';
  if (method !== 'GET' && method !== 'HEAD') return 'block';
  if (u.origin === origin || ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(u.origin)) return 'read';
  return 'block';
}

// Cùng dạng với frontend/e2e/doi-chung.spec.ts. Dữ liệu bài thật, tài khoản giả.
export function fixture(path) {
  if (path.startsWith('/auth/')) return { ok: true, access: 'fx', refreshExpiresIn: 86400 };
  if (path.endsWith('/lessons/1/content')) {
    const lesson = requireFrontend('../scripts/pe-da/out/lessons/001-PY01.json');
    return { ok: true, completed: false, lesson: {
      title: lesson.title, xpReward: lesson.xp_reward, contentJson: lesson.content_json,
    } };
  }
  const stats = { xp: 120, streak: 3 };
  const name = 'Khách thử';
  const enrolled = [{
    id: 'python_advanced', courseId: 'python_advanced',
    totalLessons: requireFrontend('./src/lib/curricula.json').LESSON_META.python_advanced.length,
    completedLessons: 0, completedLessonNumbers: [], progress: 0,
  }];
  const data = {
    '/api/user': { id: 1, role: 'student', email: 'fx@guest.local', name },
    '/api/events/consent': { shouldAsk: false, granted: false, version: 1 },
    '/api/enrolled': { enrolled },
    '/api/stats': stats,
    '/api/achievements': { achievements: [] },
    '/api/leaderboard': { entries: [] },
    '/api/me/overview': { ...stats, name, enrolled, achievements: [], leaderboard: { entries: [], me: null },
      mastered_units: { python_advanced: [] }, study_days: [] },
  };
  return { ok: true, ...data[path] };
}

export async function intercept(route) {
  const req = route.request();
  const action = policy(req.url(), req.method());
  if (action === 'read') return route.continue();
  if (action === 'block') return route.abort('blockedbyclient');
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS',
    'access-control-allow-headers': req.headers()['access-control-request-headers'] || 'authorization,content-type',
  };
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  return route.fulfill({ headers, json: fixture(new URL(req.url()).pathname) });
}

export function busy(before, after) {
  // CDP trả giây. Giữ chênh lệch đến micro giây để không xoá mất các tác vụ dưới 0,5 ms.
  const elapsedUs = Math.round((after.Timestamp - before.Timestamp) * 1e6);
  const taskUs = Math.round((after.TaskDuration - before.TaskDuration) * 1e6);
  if (!(elapsedUs >= (idle - 50) * 1000 && elapsedUs < 6e6 && taskUs >= 0 && taskUs <= elapsedUs))
    throw new Error('Cửa sổ đo TaskDuration không hợp lệ');
  return { taskUs, elapsedUs, busyMs: taskUs * idle / elapsedUs, elapsedMs: elapsedUs / 1000 };
}

// Chỉ định dạng sau khi lấy trung vị. Phân biệt số 0 với tỉ lệ dương rất nhỏ.
function busyCells(ms) {
  const percent = ms * 100 / idle;
  return [ms.toFixed(ms < 1 ? 3 : 1), percent > 0 && percent < 0.01 ? '<0.01' : percent.toFixed(2)];
}

export async function throttle(cdp) {
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: profile.latency,
    downloadThroughput: profile.bps / 8, uploadThroughput: profile.bps / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
  await cdp.send('Performance.enable');
}

async function measure(browser, path) {
  if (!pages.has(path)) throw new Error('Đường dẫn ngoài danh sách');
  const startedAt = new Date().toISOString();
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', colorScheme: 'light',
    reducedMotion: 'no-preference',
  });
  await context.route('**/*', intercept);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(loggedIn => {
    if (window !== window.top) return;
    window.__peLcp = 0;
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) window.__peLcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    localStorage.setItem('theme', 'light');
    sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1');
    if (loggedIn) {
      localStorage.setItem('pe_access', 'fx');
      document.cookie = 'pe_has_session=1; path=/';
    }
  }, path !== '/login');

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await throttle(cdp);

  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const network = [];
  const mocked = new Set();
  const blocked = new Set();
  context.on('request', r => {
    const u = new URL(r.url());
    if (!['http:', 'https:'].includes(u.protocol)) return;
    switch (policy(r.url(), r.method())) {
      case 'read': network.push(r); break;
      case 'mock': mocked.add(u.pathname); break;
      default: blocked.add(u.hostname + u.pathname);
    }
  });
  const res = await page.goto(origin + path, { waitUntil: 'load', timeout: 60_000 });
  if (res?.status() !== 200) throw new Error('HTTP ' + res?.status());
  await page.locator(pages.get(path)).first().waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 45_000 });
  // Không dùng requestAnimationFrame vì bản thân việc đếm khung cũng gây tải.
  const before = await metrics();
  await sleep(idle);
  const usage = busy(before, await metrics());
  const idleStartMs = Math.round((before.Timestamp - before.NavigationStart) * 1000);
  if (!(idleStartMs >= 0)) throw new Error('Thiếu mốc bắt đầu điều hướng');
  const state = await page.evaluate(() => ({
    lcpMs: Math.round(window.__peLcp), build: document.querySelector('meta[name="pe-build"]')?.content,
    visibility: document.visibilityState, error: document.body.innerText.includes('Trang này vừa gặp lỗi'), url: location.pathname + location.search,
  }));
  if (state.visibility !== 'visible' || !state.lcpMs || state.error || state.url !== path || !await page.locator(pages.get(path)).first().isVisible())
    throw new Error('Trang sai, chưa sẵn sàng hoặc thiếu LCP: ' + JSON.stringify(state));
  const requests = network.length;
  let bytes = 0;
  const failed = [];
  for (const req of network.slice()) {
    const response = await req.response();
    if (!response || response.status() >= 400) failed.push(new URL(req.url()).pathname);
    if (response) {
      const size = await req.sizes();
      bytes += size.responseHeadersSize + size.responseBodySize;
    }
  }
  if (!bytes || !requests) throw new Error('Thiếu số liệu mạng');
  return {
    path, startedAt, profile, ...state, idleStartMs, ...usage, bytes, requests,
    mocked: [...mocked], blocked: [...blocked], failed, chromium: browser.version(),
  };
}

async function trial(path) {
  const { chromium } = requireFrontend('playwright');
  const browser = await chromium.launch();
  try {
    return await measure(browser, path);
  } finally {
    await browser.close();
  }
}

export function sample(path, spawn = spawnSync) {
  // Hạn giờ ở tiến trình cha để còn thoát được khi Chromium hay giao thức CDP bị treo.
  const child = spawn(process.execPath, [here, '--trial', path], {
    timeout, encoding: 'utf8', killSignal: 'SIGKILL',
  });
  if (child.error || child.status !== 0)
    throw new Error(child.error?.message || child.stderr.trim() || 'Lượt đo bị ngắt');
  return JSON.parse(child.stdout);
}

export function median(rows) {
  if (rows.length !== runs || new Set(rows.map(r => r.path)).size !== 1)
    throw new Error('Cần đủ ba lượt cùng trang');
  if (new Set(rows.map(r => r.build)).size !== 1) throw new Error('Bản dựng thay đổi giữa các lượt');
  // Một tệp lỗi có thể làm cả LCP và số byte nhỏ bất thường.
  if (rows.some(r => r.failed?.length || r.blocked?.length))
    throw new Error('Có tài nguyên lỗi hoặc bị chặn, xem nhật ký');
  const result = {};
  for (const key of ['lcpMs', 'busyMs', 'bytes', 'requests']) {
    const values = rows.map(r => r[key]);
    if (!values.every(v => Number.isFinite(v) && (key === 'busyMs' ? v >= 0 && v <= idle : v > 0)))
      throw new Error('Số đo không hợp lệ: ' + key);
    result[key] = values.sort((a, b) => a - b)[1];
  }
  return result;
}

export function report(take = sample, print = console.log, log = console.error) {
  let ok = true;
  const builds = new Set();
  print('Điện thoại giả lập 390×844 · CPU 4× · 150 ms · 1,6 Mbps · trung vị 3 lượt · API giả, chưa đo máy thật.\n');
  print('| Trang | LCP (ms) | Bận / 5 s (ms) | Bận (%) | Byte | Yêu cầu |');
  print('|---|---:|---:|---:|---:|---:|');
  for (const path of pages.keys()) {
    const results = [];
    for (let n = 1; n <= runs; n++) {
      try {
        const r = take(path);
        if (r.path !== path) throw new Error('Sai trang cần đo');
        if (r.build) builds.add(r.build);
        log(JSON.stringify({ n, ...r }));
        results.push(r);
      } catch (err) {
        log(JSON.stringify({ path, n, error: err.message }));
      }
    }
    try {
      const { lcpMs, busyMs, bytes, requests } = median(results);
      print('| `' + path + '` | ' + [lcpMs, ...busyCells(busyMs), bytes, requests].join(' | ') + ' |');
    } catch (err) {
      ok = false;
      print('| `' + path + '` | ' + err.message + ' | — | — | — | — |');
    }
  }
  if (builds.size) print('\nBản dựng có thẻ pe-build · ' + [...builds].join(', '));
  if (builds.size > 1) print('Cần đo lại vì bản dựng đã thay đổi trong lúc đo.');
  return ok && builds.size <= 1;
}

if (process.argv[1] === here) {
  if (process.argv[2] === '--trial') console.log(JSON.stringify(await trial(process.argv[3])));
  else {
    // Báo một lần ở máy mới thay vì khởi chạy 21 tiến trình đều thiếu Playwright.
    try {
      requireFrontend.resolve('playwright');
    } catch {
      console.error('Cài từ thư mục frontend bằng npm ci và npx playwright install chromium --only-shell.');
      process.exitCode = 2;
    }
    if (!process.exitCode && !report()) process.exitCode = 1;
  }
}
