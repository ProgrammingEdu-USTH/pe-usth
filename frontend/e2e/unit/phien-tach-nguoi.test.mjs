/**
 * PHIÊN TÁCH THEO NGƯỜI (T-03, #140): đăng xuất giữa lúc làm mới token, hai tab, hai người một máy.
 *
 * Bốn nơi tự ghi `pe_access` sau một lời gọi mạng: src/lib/api.ts, static/js/pe-bridge.js, quan-may/log.js và
 * goc-hoc/may-tinh/arena/api.js. Mỗi nơi có ca riêng, chạy CHÍNH mã nguồn, vì sửa một nơi không sửa ba nơi kia.
 *
 * "Hai tab" = hai bản nạp của api.ts (`?tab=a`, `?tab=b`) dùng chung localStorage, cookie và navigator.locks.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONT = join(HERE, '..', '..');

// ── Trình duyệt giả, dùng chung cho mọi "tab" ──────────────────────────────────────────────────────────────────
const kho = new Map();
const ls = {
  getItem: (k) => (kho.has(k) ? kho.get(k) : null),
  setItem: (k, v) => void kho.set(k, String(v)),
  removeItem: (k) => void kho.delete(k),
};
const cookie = new Map();
const document = {
  visibilityState: 'visible',
  get cookie() { return [...cookie].map(([k, v]) => `${k}=${v}`).join('; '); },
  set cookie(dong) {
    const [kv] = dong.split(';');
    const [k, v] = kv.split('=');
    if (/max-age=0/.test(dong)) cookie.delete(k);
    else cookie.set(k, v);
  },
  addEventListener() {},
};
const nghe = [];
let taiLai = 0;
const window = {
  __PE_API_ORIGIN: 'http://api.test',
  addEventListener: (loai, fn) => void (loai === 'storage' && nghe.push(fn)),
  location: { reload: () => { taiLai += 1; } },
};
Object.assign(globalThis, { window, document });
Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });

// Web Locks: trình duyệt nào cũng có; Node 24 có `navigator.locks`, Node 22 (CI) thì KHÔNG. Thiếu nó thì ca "hai tab" và
// "đăng nhập đợi refresh" chạy không có khoá, sai so với trình duyệt (không phải lỗi sản phẩm). Bản giả: hàng đợi FIFO
// theo tên khoá, giữ tới khi `viec()` xong (đúng ngữ nghĩa `locks.request(name, cb)` ở chế độ exclusive).
if (!globalThis.navigator?.locks) {
  const hang = new Map();
  const locks = {
    request(ten, viec) {
      const truoc = hang.get(ten) ?? Promise.resolve();
      const xong = truoc.then(() => viec());
      hang.set(ten, xong.then(() => {}, () => {}));
      return xong;
    },
  };
  Object.defineProperty(globalThis.navigator, 'locks', { value: locks, configurable: true });
}

const tabA = await import('../../src/lib/api.ts?tab=a');
const tabB = await import('../../src/lib/api.ts?tab=b');
const phien = await import('../../src/lib/auth-session.ts');
const nhatKy = await import('../../src/lib/learning-events.ts');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (sub, lan = 1) => `${b64({ alg: 'HS256' })}.${b64({ sub, lan, loai: 'nguoi-dung' })}.ky`; // token tài khoản THẬT (T-03: thiếu claim và email thì là khách)
const A = token(1);
const A2 = token(1, 2);
const B = token(2);

const json = (status, body) => new Response(JSON.stringify(body), { status });
/** Một response chờ ta cho phép mới về. */
function hoan() {
  let ve;
  const hua = new Promise((ok) => { ve = ok; });
  return { hua, ve };
}
/** fetch giả: ghi lại lời gọi, `tra(duong, auth)` quyết response (được trả promise). */
function gia(tra) {
  const goi = [];
  globalThis.fetch = async (url, opts = {}) => {
    const duong = String(url).replace('http://api.test', '');
    const auth = new Headers(opts.headers || {}).get('Authorization');
    goi.push({ duong, auth });
    return tra(duong, auth);
  };
  return goi;
}
/** Đợi tới khi điều kiện đúng (tối đa ~2 s) — không đoán số vòng event loop. */
async function den(dk) {
  for (let i = 0; i < 400 && !dk(); i++) await new Promise((r) => setTimeout(r, 5));
  assert.ok(dk(), 'đợi quá lâu');
}
const dangNhapSan = (access) => { ls.setItem('pe_access', access); document.cookie = 'pe_has_session=1; path=/'; };
const coMocPhien = () => cookie.has('pe_has_session');
/** Tab khác đổi `pe_access`: trình duyệt bắn `storage` cho tab này. */
function tabKhacDoi(moi) {
  const oldValue = ls.getItem('pe_access');
  if (moi === null) ls.removeItem('pe_access');
  else ls.setItem('pe_access', moi);
  for (const fn of nghe) fn({ key: 'pe_access', oldValue, newValue: moi });
}

beforeEach(() => {
  kho.clear();
  cookie.clear();
  taiLai = 0;
});

// ── api.ts ─────────────────────────────────────────────────────────────────────────────────────────────────────
test('đăng xuất giữa lúc làm mới token: phiên cũ không sống lại, không tạo khách, không phát lại lời gọi', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) => (d === '/auth/refresh' ? lam.hua : d === '/auth/logout' ? json(200, {}) : json(401, {})));
  const cho = tabA.apiFetch('/api/x');
  await den(() => goi.some((g) => g.duong === '/auth/refresh'));
  const ra = phien.dangXuat();
  assert.equal(ls.getItem('pe_access'), null, 'bấm đăng xuất là phiên ở máy mất ngay, không đợi mạng');
  lam.ve(json(200, { access: A2, refreshExpiresIn: 100 }));
  const res = await cho;
  await ra;
  assert.equal(ls.getItem('pe_access'), null, 'lượt refresh về sau đã ghi lại phiên vừa thoát');
  assert.equal(coMocPhien(), false);
  assert.equal(res.status, 401);
  assert.equal(goi.filter((g) => g.duong === '/api/x').length, 1);
  assert.ok(!goi.some((g) => g.duong === '/auth/guest'));
  assert.ok(
    goi.findIndex((g) => g.duong === '/auth/logout') > goi.findIndex((g) => g.duong === '/auth/refresh'),
    'logout phải gửi SAU khi refresh xong, để máy chủ xoá cookie mới nhất',
  );
});

test('refresh cũ bị từ chối sau khi người khác đã đăng nhập: không xoá phiên của người mới', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) => (d === '/auth/refresh' ? lam.hua.then((r) => r.clone()) : json(401, {})));
  const cho = tabA.apiFetch('/api/x');
  await den(() => goi.some((g) => g.duong === '/auth/refresh'));
  dangNhapSan(B);
  lam.ve(json(401, {}));
  await cho;
  assert.equal(ls.getItem('pe_access'), B);
  assert.equal(coMocPhien(), true);
});

test('tab khác đăng nhập người khác giữa lúc chờ: lời gọi của người trước KHÔNG phát lại bằng token người sau', async () => {
  dangNhapSan(A);
  const cham = hoan();
  const goi = gia((d) => (d === '/api/x' ? cham.hua : json(200, { access: B })));
  const cho = tabA.apiFetch('/api/x', { method: 'POST' });
  await den(() => goi.length === 1);
  dangNhapSan(B);
  cham.ve(json(401, {}));
  const res = await cho;
  assert.equal(res.status, 401);
  assert.deepEqual(goi.map((g) => g.duong), ['/api/x']);
});

test('hai tab cùng hết hạn: chỉ MỘT lượt refresh, cả hai phát lại bằng token mới', async () => {
  dangNhapSan(A);
  let lan = 0;
  const goi = gia(async (d, auth) => {
    if (d !== '/auth/refresh') return json(auth === `Bearer ${A2}` ? 200 : 401, {});
    lan += 1;
    await new Promise((r) => setTimeout(r, 30));
    return lan === 1 ? json(200, { access: A2, refreshExpiresIn: 100 }) : json(401, {});
  });
  const [x, y] = await Promise.all([tabA.apiFetch('/api/x'), tabB.apiFetch('/api/y')]);
  assert.equal(goi.filter((g) => g.duong === '/auth/refresh').length, 1);
  assert.deepEqual([x.status, y.status], [200, 200]);
  assert.equal(ls.getItem('pe_access'), A2);
});

test('hai tab chưa có phiên (khách): không tab nào tạo tài khoản, không ghi gì vào máy', async () => {
  // T-03: khách không có tài khoản nào ở máy chủ. Trước đây ca này đòi "đúng MỘT tài khoản khách"; nay là KHÔNG CÁI NÀO.
  const goi = gia(async () => json(401, {}));
  const [x, y] = await Promise.all([tabA.apiFetch('/api/x'), tabB.apiFetch('/api/y')]);
  assert.ok(!goi.some((g) => g.duong === '/auth/guest'), 'khách bị tạo tài khoản');
  assert.ok(!goi.some((g) => g.duong === '/auth/refresh'), 'chưa có phiên mà vẫn gọi refresh');
  assert.deepEqual([x.status, y.status], [401, 401]);
  assert.equal(kho.size, 0, 'khách mà localStorage bị ghi');
  assert.equal(coMocPhien(), false);
});

test('đăng nhập đợi lượt refresh đang bay: cookie của người cũ không đè lên cookie người mới', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) =>
    d === '/auth/refresh' ? lam.hua : d === '/auth/login' ? json(200, { access: B, refreshExpiresIn: 100 }) : json(401, {}));
  const cho = tabA.apiFetch('/api/x');
  await den(() => goi.some((g) => g.duong === '/auth/refresh'));
  const vao = phien.dangNhap('b@x.vn', 'mat-khau-du-dai');
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(!goi.some((g) => g.duong === '/auth/login'), 'login gửi khi refresh cũ chưa về');
  lam.ve(json(200, { access: A2, refreshExpiresIn: 100 }));
  await Promise.all([cho, vao]);
  assert.equal(ls.getItem('pe_access'), B);
});

test('tab cũ tải lại khi người dùng ở máy này đổi; gia hạn token hay nâng khách thì không', () => {
  ls.setItem('pe_access', A);
  tabKhacDoi(A2);
  assert.equal(taiLai, 0, 'cùng một người (refresh, nâng khách giữ user_id)');
  tabKhacDoi(B);
  assert.ok(taiLai > 0, 'người khác đăng nhập');
  taiLai = 0;
  tabKhacDoi(null);
  assert.ok(taiLai > 0, 'đăng xuất');
  taiLai = 0;
  tabKhacDoi(A);
  assert.equal(taiLai, 0, 'trước đó chưa là ai thì không có gì để lẫn');
});

test('đổi người: hàng đợi nhật ký của người trước bị bỏ và cổng đồng ý đóng lại', async () => {
  const goi = gia(() => json(202, {}));
  dangNhapSan(A);
  nhatKy.batDauGhi();
  nhatKy.datDongYGhiNhatKy(true);
  nhatKy.datBoiCanhBai({ courseId: 'python_advanced', lessonNo: 1 });
  nhatKy.ghiSuKien('X-Lesson.Open');
  tabKhacDoi(B);
  assert.equal(nhatKy.daDongYGhiNhatKy(), false);
  nhatKy.dayNgay();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(goi, [], 'sự kiện của người trước đi bằng token người sau');
  nhatKy.datBoiCanhBai(null);
});

// ── Ba nơi còn lại cũng tự ghi pe_access ───────────────────────────────────────────────────────────────────────
/** Đăng xuất ở tab khác: đúng những gì `dangXuat` để lại trong localStorage và cookie. */
function dangXuatOTabKhac() {
  ls.removeItem('pe_access');
  ls.setItem('pe_dang_xuat', String(Math.random()));
  cookie.delete('pe_has_session');
}

/** Chạy một script cổ điển trong sandbox dùng chung localStorage/cookie giả. */
function chay(tep, them) {
  const cua = { __PE_API_ORIGIN: 'http://api.test', addEventListener() {} };
  const san = {
    window: cua, localStorage: ls, document: { ...them.document }, navigator: globalThis.navigator,
    Headers, setTimeout, clearTimeout, atob, Event, AbortSignal, console,
    fetch: (...a) => globalThis.fetch(...a),
  };
  Object.defineProperty(san.document, 'cookie', {
    get: () => document.cookie,
    set: (v) => { document.cookie = v; },
  });
  cua.fetch = san.fetch;
  Object.assign(cua, them.window);
  vm.runInNewContext(readFileSync(join(FRONT, 'public', tep), 'utf8'), san);
  return cua;
}

test('pe-bridge: đăng xuất giữa lúc refresh thì không ghi lại phiên', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) => (d === '/auth/refresh' ? lam.hua : json(200, {})));
  const cua = chay('static/js/pe-bridge.js', { document: { addEventListener() {}, readyState: 'complete' } });
  const cho = cua.__PE_refreshAccess();
  await den(() => goi.length === 1);
  dangXuatOTabKhac();
  lam.ve(json(200, { access: A2, refreshExpiresIn: 100 }));
  assert.equal(await cho, null);
  assert.equal(ls.getItem('pe_access'), null);
  assert.equal(coMocPhien(), false);
});

test('Quán Mây log.js: đăng xuất giữa lúc refresh thì không ghi lại phiên', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) => (d === '/auth/refresh' ? lam.hua : json(401, {})));
  let khoiDong;
  chay('quan-may/log.js', {
    document: { addEventListener: (loai, fn) => { if (loai === 'DOMContentLoaded') khoiDong = fn; }, visibilityState: 'visible' },
    window: { QuanMay: { session: { guest: false }, lib: { h: () => ({}), btn: () => ({}), O: (vi) => vi, T: (s) => s } } },
  });
  const cho = khoiDong();
  await den(() => goi.some((g) => g.duong === '/auth/refresh'));
  dangXuatOTabKhac();
  lam.ve(json(200, { access: A2 }));
  await cho;
  assert.equal(ls.getItem('pe_access'), null);
});

test('Arena api.js: đăng xuất giữa lúc refresh thì không ghi lại phiên và không tạo khách', async () => {
  dangNhapSan(A);
  const lam = hoan();
  const goi = gia((d) => (d === '/auth/refresh' ? lam.hua : d === '/auth/guest' ? json(200, { access: token(9) }) : json(401, {})));
  globalThis.location = { origin: 'http://localhost:3000', hostname: 'localhost' };
  globalThis.window.parent = globalThis.window;
  globalThis.window.__PE_API_ORIGIN = 'http://api.test';
  const arena = await import('../../public/goc-hoc/may-tinh/arena/api.js');
  const cho = arena.request('/api/arena/problems').catch((e) => e);
  await den(() => goi.some((g) => g.duong === '/auth/refresh'));
  dangXuatOTabKhac();
  lam.ve(json(200, { access: A2, refreshExpiresIn: 100 }));
  await cho;
  assert.equal(ls.getItem('pe_access'), null);
  assert.ok(!goi.some((g) => g.duong === '/auth/guest'));
});
