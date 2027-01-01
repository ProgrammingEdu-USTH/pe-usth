/**
 * Kịch bản tải "hành trình học" cho pilot — N người CÙNG MỘT IP (mô phỏng NAT của trường).
 * Mỗi người: đăng ký -> xem khoá -> ghi danh -> mở 3 bài -> hoàn thành bài 1 -> tổng quan
 * -> đăng nhập lại (mô phỏng quay lại từ máy khác).
 * Người đến rải đều trong --ramp giây (mặc định 60: cả lớp vào trong phút đầu giờ).
 *
 *   node journey.js --users 40 --ramp 60 --base http://127.0.0.1:5000 --tag run1
 * KHÔNG trỏ vào production.
 */
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const BASE = arg('base', 'http://127.0.0.1:5000');
if (/programmingedu|onrender|vercel/.test(BASE)) { console.error('Từ chối: không chạy vào production.'); process.exit(2); }
const N = Number(arg('users', 10));
const RAMP = Number(arg('ramp', 60)) * 1000;
const TAG = arg('tag', 'run');
const COURSE = 'python_advanced';
const PASS = 'Lt-' + Math.random().toString(36).slice(2) + 'A1!';

const rec = {}; // bước -> { status: {code: n}, lat: [] }
function note(step, code, ms) {
  const r = (rec[step] ||= { status: {}, lat: [] });
  r.status[code] = (r.status[code] || 0) + 1;
  r.lat.push(ms);
}
async function call(step, method, path, body, token) {
  const t = performance.now();
  let code;
  try {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60_000),
    });
    code = res.status;
    const txt = await res.text();
    note(step, code, performance.now() - t);
    try { return { code, json: JSON.parse(txt) }; } catch { return { code, json: null }; }
  } catch (e) {
    code = e.name === 'TimeoutError' ? 'timeout' : 'neterr';
    note(step, code, performance.now() - t);
    return { code, json: null };
  }
}
const tokenOf = (j) => j && (j.access || j.accessToken || j.access_token || j.token || (j.data && (j.data.access || j.data.accessToken)));

const done = { full: 0 };
async function learner(i) {
  const email = `lt-${TAG}-${i}@pe-loadtest.local`;
  const reg = await call('1 đăng ký', 'POST', '/auth/register', { name: 'LT ' + i, email, password: PASS });
  let tok = tokenOf(reg.json);
  if (!tok) return;
  await call('2 xem khoá', 'GET', '/api/courses', null, tok);
  await call('3 ghi danh', 'POST', `/api/courses/${COURSE}/enroll`, {}, tok);
  for (const n of [1, 2, 3]) await call('4 mở bài', 'GET', `/api/courses/${COURSE}/lessons/${n}/content`, null, tok);
  await call('5 hoàn thành bài', 'POST', '/api/lessons/1/complete', { courseId: COURSE }, tok);
  await call('6 tổng quan', 'GET', '/api/me/overview', null, tok);
  const lg = await call('7 đăng nhập lại', 'POST', '/auth/login', { email, password: PASS });
  if (tokenOf(lg.json)) {
    const ov = await call('8 tiến độ máy khác', 'GET', '/api/enrolled', null, tokenOf(lg.json));
    if (ov.code === 200) done.full++;
  }
}
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };

(async () => {
  const t0 = Date.now();
  await Promise.all(Array.from({ length: N }, (_, i) =>
    new Promise((r) => setTimeout(r, N > 1 ? (RAMP * i) / (N - 1) : 0)).then(() => learner(i))));
  const out = { tag: TAG, users: N, rampS: RAMP / 1000, wallS: (Date.now() - t0) / 1000, fullJourney: done.full, steps: {} };
  let ok = 0, all = 0;
  for (const [k, v] of Object.entries(rec).sort()) {
    const s2 = Object.entries(v.status).filter(([c]) => /^2/.test(c)).reduce((a, [, n]) => a + n, 0);
    ok += s2; all += v.lat.length;
    out.steps[k] = { n: v.lat.length, ok: s2, status: v.status, p50: Math.round(pct(v.lat, 50)), p95: Math.round(pct(v.lat, 95)) };
  }
  out.successRate = all ? +(ok / all * 100).toFixed(1) : 0;
  console.log(JSON.stringify(out, null, 1));
})();
