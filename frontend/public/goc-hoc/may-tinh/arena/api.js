// Client gọi backend Arena (src/arena + src/arena-quiz của pe-usth, port từ PE-3d).
//
// Khác bản PE-3d: KHÔNG có phiên đăng nhập riêng của Arena. Máy tính Góc học là iframe CÙNG ORIGIN
// với app Next, nên Arena dùng CHUNG phiên của app — cùng khoá `pe_access` trong localStorage,
// cùng cookie refresh httpOnly mà backend đặt, cùng luật với src/lib/api.ts:
//   - 401 → refresh phiên đang có (gọi `__PE_refreshAccess` của trang cha nếu có, để hai tầng không
//     refresh song song — ROTATE + BLACKLIST làm lượt thứ hai bị 401 và đá người dùng ra oan);
//   - chỉ khi KHÔNG còn phiên (chưa từng có, hoặc refresh trả 401/403) mới tạo tài khoản khách;
//   - refresh lỗi TẠM (mạng, 5xx, 429) thì KHÔNG tạo khách: tạo khách là thay phiên đang học bằng
//     một tài khoản rỗng, tức mất tiến độ (xem bẫy "REFRESH LỖI TẠM LÀ TẠO KHÁCH MỚI").
// Đăng nhập/đăng xuất làm ở app (/login), không làm ở đây.
//
// Đường dẫn: /api/arena/* (gateway thêm prefix /api) và /auth/* ở gốc.

const LS_ACCESS = 'pe_access';
const LS_ORIGIN = 'pe-arena-api-origin';
const HAN_DU_PHONG_GIAY = 8 * 3600; // khớp HAN_DU_PHONG_GIAY của src/lib/api.ts (JWT_REFRESH_EXPIRES mặc định)

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* chế độ riêng tư */ } },
};

/** Trang cha (app Next) nếu cùng origin; mở thẳng /goc-hoc/may-tinh/ thì null. */
function host() {
  try { return window.parent !== window && window.parent.location.origin === location.origin ? window.parent : null; } catch { return null; }
}

/**
 * Origin backend. layout.tsx bơm `window.__PE_API_ORIGIN` vào trang cha (NEXT_PUBLIC_API_URL); trang
 * tĩnh này không có biến môi trường nào, nên đọc từ cha và nhớ lại cho lần mở thẳng sau. Không có
 * gì cả thì đoán: localhost → cổng 5000 của backend dev, nơi khác → cùng origin.
 */
export const API_BASE = (() => {
  let o = null;
  try { o = host()?.__PE_API_ORIGIN || window.__PE_API_ORIGIN || null; } catch { o = null; }
  if (o) ls.set(LS_ORIGIN, o);
  else o = ls.get(LS_ORIGIN) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:5000' : location.origin);
  return String(o).replace(/\/+$/, '');
})();

export class ArenaApiError extends Error {
  constructor(status, message, code, retryAfter, requestId) {
    super(message);
    this.name = 'ArenaApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
    /** `request_id` của gateway: người chơi đọc được mã này cho người vận hành tra log. */
    this.requestId = requestId;
  }
}

/** Thông điệp tiếng Việt theo mã lỗi (backend trả `error.code`, xem all-exceptions.filter.ts). */
export function describe(e) {
  if (!(e instanceof ArenaApiError)) return 'Có lỗi xảy ra, vui lòng thử lại.';
  switch (e.code) {
    case 'ALREADY_IN_MATCH': return 'Bạn đang ở trong một trận khác.';
    case 'CANNOT_JOIN_OWN_ROOM': return 'Không thể vào phòng do chính bạn tạo.';
    case 'ROOM_NOT_FOUND': return 'Không tìm thấy phòng (sai mã, đã hết hạn hoặc đã đủ người).';
    case 'MATCH_NOT_FOUND': return 'Không tìm thấy trận này.';
    case 'MATCH_NOT_ACTIVE': return 'Trận không còn diễn ra (đã hết giờ hoặc kết thúc).';
    case 'MATCH_NOT_WAITING': return 'Trận đã bắt đầu hoặc kết thúc, không thể huỷ.';
    case 'SUBMIT_LIMIT': return 'Bạn đã dùng hết số lần nộp của trận này.';
    case 'PLAYER_DONE': return 'Bạn đã chốt bài, đang chờ đối thủ.';
    case 'NO_SUBMISSION': return 'Hãy nộp ít nhất một bài trước khi chốt.';
    case 'SUBMIT_TOO_FAST': return e.retryAfter ? `Nộp quá nhanh, thử lại sau ${e.retryAfter} giây.` : 'Nộp quá nhanh, vui lòng đợi chút.';
    case 'GRADER_BUSY': case 'GRADER_DISABLED': return 'Hệ thống chấm đang bận, thử lại sau.';
    case 'LOGIN_REQUIRED': return 'Đấu online cần đăng nhập. Tài khoản khách chỉ đấu được với máy.';
    case 'GRADER_OFFLINE': return 'Máy chấm bài đang tắt hoặc mất kết nối — lượt nộp này không bị tính, thử lại sau.';
    case 'QUESTION_CLOSED': return 'Câu này đã hết giờ trả lời.';
    case 'ALREADY_ANSWERED': return 'Bạn đã trả lời câu này rồi.';
    case 'SESSION_TEMP': return 'Chưa gia hạn được phiên đăng nhập (máy chủ bận). Thử lại sau ít phút.';
    default: break;
  }
  if (e.status === 429) return e.retryAfter ? `Thao tác quá nhanh, thử lại sau ${e.retryAfter} giây.` : 'Thao tác quá nhanh, vui lòng thử lại sau.';
  if (e.status === 503) return 'Máy chủ đang bận, thử lại sau.';
  return e.message || 'Có lỗi xảy ra, vui lòng thử lại.';
}

let token = ls.get(LS_ACCESS);
export const hasSession = () => !!(token || ls.get(LS_ACCESS));

/** Hạn phiên (giây) từ body /auth/refresh|/auth/guest — bản rút gọn của hanPhienTuPhanHoi (src/lib/api.ts). */
function hanPhien(d) {
  const exp = d?.expiresAt;
  if (typeof exp === 'string' && !/^\d+$/.test(exp.trim())) {
    const s = Math.floor((Date.parse(exp) - Date.now()) / 1000);
    if (s > 0) return s;
  }
  if (typeof d?.refreshExpiresIn === 'number' && d.refreshExpiresIn > 0) return Math.floor(d.refreshExpiresIn);
  return HAN_DU_PHONG_GIAY;
}
/** Lưu access mới + cookie mốc `pe_has_session` (proxy.ts của Next đọc cờ này), như danhDauPhien. */
function setSession(access, body) {
  token = access;
  ls.set(LS_ACCESS, access);
  try { document.cookie = `pe_has_session=1; path=/; max-age=${hanPhien(body)}; SameSite=Lax`; } catch { /* bỏ qua */ }
}
function clearSession() {
  token = null;
  ls.set(LS_ACCESS, null);
  ls.set('pe_refresh', null);
  try { document.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax'; } catch { /* bỏ qua */ }
}

/** Một lượt fetch có hạn giờ; lỗi mạng/hết giờ → ArenaApiError(status 0). */
async function raw(path, { method = 'GET', body, timeoutMs = 15000, auth = true } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // Đọc lại localStorage mỗi lượt: app ở trang cha có thể vừa refresh / đăng nhập tài khoản khác.
  const t = ls.get(LS_ACCESS) || token;
  if (auth && t) headers.Authorization = `Bearer ${t}`;
  try {
    return await fetch(API_BASE + path, {
      method, headers, credentials: 'include', signal: ctrl.signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (e?.name === 'AbortError') throw new ArenaApiError(0, 'Quá thời gian chờ máy chủ.', 'TIMEOUT');
    throw new ArenaApiError(0, 'Không kết nối được máy chủ Arena.', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Như raw(), nhưng thử lại MỘT lần khi 503 hoặc rớt mạng (Neon "ngủ" làm kết nối đầu quá hạn).
 *  Chỉ cho lệnh đọc — lệnh ghi (ghép trận, nộp bài) không tự lặp lại. */
async function retrying(path, opts = {}) {
  const safe = (opts.method ?? 'GET') === 'GET' || opts.retry;
  try {
    const res = await raw(path, opts);
    if (res.status !== 503 || !safe) return res;
    await wait(Math.min(5, Number(res.headers.get('Retry-After')) || 1.5) * 1000);
  } catch (e) {
    if (!safe || e?.status !== 0) throw e;
    await wait(1500);
  }
  return raw(path, opts);
}

async function parse(res) {
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (res.ok) return data;
  if (res.status >= 500 && !data) throw new ArenaApiError(0, 'Không kết nối được máy chủ Arena.', 'NETWORK');
  // Phong bì lỗi của gateway: { error: { status, message, detail, code? }, request_id }
  const d = data && typeof data === 'object' ? data : {};
  const err = d.error && typeof d.error === 'object' ? d.error : {};
  const m = err.message ?? d.message;
  const msg = Array.isArray(m) ? m.join('; ') : typeof m === 'string' ? m : '';
  const code = err.code ?? d.code;
  const ra = Number(res.headers.get('Retry-After'));
  const rid = typeof d.request_id === 'string' ? d.request_id : undefined;
  throw new ArenaApiError(res.status, msg || `Lỗi ${res.status}`, typeof code === 'string' ? code : undefined, Number.isFinite(ra) && ra > 0 ? ra : undefined, rid);
}

/**
 * Gia hạn phiên. Trả 'ok' | 'dead' (không có / hết phiên → được phép tạo khách) | 'temp' (lỗi tạm).
 * Trang cha có pe-bridge.js thì nhờ nó (nó trả access hoặc null, không phân biệt dead/temp): null mà
 * localStorage cũng đã bị nó xoá thì là 'dead', còn giữ token thì coi là 'temp'.
 */
async function refresh() {
  const parentRefresh = (() => { try { return host()?.__PE_refreshAccess; } catch { return null; } })();
  if (typeof parentRefresh === 'function') {
    const a = await parentRefresh().catch(() => null);
    if (a) { token = a; return 'ok'; }
    return ls.get(LS_ACCESS) ? 'temp' : 'dead';
  }
  const maybe = ls.get(LS_ACCESS) || ls.get('pe_refresh') || document.cookie.includes('pe_has_session=1');
  if (!maybe) return 'dead';
  const call = () => raw('/auth/refresh', { method: 'POST', body: ls.get('pe_refresh') ? { refresh: ls.get('pe_refresh') } : {}, auth: false });
  let r;
  try {
    r = await call();
    // tab khác vừa rotate cùng cookie → 401; thử lại một lần với cookie mới
    if (r.status === 401) { await wait(400); r = await call(); }
  } catch { return 'temp'; }
  if (r.status === 401 || r.status === 403) { clearSession(); return 'dead'; }
  if (!r.ok) return 'temp';
  const d = await r.json().catch(() => null);
  if (!d?.access) return 'temp';
  setSession(d.access, d);
  ls.set('pe_refresh', null);
  return 'ok';
}

async function guest() {
  const d = await parse(await retrying('/auth/guest', { method: 'POST', body: {}, auth: false, retry: true }));
  if (!d?.access) throw new ArenaApiError(500, 'Máy chủ không cấp phiên.');
  setSession(d.access, d);
}

let authing = null;
/** Lấy access mới: refresh phiên đang có; chỉ khi không còn phiên mới tạo khách. */
function reauth() {
  if (!authing) {
    authing = (async () => {
      const r = await refresh();
      if (r === 'ok') return;
      if (r === 'temp') throw new ArenaApiError(503, 'Chưa gia hạn được phiên.', 'SESSION_TEMP');
      await guest();
    })().finally(() => { authing = null; });
  }
  return authing;
}

/** Gọi API có JWT; 401 thì xin phiên mới một lần rồi gọi lại. */
export async function request(path, opts = {}) {
  if (!hasSession()) await reauth();
  let res = await retrying(path, opts);
  if (res.status === 401) {
    await reauth();
    res = await retrying(path, opts);
  }
  return parse(res);
}

/**
 * Số thứ tự các bài Python đã học xong, hoặc null. Chỉ hỏi khi máy đã có phiên, và 401 thì thôi: mở phòng luyện không được
 * tự tạo tài khoản khách như `request`.
 */
export async function baiDaHocTrenMayChu() {
  if (!hasSession()) return null;
  try {
    const { enrolled } = await parse(await raw('/api/enrolled', { timeoutMs: 30000 }));
    const so = enrolled.find((e) => (e.id ?? e.courseId) === 'python_advanced')?.completedLessonNumbers;
    return Array.isArray(so) ? so : null;
  } catch { return null; }
}

/** Người đang chơi: { id, name, guest } (GET /api/user), để thanh tài khoản và khoá bản nháp theo người. */
let who = null;
export async function whoAmI() {
  const u = await request('/api/user');
  who = { id: u?.id ?? null, name: u?.name || '', guest: typeof u?.email === 'string' && u.email.endsWith('@guest.local') };
  return who;
}
/** Khoá theo tài khoản (để bản nháp của hai tài khoản trên cùng máy không đè nhau). */
export const account = () => (who?.id != null ? `u${who.id}` : null);
export const identity = () => who;

export const arenaApi = {
  problems: () => request('/api/arena/problems').then((r) => r.problems),
  problem: (id) => request(`/api/arena/problems/${encodeURIComponent(id)}`).then((r) => r.problem),
  me: () => request('/api/arena/me'),
  createRoom: (problemId) => request('/api/arena/rooms', { method: 'POST', body: problemId ? { problemId } : {} }),
  joinRoom: (code) => request('/api/arena/rooms/join', { method: 'POST', body: { code } }),
  queue: () => request('/api/arena/queue', { method: 'POST', body: {} }),
  current: () => request('/api/arena/matches/current'),
  match: (id) => request(`/api/arena/matches/${id}`),
  cancel: (id) => request(`/api/arena/matches/${id}/cancel`, { method: 'POST', body: {} }),
  forfeit: (id) => request(`/api/arena/matches/${id}/forfeit`, { method: 'POST', body: {} }),
  /** Chốt bài: trận kết thúc khi cả hai đã chốt; máy đo Big O rồi phân định (~1–3 s) → hạn 40 s. */
  finalize: (id) => request(`/api/arena/matches/${id}/finalize`, { method: 'POST', body: {}, timeoutMs: 40000 }),
  /** Đồng bộ: server trả khi chấm xong (tối đa ~30 s) → hạn 40 s. */
  submit: (id, code, review) => request(`/api/arena/matches/${id}/submissions`, { method: 'POST', body: { code, ...review }, timeoutMs: 40000 }),
  submissions: (id) => request(`/api/arena/matches/${id}/submissions`).then((r) => r.submissions),
  review: (id) => request(`/api/arena/matches/${id}/review`),
  history: (limit = 20) => request(`/api/arena/history?limit=${limit}`),
  leaderboard: () => request('/api/arena/leaderboard'),
};

/** Arena · Đoán output (src/arena-quiz): đấu online 1v1, đồng hồ và đáp án do server giữ. */
export const quizApi = {
  me: () => request('/api/arena/quiz/me'),
  leaderboard: () => request('/api/arena/quiz/leaderboard'),
  queue: () => request('/api/arena/quiz/queue', { method: 'POST', body: {} }),
  current: () => request('/api/arena/quiz/matches/current'),
  match: (id) => request(`/api/arena/quiz/matches/${id}`),
  answer: (id, index, choice) => request(`/api/arena/quiz/matches/${id}/answer`, { method: 'POST', body: { index, choice } }),
  cancel: (id) => request(`/api/arena/quiz/matches/${id}/cancel`, { method: 'POST', body: {} }),
  forfeit: (id) => request(`/api/arena/quiz/matches/${id}/forfeit`, { method: 'POST', body: {} }),
};
