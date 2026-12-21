#!/usr/bin/env node
/**
 * SMOKE TEST PRODUCTION, CHỈ ĐỌC (T-04, kế hoạch pilot 2 tuần).
 *
 * ── NÓ TRẢ LỜI CÂU GÌ ───────────────────────────────────────────────────
 * Sau một lần phát hành, người vận hành cần biết trong một phút:
 *   1. Trang chủ có lên không, và nó là BẢN DỰNG NÀO (thẻ `<meta name="pe-build">`).
 *   2. Backend có sống không (`/health`) và DB có với tới được không (`/health/ready`).
 *   3. Lượt gọi đầu (có thể dính cold start của Render) và lượt thứ hai mất bao lâu.
 *   4. Có thứ gì lộ ra mà không nên lộ (`x-powered-by`, stack trace, trường lạ trong body).
 *
 * `check-da-deploy.mjs` đã so SHA của frontend với một nhánh; nó là CẢNH BÁO và không
 * nhìn backend. Tệp này là phép kiểm sau phát hành: ĐỎ khi lệch SHA đã khai, khi DB
 * chết, khi quá hạn giờ.
 *
 * ── NHỮNG GÌ NÓ CỐ Ý KHÔNG LÀM ──────────────────────────────────────────
 * Chỉ GET, không cookie, không token, không POST, không đăng nhập. Không mở trang bài
 * học và không gọi route `/api/*` nào: theo AGENTS.md, mở trang bài học hay một lời gọi
 * `apiFetch` gặp 401 là TẠO tài khoản khách, tức một phép đo CÓ GHI vào DB production.
 * Mỗi lần chạy là 5 request (trang chủ ×2, /health ×2, /health/ready ×1). Không chạy
 * nó theo vòng lặp dày: đây không phải bộ giám sát và càng không phải kiểm thử tải.
 *
 * ── SHA BẢN DỰNG BACKEND ────────────────────────────────────────────────
 * Tới 20/12/2026 `/health` chỉ trả `{status, message, db}`. Từ T-06 (#142) nó trả thêm
 * `build`: 7 ký tự của RENDER_GIT_COMMIT, hoặc `unknown` khi máy chủ không biết mình là bản
 * nào. Script đọc `build`/`sha`/`commit` trong body NẾU có; thiếu hoặc `unknown` thì in
 * "CHƯA ĐO ĐƯỢC" và KHÔNG đỏ, trừ khi gọi kèm `--doi-backend-sha`. Không đoán SHA backend
 * từ bất kỳ thứ gì khác. Production còn chạy bản trước T-06 thì vẫn ra "chưa đo".
 *
 * ── MÃ THOÁT ────────────────────────────────────────────────────────────
 *   0 — mọi phép kiểm đạt (có thể kèm dòng "chưa đo được").
 *   1 — production có vấn đề: mã HTTP sai, DB chết, lệch SHA, quá hạn giờ, lỗi mạng,
 *       lộ thông tin.
 *   2 — gọi sai tham số (script không đo gì).
 * Một lỗi mạng từ CHÍNH máy chạy (proxy chặn, mất mạng) cũng ra 1: script không phân
 * biệt được hai chuyện đó từ bên ngoài, nên nó in nguyên văn lỗi để người đọc quyết.
 *
 * Chạy:
 *   node scripts/smoke-prod.mjs                         # chỉ báo, không đòi SHA
 *   node scripts/smoke-prod.mjs --sha <SHA của main>    # đỏ nếu frontend lệch
 *   node scripts/smoke-prod.mjs --sha <SHA> --doi-backend-sha
 *   node scripts/smoke-prod.mjs --json
 * Tham số khác: --frontend <url> --backend <url> --timeout <ms> (mặc định 30000:
 * Render gói miễn phí có thể mất gần một phút để thức dậy; quá hạn thì đỏ và in rõ).
 * Kiểm thử bằng fetch giả: node --test scripts/smoke-prod.test.mjs
 * Sau proxy (HTTPS_PROXY): fetch có sẵn của Node KHÔNG đọc biến proxy, nên mọi lượt
 * báo ENOTFOUND. Chạy kèm NODE_USE_ENV_PROXY=1 (Node >= 22.21).
 */
import { fileURLToPath } from 'node:url';

export const MAC_DINH = {
  frontend: 'https://www.programmingedu.io.vn/',
  backend: 'https://api.programmingedu.io.vn',
  timeoutMs: 30_000,
};

/** Các khoá `/health` được phép trả. Khoá lạ (vd. `error`) là dấu lộ thông tin. */
const KHOA_HEALTH = new Set(['status', 'message', 'db', 'build', 'sha', 'commit', 'version']);
const KHOA_SHA = ['build', 'sha', 'commit'];

/** SHA so theo TIỀN TỐ: frontend nhúng 7 ký tự, người gọi có thể đưa 40. */
export function cungSha(a, b) {
  if (!a || !b) return false;
  const x = String(a).toLowerCase();
  const y = String(b).toLowerCase();
  const n = Math.min(x.length, y.length);
  return n >= 7 && x.slice(0, n) === y.slice(0, n);
}

export function docShaTrang(html) {
  const m = html.match(/<meta\s+name="pe-build"\s+content="([^"]*)"/);
  return m ? m[1] : null;
}

function coStackTrace(text) {
  return /\n\s+at\s+\S+.*\(.*:\d+:\d+\)/.test(text) || /PrismaClient\w*Error/.test(text);
}

/**
 * Một GET có hạn giờ. Không bao giờ ném: lỗi thành `{ loi }` để bảng kết quả đủ hàng.
 * `connection: close` để tiến trình thoát ngay (xem chú thích trong check-da-deploy.mjs).
 */
async function get(url, { fetchImpl, now, timeoutMs }) {
  const ac = new AbortController();
  const t0 = now();
  let hen;
  const het = new Promise((_, reject) => {
    hen = setTimeout(() => {
      ac.abort();
      reject(Object.assign(new Error(`quá hạn ${timeoutMs} ms`), { quaHan: true }));
    }, timeoutMs);
  });
  try {
    const res = await Promise.race([
      fetchImpl(url, {
        method: 'GET',
        redirect: 'follow',
        signal: ac.signal,
        // Header HTTP chỉ nhận ký tự ≤ 255: user-agent có chữ Việt làm fetch thật NÉM
        // trước khi gửi (đo 20/12/2026, lần chạy production đầu tiên), nên giữ ASCII.
        headers: { connection: 'close', 'user-agent': 'pe-smoke-prod/1 (read-only)' },
      }),
      het,
    ]);
    const body = await Promise.race([res.text(), het]);
    return {
      status: res.status,
      headers: res.headers,
      body,
      ms: Math.round(now() - t0),
    };
  } catch (e) {
    return {
      loi: e?.quaHan ? e.message : `${e?.name ?? 'Error'}: ${e?.cause?.code ?? e?.message ?? e}`,
      quaHan: Boolean(e?.quaHan),
      ms: Math.round(now() - t0),
    };
  } finally {
    clearTimeout(hen);
  }
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Chạy toàn bộ smoke test. Thuần: mọi I/O đi qua `fetchImpl` và `now`, nên test
 * dựng được từng ca (lệch SHA, DB chết, quá hạn) mà không chạm mạng.
 * Trả `{ hang: [{ten, ket: 'dat'|'truot'|'chua-do', chiTiet}], thoat }`.
 */
export async function chaySmoke(opts = {}) {
  const {
    frontend = MAC_DINH.frontend,
    backend = MAC_DINH.backend,
    timeoutMs = MAC_DINH.timeoutMs,
    sha = null,
    doiBackendSha = false,
    fetchImpl = globalThis.fetch,
    now = () => performance.now(),
  } = opts;
  const ctx = { fetchImpl, now, timeoutMs };
  const hang = [];
  const them = (ten, ket, chiTiet) => hang.push({ ten, ket, chiTiet });
  const goc = backend.replace(/\/+$/, '');

  // Tuần tự, không song song: lượt 1 và lượt 2 phải nối đuôi nhau thì "lượt 2"
  // mới đo được service đã thức. Song song thì cả hai cùng chịu cold start.
  const fe1 = await get(frontend, ctx);
  const fe2 = fe1.loi ? null : await get(frontend, ctx);
  const be1 = await get(`${goc}/health`, ctx);
  const be2 = be1.loi ? null : await get(`${goc}/health`, ctx);
  const rd = be1.loi ? null : await get(`${goc}/health/ready`, ctx);

  // ── Frontend ──
  if (fe1.loi) {
    them('Trang chủ trả lời', 'truot', fe1.loi);
  } else {
    them(
      'Trang chủ trả lời',
      fe1.status === 200 ? 'dat' : 'truot',
      `HTTP ${fe1.status} · lượt 1 ${fe1.ms} ms · lượt 2 ${fe2?.loi ? fe2.loi : `${fe2.ms} ms`}`,
    );
    if (fe2?.loi) them('Trang chủ lượt 2', 'truot', fe2.loi);
    const feSha = docShaTrang(fe1.body);
    if (!feSha) {
      them('SHA bản dựng frontend', 'truot', 'không thấy <meta name="pe-build"> trên trang chủ');
    } else if (feSha === 'dev') {
      them('SHA bản dựng frontend', 'truot', 'pe-build = "dev": bản dựng không có VERCEL_GIT_COMMIT_SHA');
    } else if (!sha) {
      them('SHA bản dựng frontend', 'chua-do', `đang chạy ${feSha}; chưa khai --sha nên không so`);
    } else {
      them(
        'SHA bản dựng frontend',
        cungSha(feSha, sha) ? 'dat' : 'truot',
        `đang chạy ${feSha}, mong đợi ${String(sha).slice(0, 7)}`,
      );
    }
  }

  // ── Backend ──
  if (be1.loi) {
    them('Backend /health trả lời', 'truot', be1.loi);
  } else {
    const j = parseJson(be1.body);
    them(
      'Backend /health trả lời',
      be1.status === 200 && j ? 'dat' : 'truot',
      `HTTP ${be1.status} · lượt 1 ${be1.ms} ms · lượt 2 ${be2?.loi ? be2.loi : `${be2.ms} ms`}` +
        (j ? '' : ' · body không phải JSON'),
    );
    if (be2?.loi) them('Backend /health lượt 2', 'truot', be2.loi);

    if (rd?.loi) {
      them('DB sẵn sàng (/health/ready)', 'truot', rd.loi);
    } else if (rd) {
      const r = parseJson(rd.body);
      const ok = rd.status === 200 && r?.db === 'up';
      them(
        'DB sẵn sàng (/health/ready)',
        ok ? 'dat' : 'truot',
        `HTTP ${rd.status} · db=${r?.db ?? '?'} · ${rd.ms} ms`,
      );
    }

    const beSha = j ? KHOA_SHA.map((k) => j[k]).find((v) => typeof v === 'string' && v) : null;
    if (!beSha || beSha === 'unknown') {
      them(
        'SHA bản dựng backend',
        doiBackendSha ? 'truot' : 'chua-do',
        beSha
          ? '/health báo build=unknown: máy chủ không có RENDER_GIT_COMMIT/BUILD_SHA'
          : '/health chưa trả SHA bản dựng (bản trước T-06)',
      );
    } else if (!sha) {
      them('SHA bản dựng backend', 'chua-do', `đang chạy ${beSha.slice(0, 7)}; chưa khai --sha nên không so`);
    } else {
      them(
        'SHA bản dựng backend',
        cungSha(beSha, sha) ? 'dat' : 'truot',
        `đang chạy ${beSha.slice(0, 7)}, mong đợi ${String(sha).slice(0, 7)}`,
      );
    }

    // ── Lộ thông tin ──
    const lo = [];
    for (const [ten, r] of [['trang chủ', fe1], ['/health', be1], ['/health/ready', rd]]) {
      if (!r || r.loi) continue;
      if (r.headers?.get?.('x-powered-by')) lo.push(`${ten}: x-powered-by=${r.headers.get('x-powered-by')}`);
      if (coStackTrace(r.body)) lo.push(`${ten}: có dấu stack trace trong body`);
    }
    for (const [ten, r] of [['/health', be1], ['/health/ready', rd]]) {
      const o = r && !r.loi ? parseJson(r.body) : null;
      if (!o || typeof o !== 'object') continue;
      const la = Object.keys(o).filter((k) => !KHOA_HEALTH.has(k));
      if (la.length) lo.push(`${ten}: trường lạ ${la.join(', ')}`);
    }
    them('Không lộ thông tin nhạy cảm', lo.length ? 'truot' : 'dat', lo.join(' · ') || 'không thấy x-powered-by, stack trace hay trường lạ');
  }

  const thoat = hang.some((h) => h.ket === 'truot') ? 1 : 0;
  return { hang, thoat };
}

function docThamSo(argv) {
  const o = { json: false, doiBackendSha: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const lay = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} cần một giá trị`);
      return v;
    };
    if (a === '--json') o.json = true;
    else if (a === '--doi-backend-sha') o.doiBackendSha = true;
    else if (a === '--sha') o.sha = lay();
    else if (a === '--frontend') o.frontend = lay();
    else if (a === '--backend') o.backend = lay();
    else if (a === '--timeout') {
      o.timeoutMs = Number(lay());
      if (!Number.isFinite(o.timeoutMs) || o.timeoutMs <= 0) throw new Error('--timeout phải là số ms > 0');
    } else throw new Error(`tham số lạ: ${a}`);
  }
  if (o.sha && !/^[0-9a-f]{7,40}$/i.test(o.sha)) throw new Error('--sha phải là 7–40 ký tự hex');
  return o;
}

async function main() {
  let o;
  try {
    o = docThamSo(process.argv.slice(2));
  } catch (e) {
    console.error(`smoke-prod: ${e.message}`);
    process.exit(2);
  }
  const { hang, thoat } = await chaySmoke(o);
  if (o.json) {
    console.log(JSON.stringify({ luc: new Date().toISOString(), hang, thoat }, null, 2));
  } else {
    const dau = { dat: 'ĐẠT ', truot: 'TRƯỢT', 'chua-do': 'CHƯA ĐO' };
    for (const h of hang) console.log(`${dau[h.ket].padEnd(7)} ${h.ten} — ${h.chiTiet}`);
    console.log(
      thoat === 0
        ? '\nKết luận: production trả lời đúng ở mọi phép kiểm đã đo được.'
        : '\nKết luận: CÓ phép kiểm trượt (xem dòng TRƯỢT).',
    );
  }
  process.exit(thoat);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
