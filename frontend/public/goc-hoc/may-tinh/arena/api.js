const LS_ACCESS = 'pe_access';
const LS_ORIGIN = 'pe-arena-api-origin';
const HAN_DU_PHONG_GIAY = 8 * 3600;

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { } },
};

function host() {
  try { return window.parent !== window && window.parent.location.origin === location.origin ? window.parent : null; } catch { return null; }
}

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
    this.requestId = requestId;
  }
}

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
    case 'LOGIN_REQUIRED': return 'Đấu trường cần đăng nhập. Hãy đăng nhập hoặc tạo tài khoản rồi vào lại.';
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

const MOC_DANG_XUAT = 'pe_dang_xuat';
const lanLuot = (viec) => (globalThis.navigator?.locks ? globalThis.navigator.locks.request('pe-phien', viec) : viec());
function chuPhien(access) {
  try { return String(JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub ?? '') || null; } catch { return null; }
}
const khacNguoi = (a, b) => !!(chuPhien(a) && chuPhien(b) && chuPhien(a) !== chuPhien(b));

let token = ls.get(LS_ACCESS);
let mocCuaToken = ls.get(MOC_DANG_XUAT);
const hienTai = () => ls.get(LS_ACCESS) || (ls.get(MOC_DANG_XUAT) === mocCuaToken ? token : null);
export const hasSession = () => !!hienTai();

function hanPhien(d) {
  const exp = d?.expiresAt;
  if (typeof exp === 'string' && !/^\d+$/.test(exp.trim())) {
    const s = Math.floor((Date.parse(exp) - Date.now()) / 1000);
    if (s > 0) return s;
  }
  if (typeof d?.refreshExpiresIn === 'number' && d.refreshExpiresIn > 0) return Math.floor(d.refreshExpiresIn);
  return HAN_DU_PHONG_GIAY;
}
function setSession(access, body) {
  token = access;
  mocCuaToken = ls.get(MOC_DANG_XUAT);
  ls.set(LS_ACCESS, access);
  try { document.cookie = `pe_has_session=1; path=/; max-age=${hanPhien(body)}; SameSite=Lax`; } catch { }
}
function clearSession() {
  token = null;
  ls.set(LS_ACCESS, null);
  ls.set('pe_refresh', null);
  try { document.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax'; } catch { }
}

async function raw(path, { method = 'GET', body, timeoutMs = 15000, auth = true } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t = hienTai();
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
  const d = data && typeof data === 'object' ? data : {};
  const err = d.error && typeof d.error === 'object' ? d.error : {};
  const m = err.message ?? d.message;
  const msg = Array.isArray(m) ? m.join('; ') : typeof m === 'string' ? m : '';
  const code = err.code ?? d.code;
  const ra = Number(res.headers.get('Retry-After'));
  const rid = typeof d.request_id === 'string' ? d.request_id : undefined;
  throw new ArenaApiError(res.status, msg || `Lỗi ${res.status}`, typeof code === 'string' ? code : undefined, Number.isFinite(ra) && ra > 0 ? ra : undefined, rid);
}

async function refresh() {
  const moc = ls.get(MOC_DANG_XUAT);
  const parentRefresh = (() => { try { return host()?.__PE_refreshAccess; } catch { return null; } })();
  if (typeof parentRefresh === 'function') {
    const a = await parentRefresh().catch(() => null);
    if (a) { token = a; return 'ok'; }
    return ls.get(LS_ACCESS) || ls.get(MOC_DANG_XUAT) !== moc ? 'temp' : 'dead';
  }
  const maybe = ls.get(LS_ACCESS) || ls.get('pe_refresh') || document.cookie.includes('pe_has_session=1');
  if (!maybe) return 'dead';
  const call = () => raw('/auth/refresh', { method: 'POST', body: ls.get('pe_refresh') ? { refresh: ls.get('pe_refresh') } : {}, auth: false });
  const truoc = ls.get(LS_ACCESS);
  const daDoi = () => ls.get(LS_ACCESS) !== truoc || ls.get(MOC_DANG_XUAT) !== moc;
  return lanLuot(async () => {
    if (daDoi()) return ls.get(LS_ACCESS) ? 'ok' : 'temp';
    let r;
    let d;
    try {
      r = await call();
      if (r.status === 401) { await wait(400); r = await call(); }
      d = r.ok ? await r.json().catch(() => null) : null;
    } catch { return 'temp'; }
    if (daDoi()) return ls.get(LS_ACCESS) ? 'ok' : 'temp';
    if (r.status === 401 || r.status === 403) { clearSession(); return 'dead'; }
    if (!d?.access) return 'temp';
    setSession(d.access, d);
    ls.set('pe_refresh', null);
    return 'ok';
  });
}

let authing = null;
function reauth() {
  if (!authing) {
    authing = (async () => {
      const r = await refresh();
      if (r === 'ok') return;
      if (r === 'temp') throw new ArenaApiError(503, 'Chưa gia hạn được phiên.', 'SESSION_TEMP');
      throw new ArenaApiError(401, 'Cần đăng nhập để dùng Đấu trường.', 'LOGIN_REQUIRED');
    })().finally(() => { authing = null; });
  }
  return authing;
}

export async function request(path, opts = {}) {
  if (!hasSession()) await reauth();
  const dung = hienTai();
  const moc = ls.get(MOC_DANG_XUAT);
  let res = await retrying(path, opts);
  const boLuot = () => ls.get(MOC_DANG_XUAT) !== moc || khacNguoi(dung, ls.get(LS_ACCESS));
  if (res.status === 401 && !boLuot()) {
    await reauth();
    if (!boLuot()) res = await retrying(path, opts);
  }
  return parse(res);
}

export async function baiDaHocTrenMayChu() {
  if (!hasSession()) return null;
  try {
    const { enrolled } = await parse(await raw('/api/enrolled', { timeoutMs: 30000 }));
    const so = enrolled.find((e) => (e.id ?? e.courseId) === 'python_advanced')?.completedLessonNumbers;
    return Array.isArray(so) ? so : null;
  } catch { return null; }
}

let who = null;
export async function whoAmI() {
  const u = await request('/api/user');
  who = { id: u?.id ?? null, name: u?.name || '', guest: typeof u?.email === 'string' && u.email.endsWith('@guest.local') };
  return who;
}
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
  finalize: (id) => request(`/api/arena/matches/${id}/finalize`, { method: 'POST', body: {}, timeoutMs: 40000 }),
  submit: (id, code, review) => request(`/api/arena/matches/${id}/submissions`, { method: 'POST', body: { code, ...review }, timeoutMs: 40000 }),
  submissions: (id) => request(`/api/arena/matches/${id}/submissions`).then((r) => r.submissions),
  review: (id) => request(`/api/arena/matches/${id}/review`),
  history: (limit = 20) => request(`/api/arena/history?limit=${limit}`),
  leaderboard: () => request('/api/arena/leaderboard'),
};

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
