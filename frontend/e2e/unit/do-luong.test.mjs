// PostHog chỉ được chạy SAU sự đồng ý, và không được mang đi thứ hộp đồng ý đã hứa là không gửi.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { PHIEN_BAN_DO_LUONG, taoDoLuong } from '../../src/lib/do-luong.ts';
import { taoBoGhi } from '../../src/lib/learning-events.ts';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const cho = () => new Promise((r) => setImmediate(r));
const token = (sub) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;

function dung({ khoa = 'phc_thu', sub = 7, du = {} } = {}) {
  const goi = [];
  let soLanNap = 0;
  const ph = new Proxy({}, { get: (_, ten) => (ten === 'then' ? undefined : (...a) => goi.push([ten, ...a])) });
  const kho = {
    getItem: (k) => du[k] ?? null,
    setItem: (k, v) => void (du[k] = v),
    removeItem: (k) => void delete du[k],
  };
  const dl = taoDoLuong({
    khoa,
    nap: async () => (soLanNap++, ph),
    kho: () => kho,
    layToken: () => token(sub),
  });
  const goiTen = (ten) => goi.filter((g) => g[0] === ten);
  return { dl, goi, goiTen, du, soLanNap: () => soLanNap };
}

test('chưa đồng ý thì không tải thư viện và không gửi gì', async () => {
  const t = dung();
  t.dl.khoiDongTuMay();
  t.dl.chup('x');
  t.dl.baoLoi(new Error('x'));
  t.dl.dat(false, PHIEN_BAN_DO_LUONG);
  await cho();
  assert.equal(t.soLanNap(), 0);
  assert.deepEqual(t.goi, []);
});

test('thiếu khoá, hoặc đồng ý với bản mô tả khác, thì không đo', async () => {
  const a = dung({ khoa: '' });
  a.dl.dat(true, PHIEN_BAN_DO_LUONG);
  const b = dung();
  b.dl.dat(true, '2026-11-19');
  await cho();
  assert.equal(a.soLanNap() + b.soLanNap(), 0);
});

test('đồng ý: tắt tự thu và quay màn hình, định danh CHỈ bằng mã số', async () => {
  const t = dung();
  t.dl.dat(true, PHIEN_BAN_DO_LUONG);
  t.dl.dat(true, PHIEN_BAN_DO_LUONG);
  await cho();
  assert.equal(t.soLanNap(), 1);
  assert.equal(t.goiTen('init').length, 1);
  const cauHinh = t.goiTen('init')[0][2];
  assert.equal(cauHinh.autocapture, false);
  assert.equal(cauHinh.disable_session_recording, true);
  assert.equal(cauHinh.capture_heatmaps, false);
  assert.equal(cauHinh.api_host, '/ingest');
  assert.deepEqual(t.goiTen('identify')[0], ['identify', '7']);
});

test('địa chỉ trang bị cắt tham số lạ trước khi gửi (token đặt lại mật khẩu)', async () => {
  const t = dung();
  t.dl.dat(true, PHIEN_BAN_DO_LUONG);
  await cho();
  const { before_send } = t.goiTen('init')[0][2];
  const ra = before_send({
    properties: { $current_url: 'https://a.b/dat-lai?token=bimat&lesson=3#phan', $referrer: 'https://a.b/?email=x@y.z', n: 1 },
    $set_once: { $initial_current_url: 'https://a.b/?token=bimat' },
  });
  assert.equal(ra.properties.$current_url, 'https://a.b/dat-lai?lesson=3');
  assert.equal(ra.properties.$referrer, 'https://a.b/');
  assert.equal(ra.$set_once.$initial_current_url, 'https://a.b/');
  assert.equal(ra.properties.n, 1);
});

test('cờ ở máy chỉ có hiệu lực cho đúng tài khoản và đúng bản mô tả', async () => {
  const khac = dung({ du: { 'pe-do-luong': `${PHIEN_BAN_DO_LUONG}:8` } });
  khac.dl.khoiDongTuMay();
  const cu = dung({ du: { 'pe-do-luong': '2026-11-19:7' } });
  cu.dl.khoiDongTuMay();
  const dungNguoi = dung({ du: { 'pe-do-luong': `${PHIEN_BAN_DO_LUONG}:7` } });
  dungNguoi.dl.khoiDongTuMay();
  await cho();
  assert.equal(khac.soLanNap() + cu.soLanNap(), 0);
  assert.deepEqual(khac.du, {});
  assert.equal(dungNguoi.soLanNap(), 1);
});

test('rút lại: xoá cờ, tắt thư viện, không gửi thêm', async () => {
  const t = dung();
  t.dl.dat(true, PHIEN_BAN_DO_LUONG);
  await cho();
  t.dl.dat(false, PHIEN_BAN_DO_LUONG);
  t.dl.chup('sau-khi-rut');
  await cho();
  assert.deepEqual(t.du, {});
  assert.equal(t.goiTen('reset').length, 1);
  assert.equal(t.goiTen('opt_out_capturing').length, 1);
  assert.equal(t.goiTen('capture').length, 0);
});

test('sự kiện học: không mang câu báo lỗi, tên ca trượt hay chữ tự do; nhịp tim bỏ', async () => {
  const t = dung();
  t.dl.dat(true, PHIEN_BAN_DO_LUONG);
  const bai = { courseId: 'python_advanced', lessonNo: 3 };
  t.dl.chupSuKienHoc('X-Lesson.Heartbeat', bai, 'read-1', {});
  t.dl.chupSuKienHoc('Run.Test', bai, 'sandbox', {
    passed: false,
    errorType: 'NameError',
    errorMessage: "name 'mat_khau' is not defined",
    failed: ['ca của tôi', 'ca hai'],
    chuTuDo: 'x = 1',
  });
  t.dl.chupSuKienHoc('X-Runtime.Failure', bai, null, { reason: 'Traceback ...' });
  t.dl.chupSuKienHoc('X-Quiz.Answer', bai, null, { screenKind: 'mcq', picked: 'B', correct: false });
  await cho();
  const gui = t.goiTen('capture');
  assert.equal(gui.length, 3);
  assert.equal(gui[2][2].picked, 'B'); // khoá phương án đã chọn, không phải chữ tự gõ
  assert.deepEqual(gui[0][2], {
    passed: false,
    errorType: 'NameError',
    failedCount: 2,
    courseId: 'python_advanced',
    lessonNo: 3,
    screenKey: 'sandbox',
  });
  assert.deepEqual(gui[1][2], { courseId: 'python_advanced', lessonNo: 3 });
});

test('bộ ghi nhật ký chỉ chuyển tiếp SAU cổng đồng ý', () => {
  const chuyen = [];
  const bo = taoBoGhi({ gui: () => {}, hen: () => () => {}, chuyenTiep: (kind) => chuyen.push(kind) });
  bo.datBoiCanh({ courseId: 'c', lessonNo: 1 });
  bo.ghi('X-Lesson.Open');
  assert.deepEqual(chuyen, []);
  bo.datDongY(true);
  bo.datBoiCanh({ courseId: 'c', lessonNo: 1 });
  bo.ghi('X-Lesson.Open');
  assert.deepEqual(chuyen, ['X-Lesson.Open']);
});

test('phiên bản đo lường khớp phiên bản đồng ý của máy chủ', () => {
  const be = readFileSync(join(GOC, 'src', 'learning-events', 'learning-event-consent.ts'), 'utf8');
  assert.equal(/PHIEN_BAN_DONG_Y = '([\d-]+)'/.exec(be)?.[1], PHIEN_BAN_DO_LUONG);
});

test('`posthog-js` chỉ được nạp qua cửa `do-luong.ts`', () => {
  const src = join(GOC, 'frontend', 'src');
  const dung = readdirSync(src, { recursive: true })
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => /['"]posthog-js/.test(readFileSync(join(src, f), 'utf8')))
    .map((f) => f.replaceAll('\\', '/'));
  assert.deepEqual(dung, ['lib/do-luong.ts']);
});
