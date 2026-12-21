/**
 * ĐĂNG NHẬP / ĐĂNG KÝ — lõi không-React (`src/lib/auth-session.ts`).
 *
 * VÌ SAO FILE NÀY TỒN TẠI: trang đăng nhập của nhánh `test` là bản xem trước (không nơi nào gọi `/auth/login`; chữ
 * "đang ở chế độ xem trước UI"), nên chưa từng có ca nào canh phần QUAN TRỌNG của một trang đăng ký trên nền tảng
 * "khách học ngay": khách bấm Đăng ký thì phải đi `/api/auth/upgrade` (giữ tiến độ), không phải `/auth/register` (tạo user mới,
 * tiến độ ở lại tài khoản khách). Các ca dưới đọc CHÍNH mã nguồn, không chép luật.
 *
 * ABLATION (28/11/2026, 18 ca) — gỡ từng mảnh rồi đọc dòng `fail` THẬT:
 *   laKhach luôn false (khách đi register, mất tiến độ)              → 2 đỏ
 *   upgrade bằng fetch trần (không đính Bearer của khách)            → 1 đỏ
 *   bỏ luuPhienMoi (báo thành công mà không lưu phiên)               → 3 đỏ
 *   bỏ credentials: 'include' (cookie refresh bị bỏ)                 → 2 đỏ
 *   PHONE_REGEX frontend lệch backend                                → 2 đỏ
 *   đăng xuất không gọi server                                        → 1 đỏ
 *   dangXuat không còn xoá phiên ở máy / xoaPhien quên xoá access     → 2 đỏ / 2 đỏ
 *   loaiTaiKhoan coi mọi token là tài khoản thật                      → 3 đỏ
 *   upgrade gọi `/auth/upgrade` Ở GỐC (gateway chỉ phục vụ /api/...)   → 2 đỏ
 *   apiFetch tạo khách cả khi refresh lỗi tạm (gỡ `coPhienLuu`)       → 1 đỏ
 *   apiFetch đảo điều kiện (chỉ tạo khách khi CÒN phiên)             → 2 đỏ
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');

// Giả trình duyệt TRƯỚC khi nạp thư viện (api.ts chỉ chạm window/localStorage/document khi được gọi).
const kho = new Map();
globalThis.window = { __PE_API_ORIGIN: 'http://api.test' };
globalThis.localStorage = {
  getItem: (k) => (kho.has(k) ? kho.get(k) : null),
  setItem: (k, v) => void kho.set(k, String(v)),
  removeItem: (k) => void kho.delete(k),
};
globalThis.document = { cookie: '' };

const {
  PHONE_REGEX, MAT_KHAU_TOI_THIEU, laKhach, loaiTaiKhoan, emailTuToken, nhanTaiKhoan, loiTuPhanHoi, kiemTraDangKy, soanDangKy,
  dangNhap, dangKy, dangXuat, congDangBat, CONG_TAT, diaChiMangXaHoi, nhanPhienMangXaHoi, quenMatKhau, datLaiMatKhau,
} = await import('../../src/lib/auth-session.ts');
const { donPhienTam } = await import('../../src/lib/course-progress.ts');
const { apiFetch } = await import('../../src/lib/api.ts');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (email) => `${b64({ alg: 'HS256' })}.${b64({ sub: 7, email })}.chu-ky`;
const KHACH = token('guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local');
const THAT = token('nguoi@dung.vn');

/** Thay fetch bằng bản ghi lại; `tra` quyết định response. */
function gia(tra) {
  const goi = [];
  globalThis.fetch = async (url, opts = {}) => {
    goi.push({ url: String(url), opts, auth: new Headers(opts.headers || {}).get('Authorization') });
    return tra(String(url));
  };
  return goi;
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const F = { ten: 'Lan', dinhDanh: 'lan@x.vn', matKhau: 'matkhau123', nhapLai: 'matkhau123' };

test.beforeEach(() => { kho.clear(); globalThis.document.cookie = ''; });

test('luật mật khẩu + số điện thoại bằng ĐÚNG bản của backend (đọc register.dto.ts)', () => {
  const dto = readFileSync(join(ROOT, 'src', 'auth', 'dto', 'register.dto.ts'), 'utf8');
  const re = dto.match(/PHONE_REGEX = (\/.*\/);/)?.[1];
  assert.ok(re, 'không tìm thấy PHONE_REGEX ở backend');
  assert.equal(PHONE_REGEX.toString(), re, 'PHONE_REGEX frontend lệch backend');
  assert.match(dto, new RegExp(`@MinLength\\(${MAT_KHAU_TOI_THIEU},`), 'MAT_KHAU_TOI_THIEU lệch @MinLength của backend');
});

test('laKhach: chỉ true với email @guest.local; rác, null, token thật đều false', () => {
  assert.equal(laKhach(KHACH), true);
  assert.equal(laKhach(THAT), false);
  assert.equal(laKhach(null), false);
  assert.equal(laKhach(''), false);
  assert.equal(laKhach('khong-phai-jwt'), false);
  assert.equal(laKhach('a.%%%.c'), false);
});

test('loiTuPhanHoi: câu của backend thắng, rồi tới câu theo mã', () => {
  assert.equal(loiTuPhanHoi(409, { error: { message: 'Email đã được sử dụng.' } }), 'Email đã được sử dụng.');
  assert.equal(loiTuPhanHoi(400, { error: { message: ['Mật khẩu ngắn', 'Email sai'] } }), 'Mật khẩu ngắn · Email sai');
  assert.match(loiTuPhanHoi(401, null), /không đúng/);
  assert.match(loiTuPhanHoi(429, {}), /quá nhiều lần/);
  assert.match(loiTuPhanHoi(503, null), /bận/);
  assert.ok(loiTuPhanHoi(418, null).length > 0);
});

test('kiemTraDangKy: từng nhánh lỗi, và form đúng thì null', () => {
  assert.equal(kiemTraDangKy(F), null);
  assert.equal(kiemTraDangKy({ ...F, dinhDanh: '0912345678' }), null);
  assert.equal(kiemTraDangKy({ ...F, dinhDanh: '+84912345678' }), null);
  assert.match(kiemTraDangKy({ ...F, ten: '  ' }), /tên/i);
  assert.match(kiemTraDangKy({ ...F, dinhDanh: '' }), /email hoặc số điện thoại/i);
  assert.match(kiemTraDangKy({ ...F, dinhDanh: '12345' }), /10 số/);
  assert.match(kiemTraDangKy({ ...F, matKhau: 'ngan', nhapLai: 'ngan' }), /ít nhất 8/);
  assert.match(kiemTraDangKy({ ...F, nhapLai: 'khac' }), /chưa giống/);
});

test('soanDangKy: có @ là email, không thì phone; tên được cắt khoảng trắng', () => {
  assert.deepEqual(soanDangKy({ ...F, ten: ' Lan ' }), { name: 'Lan', password: 'matkhau123', email: 'lan@x.vn' });
  assert.deepEqual(soanDangKy({ ...F, dinhDanh: '0912345678' }), { name: 'Lan', password: 'matkhau123', phone: '0912345678' });
});

test('dangNhap: gửi MỘT định danh ở field email + credentials include; thành công thì LƯU phiên và đặt cookie mốc', async () => {
  const goi = gia(() => json(200, { ok: true, access: 'tok-moi', refreshExpiresIn: 3600 }));
  const kq = await dangNhap('  nguoi@dung.vn ', 'matkhau123');
  assert.deepEqual(kq, { ok: true, nangCap: false });
  assert.equal(goi.length, 1);
  assert.equal(goi[0].url, 'http://api.test/auth/login');
  assert.equal(goi[0].opts.credentials, 'include');
  assert.deepEqual(JSON.parse(goi[0].opts.body), { email: 'nguoi@dung.vn', password: 'matkhau123' });
  assert.equal(kho.get('pe_access'), 'tok-moi');
  assert.match(globalThis.document.cookie, /pe_has_session=1;.*max-age=3600/);
});

test('dangNhap: sai mật khẩu (401) KHÔNG lưu gì và trả câu của backend; thiếu ô thì không gọi mạng', async () => {
  const goi = gia(() => json(401, { error: { message: 'Email/số điện thoại hoặc mật khẩu không đúng' } }));
  const kq = await dangNhap('a@b.vn', 'sai');
  assert.equal(kq.ok, false);
  assert.match(kq.loi, /không đúng/);
  assert.equal(kho.size, 0);
  assert.equal(globalThis.document.cookie, '');
  goi.length = 0;
  assert.equal((await dangNhap('', 'x')).ok, false);
  assert.equal(goi.length, 0, 'thiếu ô mà vẫn gọi mạng');
});

test('dangNhap: 200 nhưng KHÔNG có access thì không được báo thành công', async () => {
  gia(() => json(200, { ok: true }));
  const kq = await dangNhap('a@b.vn', 'x1234567');
  assert.equal(kq.ok, false);
  assert.equal(kho.size, 0);
});

test('dangKy: LUÔN đi /auth/register — kể cả máy còn token khách cũ (T-03: không còn nâng cấp khách)', async () => {
  const goi = gia(() => json(200, { ok: true, access: 'tok-that', refreshExpiresIn: 100 }));
  kho.set('pe_access', KHACH);
  const kq = await dangKy(F, KHACH);
  assert.deepEqual(kq, { ok: true, nangCap: false });
  assert.equal(goi.length, 1);
  assert.equal(goi[0].url, 'http://api.test/auth/register');
  assert.equal(goi[0].auth, null, 'không đính Bearer của khách');
  assert.equal(goi[0].opts.credentials, 'include');
  assert.equal(kho.get('pe_access'), 'tok-that');
  assert.ok(!goi.some((g) => g.url.includes('upgrade') || g.url.includes('/auth/guest')));
});

test('đường dẫn: mọi /auth/* frontend gọi Ở GỐC phải nằm trong PREFIX_EXCLUDED của gateway; upgrade phải đi dưới /api', () => {
  // Gateway (src/api-gateway/api-gateway.setup.ts) đặt prefix `/api` cho MỌI route, trừ danh sách path kế thừa từ bản Django.
  // `/auth/upgrade` là route MỚI nên không có trong danh sách ⇒ chỉ sống ở `/api/auth/upgrade`; gọi ở gốc là 404 trên production.
  // (Đã xảy ra 28/11/2026: unit và e2e đều xanh vì chúng giả API, không đi qua gateway thật.)
  const gw = readFileSync(join(ROOT, 'src', 'api-gateway', 'api-gateway.setup.ts'), 'utf8');
  const khoi = gw.match(/const PREFIX_EXCLUDED = \[([\s\S]*?)\n\];/);
  assert.ok(khoi, 'không đọc được PREFIX_EXCLUDED');
  const ngoaiLe = new Set([...khoi[1].matchAll(/path: '([^']+)'/g)].map((m) => m[1]));
  assert.ok(ngoaiLe.has('auth/login') && ngoaiLe.has('health'), 'đọc PREFIX_EXCLUDED ra rỗng hoặc sai');
  const nguon = ['api.ts', 'auth-session.ts'].map((f) => readFileSync(join(HERE, '..', '..', 'src', 'lib', f), 'utf8')).join('\n');
  const goiGoc = [...nguon.matchAll(/\$\{(?:api)?[oO]rigin\(\)\}\/(auth\/[a-z/]+)/g)].map((m) => m[1]);
  assert.ok(goiGoc.length >= 5, `chỉ thấy ${goiGoc.length} lời gọi /auth/* ở gốc (đáng ra ≥ 5): regex lệch khỏi mã`);
  for (const p of goiGoc) {
    assert.ok(ngoaiLe.has(p), `frontend gọi /${p} Ở GỐC nhưng gateway chỉ phục vụ nó dưới /api (thiếu trong PREFIX_EXCLUDED) ⇒ 404`);
  }
  const apiFetchTran = [...nguon.matchAll(/apiFetch\('\/(auth\/[a-z/]+)'/g)].map((m) => m[1]);
  assert.deepEqual(apiFetchTran.filter((p) => !ngoaiLe.has(p)), [], 'apiFetch gọi /auth/* ở gốc mà gateway không phục vụ');
  // T-03: không còn tạo khách và không còn nâng cấp khách — frontend không được nhắc tới hai đường đó.
  const khongChuThich = nguon.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(khongChuThich, /auth\/upgrade/, 'frontend vẫn gọi /auth/upgrade (máy chủ trả 403 GUEST_DISABLED)');
  assert.ok(!goiGoc.includes('auth/guest'), 'frontend vẫn gọi /auth/guest');
});

/** Access hết hạn: lời gọi nghiệp vụ trả 401 cho tới khi có access mới; `refresh` = mã của /auth/refresh (0 = mất mạng). */
function hetHan(refresh) {
  kho.clear();
  kho.set('pe_access', THAT);
  document.cookie = 'pe_has_session=1';
  return gia((url) => {
    if (url.endsWith('/auth/refresh')) {
      if (refresh === 0) throw new TypeError('mat mang');
      return json(refresh, {});
    }
    if (url.endsWith('/auth/guest')) return json(200, { access: 'tok-khach-moi', refreshExpiresIn: 100 });
    return kho.get('pe_access') === 'tok-khach-moi' ? json(200, { ok: true }) : json(401, {});
  });
}

test('apiFetch: refresh lỗi TẠM (503, 429, mất mạng) KHÔNG tạo khách mới, phiên đang học còn nguyên', async () => {
  for (const ma of [503, 429, 0]) {
    const goi = hetHan(ma);
    const res = await apiFetch('/api/stats');
    assert.equal(res.status, 401, `refresh ${ma}`);
    assert.ok(!goi.some((g) => g.url.endsWith('/auth/guest')), `refresh ${ma} mà đã tạo khách: ghi đè phiên đang học`);
    assert.equal(kho.get('pe_access'), THAT, `refresh ${ma}: access đang lưu bị thay`);
  }
});

test('apiFetch: refresh bị TỪ CHỐI (401) thì phiên đã chết: xoá phiên, thành khách, KHÔNG tạo tài khoản khách', async () => {
  const goi = hetHan(401);
  const res = await apiFetch('/api/stats');
  assert.equal(res.status, 401, 'trả nguyên 401 cho người gọi (họ coi như khách)');
  assert.ok(!goi.some((g) => g.url.endsWith('/auth/guest')), 'phiên chết mà tạo tài khoản khách');
  assert.equal(kho.get('pe_access') ?? null, null, 'phiên chết còn nằm ở máy');
  assert.match(document.cookie, /pe_has_session=; .*max-age=0/, 'cookie mốc phiên còn nằm ở máy');
  kho.clear();
  document.cookie = '';
});

test('apiFetch: máy còn token KHÁCH CŨ (từ trước T-03) bị xoá, không gọi mạng nào', async () => {
  kho.set('pe_access', KHACH);
  document.cookie = 'pe_has_session=1';
  const goi = gia(() => json(401, {}));
  const res = await apiFetch('/api/stats');
  assert.equal(res.status, 401);
  assert.equal(kho.get('pe_access') ?? null, null);
  assert.ok(!goi.some((g) => g.url.endsWith('/auth/guest') || g.url.endsWith('/auth/refresh')));
});

test('dangKy: người CHƯA có phiên (hoặc đã là tài khoản thật) đi /auth/register, không đính Bearer', async () => {
  for (const access of [null, THAT]) {
    const goi = gia(() => json(200, { ok: true, access: 'tok-moi', refreshExpiresIn: 100 }));
    const kq = await dangKy(F, access);
    assert.deepEqual(kq, { ok: true, nangCap: false });
    assert.equal(goi[0].url, 'http://api.test/auth/register');
    assert.equal(goi[0].auth, null);
  }
});

test('dangKy: form sai thì KHÔNG gọi mạng; 409 trùng email trả câu của backend và không lưu phiên', async () => {
  const goi = gia(() => json(409, { error: { message: 'Email đã được sử dụng. Hãy đăng nhập bằng tài khoản đó.' } }));
  assert.equal((await dangKy({ ...F, nhapLai: 'khac' }, null)).ok, false);
  assert.equal(goi.length, 0, 'form sai mà vẫn gọi mạng');
  kho.set('pe_access', KHACH);
  const kq = await dangKy(F, KHACH);
  assert.equal(kq.ok, false);
  assert.match(kq.loi, /đã được sử dụng/);
  assert.equal(kho.get('pe_access'), KHACH, 'trùng email mà access của khách bị thay — khách sẽ mất phiên cũ');
});

test('lỗi mạng: trả câu hướng dẫn chờ máy chủ thức dậy, không ném', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  for (const kq of [await dangNhap('a@b.vn', 'x1234567'), await dangKy(F, null)]) {
    assert.equal(kq.ok, false);
    assert.match(kq.loi, /30 giây/);
  }
});

test('loaiTaiKhoan / emailTuToken / nhanTaiKhoan: ba loại, rác không ném, số điện thoại không lộ email giả', () => {
  assert.equal(loaiTaiKhoan(null), 'khong');
  assert.equal(loaiTaiKhoan('rac'), 'khong');
  assert.equal(loaiTaiKhoan(KHACH), 'khach');
  assert.equal(loaiTaiKhoan(THAT), 'that');
  assert.equal(emailTuToken(THAT), 'nguoi@dung.vn');
  assert.equal(emailTuToken('a.%%%.c'), null);
  assert.equal(nhanTaiKhoan('0912345678@phone.local'), '0912345678');
  assert.equal(nhanTaiKhoan('nguoi@dung.vn'), 'nguoi@dung.vn');
});

test('dangXuat: POST /auth/logout kèm cookie, rồi xoá phiên ở máy (access + cookie mốc)', async () => {
  const goi = gia(() => json(200, { ok: true }));
  kho.set('pe_access', THAT);
  kho.set('pe_refresh', 'cu');
  globalThis.document.cookie = 'pe_has_session=1; path=/';
  await dangXuat();
  assert.equal(goi.length, 1);
  assert.equal(goi[0].url, 'http://api.test/auth/logout');
  assert.equal(goi[0].opts.credentials, 'include');
  assert.equal(kho.has('pe_access'), false, 'đăng xuất mà access vẫn còn');
  assert.equal(kho.has('pe_refresh'), false);
  assert.match(globalThis.document.cookie, /pe_has_session=;.*max-age=0/);
});

test('dangXuat: MẤT MẠNG vẫn xoá phiên ở máy (người bấm Đăng xuất không được còn bị coi là đã đăng nhập)', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  kho.set('pe_access', THAT);
  await dangXuat();
  assert.equal(kho.has('pe_access'), false);
});

// ── 01/12/2026: ghi nhớ phiên, quên mật khẩu, Google/Facebook ──

test('congDangBat: máy chủ cũ (404) / lỗi mạng ⇒ tắt hết; cờ lạ không bật; không đính token', async () => {
  gia(() => json(404, {}));
  assert.deepEqual(await congDangBat(), CONG_TAT);
  globalThis.fetch = async () => { throw new TypeError('mat mang'); };
  assert.deepEqual(await congDangBat(), CONG_TAT);
  kho.set('pe_access', KHACH);
  const goi = gia(() => json(200, { google: true, facebook: 'true', ghiNho: true }));
  assert.deepEqual(await congDangBat(), { google: true, facebook: false, ghiNho: true, quenMatKhau: false });
  assert.equal(goi[0].url, 'http://api.test/api/auth/providers');
  assert.equal(goi[0].auth, null);
  assert.equal(diaChiMangXaHoi('google'), 'http://api.test/auth/google');
  assert.equal(diaChiMangXaHoi('facebook'), 'http://api.test/auth/facebook');
});

test('bỏ "Ghi nhớ": gửi remember:false, cờ phiên tạm được đặt, cookie mốc KHÔNG có max-age; chọn thì như cũ', async () => {
  const goi = gia(() => json(200, { ok: true, access: THAT, refreshExpiresIn: 3600 }));
  await dangNhap('a@b.vn', 'x1234567', false);
  assert.equal(JSON.parse(goi[0].opts.body).remember, false);
  assert.equal(kho.get('pe_tam'), '1');
  assert.match(globalThis.document.cookie, /pe_has_session=1/);
  assert.doesNotMatch(globalThis.document.cookie, /max-age/);
  await dangNhap('a@b.vn', 'x1234567');
  assert.ok(!('remember' in JSON.parse(goi[1].opts.body)), 'chọn ghi nhớ mà vẫn gửi field lạ (máy chủ cũ sẽ 400)');
  assert.equal(kho.has('pe_tam'), false);
  assert.match(globalThis.document.cookie, /max-age=3600/);
});

test('donPhienTam: chỉ dọn khi có cờ mà cookie phiên đã mất (trình duyệt đã đóng)', () => {
  const dung = (cookie) => {
    kho.clear();
    kho.set('pe_access', THAT);
    kho.set('pe_tam', '1');
    const doc = { cookie };
    return { da: donPhienTam(globalThis.localStorage, doc), doc };
  };
  assert.equal(dung('a=1; pe_tam=1').da, false);
  assert.equal(kho.get('pe_access'), THAT);
  const dong = dung('xpe_tam=1');
  assert.equal(dong.da, true);
  assert.equal(kho.has('pe_access'), false);
  assert.match(dong.doc.cookie, /pe_has_session=;.*max-age=0/);
  kho.clear();
  kho.set('pe_access', THAT);
  assert.equal(donPhienTam(globalThis.localStorage, { cookie: '' }), false, 'không có cờ mà vẫn đăng xuất');
});

test('sau Google/Facebook: lấy phiên bằng cookie ở /auth/refresh, không nhận token nào khác', async () => {
  const goi = gia(() => json(200, { ok: true, access: THAT, refreshExpiresIn: 100 }));
  assert.equal(nhanPhienMangXaHoi.length, 0, 'hàm nhận phiên không được nhận token từ ngoài');
  assert.equal((await nhanPhienMangXaHoi()).ok, true);
  assert.equal(goi[0].url, 'http://api.test/auth/refresh');
  assert.equal(goi[0].opts.credentials, 'include');
  assert.equal(kho.get('pe_access'), THAT);
});

test('quên / đặt lại mật khẩu: kiểm trước khi gọi mạng; gọi đúng /api/auth/*; trả câu của máy chủ', async () => {
  const goi = gia((url) => (url.endsWith('forgot-password') ? json(200, { message: 'Đã gửi.' }) : json(400, { error: { message: 'Liên kết đã hết hạn' } })));
  assert.equal((await quenMatKhau('0912345678')).ok, false);
  assert.equal((await datLaiMatKhau('t', 'ngan', 'ngan')).ok, false);
  assert.equal((await datLaiMatKhau('t', 'matkhau123', 'khac12345')).ok, false);
  assert.equal(goi.length, 0);
  assert.deepEqual(await quenMatKhau(' a@b.vn '), { ok: true, loi: 'Đã gửi.' });
  assert.deepEqual(JSON.parse(goi[0].opts.body), { email: 'a@b.vn' });
  assert.deepEqual(await datLaiMatKhau('t', 'matkhau123', 'matkhau123'), { ok: false, loi: 'Liên kết đã hết hạn' });
  assert.equal(goi[1].url, 'http://api.test/api/auth/reset-password');
});
