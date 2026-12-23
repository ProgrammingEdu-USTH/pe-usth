// Đấu trường · PHIÊN và LỖI của client (public/goc-hoc/may-tinh/arena/api.js).
//
// VÌ SAO CÓ TỆP NÀY. Bản PE-3d có phiên RIÊNG của Arena (khoá pe-arena-access, đăng nhập theo tab). Khi port,
// api.js được viết lại để dùng CHUNG phiên của app (pe_access + cookie refresh, như src/lib/api.ts), vì máy
// tính Góc học là iframe cùng origin. Viết lại phần phiên là chỗ dễ tái phạm đúng bẫy đã ghi ở BAY-DA-GAP.md
// L6959 "REFRESH LỖI TẠM LÀ TẠO KHÁCH MỚI": nếu /auth/refresh trả 503/429 hay rớt mạng mà client coi là
// "hết phiên" rồi gọi /auth/guest, người đang học bị thay bằng một tài khoản rỗng — mất tiến độ. Ở Arena còn
// mất cả Elo. Các ca dưới khoá đúng hợp đồng đó, cộng hai thứ người chơi THẤY:
//   - mã lỗi của gateway (`error.code`, all-exceptions.filter.ts) tới được câu tiếng Việt (describe);
//   - lệnh GHI (nộp bài, ghép trận) không bao giờ tự gửi lại khi 503 — gửi lại là nộp hai lần.
//
// Mỗi ca nạp một bản api.js MỚI (`?ca=N`) vì trạng thái phiên nằm ở biến cấp module.
// ARENA_DIR (tuỳ chọn) trỏ sang BẢN SAO thư mục arena để ablate mà không sửa mã nguồn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = resolve(process.env.ARENA_DIR || join(HERE, '..', '..', 'public', 'goc-hoc', 'may-tinh', 'arena'));
const API = pathToFileURL(join(DIR, 'api.js')).href;
const ORIGIN = 'http://localhost:5000'; // api.js đoán cổng backend dev khi chạy ở localhost

let seq = 0;
/**
 * Dựng môi trường trình duyệt tối thiểu + fetch giả theo bảng tuyến.
 * routes: { 'POST /auth/refresh': [resp, resp…] | fn } — mảng thì trả lần lượt (phần tử cuối lặp lại).
 */
async function moi({ access = null, cookie = '', routes = {}, parent = null } = {}) {
  const store = new Map(access ? [['pe_access', access]] : []);
  const ls = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  let jar = cookie;
  const doc = {
    get cookie() { return jar; },
    set cookie(v) { // đủ cho pe_has_session: ghi đè theo tên, max-age=0 là xoá
      const [kv] = v.split(';'); const [k] = kv.split('=');
      const rest = jar.split('; ').filter((x) => x && !x.startsWith(k + '='));
      if (!/max-age=0/.test(v)) rest.push(kv.trim());
      jar = rest.join('; ');
    },
  };
  const calls = [];
  const fetchGia = async (url, init = {}) => {
    const path = url.replace(ORIGIN, '');
    const key = `${init.method || 'GET'} ${path.split('?')[0]}`;
    calls.push({ key, auth: init.headers?.Authorization ?? null, body: init.body });
    const r = routes[key];
    if (!r) throw new Error('chưa khai tuyến ' + key);
    const pick = typeof r === 'function' ? r() : Array.isArray(r) ? (r.length > 1 ? r.shift() : r[0]) : r;
    if (pick === 'NETWORK') throw new TypeError('fetch failed');
    const [status, body, headers = {}] = pick;
    return new Response(body == null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
  };
  Object.assign(globalThis, {
    location: { origin: 'http://localhost:3000', hostname: 'localhost' },
    document: doc,
    fetch: fetchGia,
  });
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
  // window.parent: không có cha → host() trả null; có cha cùng origin → api.js nhờ __PE_refreshAccess của cha
  globalThis.window = globalThis;
  globalThis.parent = parent ? { location: { origin: 'http://localhost:3000' }, ...parent } : globalThis;
  const mod = await import(`${API}?ca=${++seq}`);
  return { mod, calls, store, jar: () => jar, keys: () => calls.map((c) => c.key) };
}

const ok = (b) => [200, b];
const ME = 'GET /api/arena/me';

test('chưa có phiên: tạo khách MỘT lần, không gọi refresh vô ích, rồi gọi API kèm Bearer của khách', async () => {
  const t = await moi({ routes: { 'POST /auth/guest': [[201, { access: 'G1', refreshExpiresIn: 3600 }]], [ME]: [ok({ rating: 1000 })] } });
  const r = await t.mod.arenaApi.me();
  assert.equal(r.rating, 1000);
  assert.deepEqual(t.keys(), ['POST /auth/guest', ME]);
  assert.equal(t.calls[1].auth, 'Bearer G1');
  assert.equal(t.store.get('pe_access'), 'G1', 'phiên khách phải dùng CHUNG khoá pe_access với app');
  assert.match(t.jar(), /pe_has_session=1/, 'proxy.ts của Next đọc cờ này');
});

test('401 → refresh phiên ĐANG CÓ rồi gọi lại; không tạo khách', async () => {
  const t = await moi({
    access: 'OLD', cookie: 'pe_has_session=1',
    routes: { [ME]: [[401, { error: { status: 401, message: 'hết hạn' } }], ok({ rating: 1234 })], 'POST /auth/refresh': [ok({ access: 'NEW' })] },
  });
  assert.equal((await t.mod.arenaApi.me()).rating, 1234);
  assert.deepEqual(t.keys(), [ME, 'POST /auth/refresh', ME]);
  assert.equal(t.calls[0].auth, 'Bearer OLD');
  assert.equal(t.calls[2].auth, 'Bearer NEW');
  assert.equal(t.store.get('pe_access'), 'NEW');
});

for (const [tên, loi] of [['503', [503, { error: { status: 503, message: 'bận' } }]], ['429', [429, null]], ['rớt mạng', 'NETWORK']]) {
  test(`refresh lỗi TẠM (${tên}) → SESSION_TEMP, GIỮ phiên cũ, KHÔNG tạo khách (bẫy L6959)`, async () => {
    const t = await moi({
      access: 'OLD', cookie: 'pe_has_session=1',
      routes: { [ME]: [[401, null]], 'POST /auth/refresh': [loi], 'POST /auth/guest': [ok({ access: 'GUEST' })] },
    });
    await assert.rejects(t.mod.arenaApi.me(), (e) => e.code === 'SESSION_TEMP');
    assert.ok(!t.keys().includes('POST /auth/guest'), `không được tạo khách: ${t.keys().join(' → ')}`);
    assert.equal(t.store.get('pe_access'), 'OLD');
    assert.match(t.mod.describe(new t.mod.ArenaApiError(503, 'x', 'SESSION_TEMP')), /phiên/);
  });
}

test('refresh 401/403 (phiên chết thật) → xoá phiên cũ rồi MỚI tạo khách', async () => {
  const t = await moi({
    access: 'DEAD', cookie: 'pe_has_session=1',
    routes: { [ME]: [[401, null], ok({ rating: 1000 })], 'POST /auth/refresh': [[401, null]], 'POST /auth/guest': [[201, { access: 'G2' }]] },
  });
  assert.equal((await t.mod.arenaApi.me()).rating, 1000);
  // tab khác vừa rotate cookie cũng ra 401 → api.js thử refresh lại đúng một lần trước khi kết luận
  assert.deepEqual(t.keys(), [ME, 'POST /auth/refresh', 'POST /auth/refresh', 'POST /auth/guest', ME]);
  assert.equal(t.calls.at(-1).auth, 'Bearer G2');
});

test('trong iframe của app: nhờ __PE_refreshAccess của trang cha, KHÔNG tự gọi /auth/refresh song song', async () => {
  let nho = 0;
  const parent = {
    __PE_refreshAccess: async () => { nho++; globalThis.localStorage.setItem('pe_access', 'P1'); return 'P1'; },
  };
  const t = await moi({ access: 'OLD', parent, routes: { [ME]: [[401, null], ok({ rating: 1500 })] } });
  assert.equal((await t.mod.arenaApi.me()).rating, 1500);
  assert.equal(nho, 1);
  assert.deepEqual(t.keys(), [ME, ME], 'rotate + blacklist: hai tầng cùng refresh thì một tầng bị 401 oan');
  assert.equal(t.calls[1].auth, 'Bearer P1');
});

test('trang cha refresh thất bại mà còn token → coi là lỗi tạm, không tạo khách', async () => {
  const parent = { __PE_refreshAccess: async () => null };
  const t = await moi({ access: 'OLD', parent, routes: { [ME]: [[401, null]], 'POST /auth/guest': [ok({ access: 'X' })] } });
  await assert.rejects(t.mod.arenaApi.me(), (e) => e.code === 'SESSION_TEMP');
  assert.ok(!t.keys().includes('POST /auth/guest'));
});

test('mã lỗi của gateway tới được người chơi: code + Retry-After → câu tiếng Việt đúng', async () => {
  const t = await moi({
    access: 'A',
    routes: {
      'POST /api/arena/matches/7/submissions': [[429, { error: { status: 429, message: 'Nộp quá nhanh', detail: null, code: 'SUBMIT_TOO_FAST' }, request_id: 'r' }, { 'Retry-After': '7' }]],
      'POST /api/arena/rooms/join': [[404, { error: { status: 404, message: 'Không thấy', code: 'ROOM_NOT_FOUND' } }]],
      'POST /api/arena/matches/8/submissions': [[503, { error: { status: 503, message: 'tắt', code: 'GRADER_OFFLINE' } }]],
    },
  });
  const loi = async (p) => { try { await p; } catch (e) { return e; } assert.fail('phải ném lỗi'); };
  const e1 = await loi(t.mod.arenaApi.submit(7, 'x'));
  assert.equal(e1.code, 'SUBMIT_TOO_FAST');
  assert.equal(e1.retryAfter, 7);
  assert.match(t.mod.describe(e1), /7 giây/);
  const e2 = await loi(t.mod.arenaApi.joinRoom('ZZZZZZ'));
  assert.equal(e2.code, 'ROOM_NOT_FOUND');
  assert.match(t.mod.describe(e2), /Không tìm thấy phòng/);
  const e3 = await loi(t.mod.arenaApi.submit(8, 'x'));
  assert.equal(e3.code, 'GRADER_OFFLINE');
  assert.match(t.mod.describe(e3), /không bị tính/);
});

// 02/12/2026: DB production thiếu bảng arena_* nên mọi lượt đọc trả 500 có phong bì, mà trang báo "Offline · chưa kết
// nối được máy chủ" — người vận hành đi bật máy chấm Azure thay vì chạy migration. engine.js phân "offline"/"lỗi máy
// chủ" theo `status`, nên `status` ở đây phải giữ đúng: 0 CHỈ khi không tới được máy chủ.
test('máy chủ trả 500 có phong bì → status 500 + request_id (không phải offline); 5xx KHÔNG thân → status 0', async () => {
  const t = await moi({
    access: 'A',
    routes: {
      [ME]: [[500, { error: { status: 500, message: 'Đã có lỗi xảy ra', detail: null }, request_id: 'req-9' }]],
      'GET /api/arena/leaderboard': [[502, null]],
    },
  });
  const loi = async (p) => { try { await p; } catch (e) { return e; } assert.fail('phải ném lỗi'); };
  const e1 = await loi(t.mod.arenaApi.me());
  assert.equal(e1.status, 500, 'máy chủ CÓ trả lời: không được gộp vào "không kết nối được"');
  assert.equal(e1.requestId, 'req-9');
  const e2 = await loi(t.mod.arenaApi.leaderboard());
  assert.equal(e2.status, 0, 'proxy trả 502 trống: coi là chưa tới được máy chủ');
});

test('503: lệnh ĐỌC thử lại một lần, lệnh GHI (nộp bài) KHÔNG tự gửi lại', async () => {
  const bận = [503, { error: { status: 503, message: 'bận' } }, { 'Retry-After': '0.01' }];
  const t = await moi({
    access: 'A',
    routes: { [ME]: [bận, ok({ rating: 1001 })], 'POST /api/arena/matches/9/submissions': [bận] },
  });
  assert.equal((await t.mod.arenaApi.me()).rating, 1001);
  await assert.rejects(t.mod.arenaApi.submit(9, 'print(1)'));
  assert.deepEqual(t.keys(), [ME, ME, 'POST /api/arena/matches/9/submissions']);
});

test('whoAmI: tài khoản khách nhận ra theo đuôi @guest.local; thanh tài khoản đọc identity()', async () => {
  const t = await moi({ access: 'A', routes: { 'GET /api/user': [ok({ id: 41, name: 'Khách 1A2B', email: 'guest_x@guest.local' })] } });
  const w = await t.mod.whoAmI();
  assert.deepEqual(w, { id: 41, name: 'Khách 1A2B', guest: true });
  assert.equal(t.mod.account(), 'u41');
  assert.equal(t.mod.identity(), w);
});

test('phòng luyện hỏi bài đã học: chưa có phiên thì không gọi mạng, 401 hay lỗi thì thôi, không bao giờ tạo khách', async () => {
  const EN = 'GET /api/enrolled', guest = { 'POST /auth/guest': [ok({ access: 'GUEST' })], 'POST /auth/refresh': [ok({ access: 'NEW' })] };
  const t0 = await moi({ routes: { ...guest, [EN]: [ok({ enrolled: [] })] } });
  assert.equal(await t0.mod.baiDaHocTrenMayChu(), null);
  assert.deepEqual(t0.keys(), []);
  const t1 = await moi({ access: 'A', cookie: 'pe_has_session=1', routes: { ...guest, [EN]: [ok({ enrolled: [{ courseId: 'database', completedLessonNumbers: [9] }, { courseId: 'python_advanced', completedLessonNumbers: [1, 2, 5] }] })] } });
  assert.deepEqual(await t1.mod.baiDaHocTrenMayChu(), [1, 2, 5]);
  assert.equal(t1.calls[0].auth, 'Bearer A');
  for (const loi of [[401, null], [500, null], 'NETWORK', ok({}), ok({ enrolled: [{ courseId: 'python_advanced' }] })]) {
    const t = await moi({ access: 'A', cookie: 'pe_has_session=1', routes: { ...guest, [EN]: [loi] } });
    assert.equal(await t.mod.baiDaHocTrenMayChu(), null, JSON.stringify(loi));
    assert.deepEqual(t.keys(), [EN], JSON.stringify(loi));
  }
});
