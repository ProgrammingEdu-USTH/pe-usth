#!/usr/bin/env node
/**
 * SMOKE PRODUCTION CHỈ ĐỌC (T-04 của pilot 2 tuần 21/12/2026–03/01/2027).
 *
 * ── VÌ SAO CÓ ─────────────────────────────────────────────────────────────
 * Trước buổi dry-run, người vận hành cần MỘT lệnh trả lời bốn câu mà không phải
 * mở dashboard: frontend có đúng bản đã duyệt không, backend có sống không, DB có
 * sẵn sàng không, và lượt gọi đầu (máy chủ Render free ngủ sau 15 phút) chậm bao
 * nhiêu so với lượt sau. `check-da-deploy.mjs` chỉ trả lời câu đầu, và cố ý chỉ
 * CẢNH BÁO; ở đây người chạy đã nói rõ "tôi sắp mở cửa cho người học", nên lệch
 * bản là ĐỎ.
 *
 * ── NHỮNG GÌ NÓ KHÔNG LÀM, và vì sao ───────────────────────────────────────
 * · Chỉ GET, chỉ ba đường: `/` của frontend, `/health` và `/health/ready` của
 *   backend. Không đăng nhập, không POST, không mở trang bài học: AGENTS.md ghi
 *   một lượt mở bài học trên production là một phép đo CÓ GHI (tạo tài khoản khách).
 * · Không in nội dung lỗi DB, header hay stack trace; chỉ in trạng thái.
 * · Không tải: hai lượt mỗi đường là để đo lượt lạnh và lượt nóng, không phải load test.
 * · Backend CHƯA khai commit đang chạy (việc của T-06). Khi `/health` chưa có trường
 *   `build`, kết quả ghi "chưa biết" và nhắc T-06, KHÔNG coi là đạt cũng không coi
 *   là trượt — một cổng tự bịa dấu build thì còn tệ hơn không có cổng.
 *
 * Mã thoát: 0 đạt · 1 có mục trượt (lệch bản, DB down, 5xx, hết giờ) ·
 *           2 không đo được (mạng hỏng ở cả hai đầu, thiếu thẻ build, thiếu mốc SHA).
 *
 * Chạy:  node scripts/smoke-prod.mjs [--sha <commit>] [--json]
 *          [--frontend <url>] [--api <url>] [--timeout <ms>]
 *   Mặc định --sha là `git rev-parse origin/main` của máy chạy.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MAC_DINH = Object.freeze({
  frontend: 'https://www.programmingedu.io.vn/',
  api: 'https://api.programmingedu.io.vn',
  timeoutMs: 15000,
});

/** Các đường DUY NHẤT script này được gọi. Test đối chiếu danh sách này. */
export function duongKiem(frontend, api) {
  const goc = api.replace(/\/+$/, '');
  return {
    trang: frontend,
    health: `${goc}/health`,
    ready: `${goc}/health/ready`,
  };
}

export function docTheBuild(html) {
  const m = String(html).match(/<meta\s+name="pe-build"\s+content="([^"]*)"/);
  return m && /^[0-9a-f]{7,40}$/.test(m[1]) ? m[1] : null;
}

/** Hai SHA khớp khi cái ngắn hơn là tiền tố của cái dài hơn (thẻ meta luôn 7 ký tự). */
export function cungCommit(a, b) {
  if (!a || !b) return false;
  const [ngan, dai] = a.length <= b.length ? [a, b] : [b, a];
  return ngan.length >= 7 && dai.startsWith(ngan);
}

/**
 * Gọi một đường hai lần (lạnh rồi nóng). `fetchFn` tiêm được để test không cần mạng.
 * Trả về { status, ms: [lanh, nong], body, loi } — `loi` là 'het-gio' | 'mang' | null.
 */
export async function goiHaiLan(url, { fetchFn = fetch, timeoutMs = MAC_DINH.timeoutMs, now = () => performance.now() } = {}) {
  const ms = [];
  let status = null;
  let body = '';
  let loi = null;
  for (let i = 0; i < 2; i += 1) {
    const t0 = now();
    try {
      const res = await fetchFn(url, {
        method: 'GET',
        redirect: 'follow',
        // `connection: close`: không có nó undici giữ socket và tiến trình không
        // thoát ngay (đã đo ở check-da-deploy.mjs).
        headers: { connection: 'close', 'user-agent': 'pe-smoke-prod' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      status = res.status;
      body = await res.text();
      loi = null;
    } catch (e) {
      loi = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'het-gio' : 'mang';
      ms.push(Math.round(now() - t0));
      break; // lượt đầu đã hỏng thì lượt sau không nói thêm gì
    }
    ms.push(Math.round(now() - t0));
  }
  return { status, ms, body, loi };
}

function docJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

/**
 * Hàm thuần: từ ba kết quả gọi và SHA mong đợi, ra danh sách mục và mã thoát.
 * Tách riêng để test được mọi nhánh bằng dữ liệu giả.
 */
export function danhGia({ trang, health, ready }, shaMongDoi) {
  const muc = [];
  const them = (ten, trangThai, chiTiet) => muc.push({ ten, trangThai, chiTiet });

  // 1. Frontend và dấu build
  if (trang.loi) them('frontend', trang.loi === 'het-gio' ? 'truot' : 'khong-do', `không gọi được (${trang.loi})`);
  else if (trang.status >= 400) them('frontend', 'truot', `HTTP ${trang.status}`);
  else {
    const sha = docTheBuild(trang.body);
    if (!shaMongDoi) them('frontend-build', 'khong-do', `production ${sha ?? '?'}; không có SHA mong đợi để so`);
    else if (!sha) them('frontend-build', 'khong-do', 'trang không có thẻ <meta name="pe-build">');
    else if (cungCommit(sha, shaMongDoi)) them('frontend-build', 'dat', `đúng ${sha}`);
    else them('frontend-build', 'truot', `production chạy ${sha}, mong đợi ${shaMongDoi.slice(0, 8)}`);
  }

  // 2. Backend sống + DB theo /health
  if (health.loi) them('backend', health.loi === 'het-gio' ? 'truot' : 'khong-do', `không gọi được /health (${health.loi})`);
  else if (health.status >= 500 || health.status === null) them('backend', 'truot', `/health HTTP ${health.status}`);
  else {
    const j = docJson(health.body);
    if (!j) them('backend', 'truot', '/health không trả JSON');
    else {
      them('backend', 'dat', `/health HTTP ${health.status}`);
      if (j.db === 'down') them('db', 'truot', 'DB báo down');
      else if (j.db === 'up') them('db', 'dat', 'DB up');
      const shaBe = typeof j.build === 'string' ? j.build : null;
      if (!shaBe) them('backend-build', 'chua-biet', 'backend chưa khai commit đang chạy (chờ T-06)');
      else if (!shaMongDoi) them('backend-build', 'khong-do', `backend ${shaBe}; không có SHA mong đợi`);
      else if (cungCommit(shaBe, shaMongDoi)) them('backend-build', 'dat', `đúng ${shaBe.slice(0, 8)}`);
      else them('backend-build', 'truot', `backend chạy ${shaBe.slice(0, 8)}, mong đợi ${shaMongDoi.slice(0, 8)}`);
    }
  }

  // 3. Sẵn sàng nhận người dùng
  if (ready.loi) them('ready', ready.loi === 'het-gio' ? 'truot' : 'khong-do', `không gọi được /health/ready (${ready.loi})`);
  else if (ready.status === 200) them('ready', 'dat', 'sẵn sàng');
  else them('ready', 'truot', `/health/ready HTTP ${ready.status}`);

  const coTruot = muc.some((m) => m.trangThai === 'truot');
  const coKhongDo = muc.some((m) => m.trangThai === 'khong-do');
  const maThoat = coTruot ? 1 : coKhongDo ? 2 : 0;
  return {
    maThoat,
    muc,
    doTre: { trang: trang.ms, health: health.ms, ready: ready.ms },
  };
}

export async function chay({ frontend, api, sha, timeoutMs, fetchFn } = {}) {
  const d = duongKiem(frontend ?? MAC_DINH.frontend, api ?? MAC_DINH.api);
  const opt = { fetchFn, timeoutMs: timeoutMs ?? MAC_DINH.timeoutMs };
  // Tuần tự, không song song: lượt đầu vào /health là lượt đánh thức máy chủ, và
  // đó chính là con số người vận hành cần thấy.
  const trang = await goiHaiLan(d.trang, opt);
  const health = await goiHaiLan(d.health, opt);
  const ready = await goiHaiLan(d.ready, opt);
  return danhGia({ trang, health, ready }, sha);
}

function shaMain() {
  try {
    return execFileSync('git', ['rev-parse', 'origin/main'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function thamSo(argv, ten) {
  const i = argv.indexOf(ten);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

const NHAN = { dat: 'ĐẠT', truot: 'TRƯỢT', 'khong-do': 'KHÔNG ĐO ĐƯỢC', 'chua-biet': 'CHƯA BIẾT' };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const sha = thamSo(argv, '--sha') ?? shaMain();
  const kq = await chay({
    frontend: thamSo(argv, '--frontend'),
    api: thamSo(argv, '--api'),
    sha,
    timeoutMs: thamSo(argv, '--timeout') ? Number(thamSo(argv, '--timeout')) : undefined,
  });
  if (argv.includes('--json')) {
    console.log(JSON.stringify({ shaMongDoi: sha, ...kq }, null, 2));
  } else {
    console.log('SMOKE PRODUCTION (chỉ đọc)');
    console.log(`   mong đợi : ${sha ?? '(không có — truyền --sha)'}`);
    for (const m of kq.muc) console.log(`   ${NHAN[m.trangThai].padEnd(14)} ${m.ten}: ${m.chiTiet}`);
    const f = (a) => (a.length ? a.join(' → ') + ' ms' : '—');
    console.log(`   độ trễ lạnh → nóng: trang ${f(kq.doTre.trang)} · /health ${f(kq.doTre.health)} · /ready ${f(kq.doTre.ready)}`);
    console.log(`   mã thoát ${kq.maThoat}`);
  }
  process.exit(kq.maThoat);
}
