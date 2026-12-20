/**
 * T-04 (pilot 2 tuần): `scripts/smoke-prod.mjs` chỉ đọc production và nói đúng
 * bản nào đang chạy. Mọi ca dùng fetch giả, không ca nào gọi mạng.
 *
 * Bốn điều phải giữ:
 *  1. Chỉ GET, chỉ ba đường (`/`, `/health`, `/health/ready`) — không mở bài học,
 *     vì một lượt mở bài trên production tạo tài khoản khách.
 *  2. Lệch bản, DB down, hết giờ là TRƯỢT (thoát 1).
 *  3. Thiếu dấu build hoặc thiếu mốc SHA là KHÔNG ĐO ĐƯỢC (thoát 2), không đỏ oan, không xanh giả.
 *  4. Backend chưa khai commit (chờ T-06) thì ghi "chưa biết", không tự coi là đạt.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chay, cungCommit, docTheBuild, duongKiem } from '../../../scripts/smoke-prod.mjs';

const SHA = '6ef8c74a1b2c3d4e5f60718293a4b5c6d7e8f901';
const html = (sha) => `<html><head><meta name="pe-build" content="${sha}"></head></html>`;

/** fetch giả: bảng url → {status, body} hoặc lỗi; ghi lại mọi lời gọi. */
function fetchGia(bang) {
  const goi = [];
  const fn = async (url, opt) => {
    goi.push({ url, method: opt?.method });
    const v = bang[url];
    if (v instanceof Error) throw v;
    if (!v) throw new TypeError('fetch failed');
    return { status: v.status, text: async () => v.body };
  };
  fn.goi = goi;
  return fn;
}

const D = duongKiem('https://fe.test/', 'https://api.test');
const binhThuong = (over = {}) => ({
  [D.trang]: { status: 200, body: html(SHA.slice(0, 7)) },
  [D.health]: { status: 200, body: JSON.stringify({ status: 200, message: 'ok', db: 'up' }) },
  [D.ready]: { status: 200, body: '{"status":"ready"}' },
  ...over,
});
const chayVoi = (bang, sha = SHA) =>
  chay({ frontend: 'https://fe.test/', api: 'https://api.test', sha, fetchFn: fetchGia(bang), timeoutMs: 50 });

test('mọi thứ đúng: thoát 0, nhưng commit backend ghi "chưa biết" vì /health chưa khai (chờ T-06)', async () => {
  const kq = await chayVoi(binhThuong());
  assert.equal(kq.maThoat, 0);
  assert.equal(kq.muc.find((m) => m.ten === 'frontend-build').trangThai, 'dat');
  assert.equal(kq.muc.find((m) => m.ten === 'backend-build').trangThai, 'chua-biet');
  assert.equal(kq.doTre.health.length, 2, 'đo cả lượt lạnh và lượt nóng');
});

test('frontend chạy commit khác: TRƯỢT, thoát 1', async () => {
  const kq = await chayVoi(binhThuong({ [D.trang]: { status: 200, body: html('abcdef1') } }));
  assert.equal(kq.maThoat, 1);
  assert.equal(kq.muc.find((m) => m.ten === 'frontend-build').trangThai, 'truot');
});

test('DB down hoặc /health/ready 503: TRƯỢT, thoát 1', async () => {
  const kq = await chayVoi(
    binhThuong({
      [D.health]: { status: 200, body: JSON.stringify({ status: 200, db: 'down' }) },
      [D.ready]: { status: 503, body: '{}' },
    }),
  );
  assert.equal(kq.maThoat, 1);
  assert.equal(kq.muc.find((m) => m.ten === 'db').trangThai, 'truot');
  assert.equal(kq.muc.find((m) => m.ten === 'ready').trangThai, 'truot');
});

test('backend hết giờ: TRƯỢT (máy chủ không trả lời là lỗi của buổi học, không phải "không đo được")', async () => {
  const het = new Error('timeout');
  het.name = 'TimeoutError';
  const kq = await chayVoi(binhThuong({ [D.health]: het, [D.ready]: het }));
  assert.equal(kq.maThoat, 1);
  assert.match(kq.muc.find((m) => m.ten === 'backend').chiTiet, /het-gio/);
});

test('thiếu thẻ build hoặc thiếu SHA mong đợi: KHÔNG ĐO ĐƯỢC, thoát 2 — không xanh giả', async () => {
  const a = await chayVoi(binhThuong({ [D.trang]: { status: 200, body: '<html></html>' } }));
  assert.equal(a.maThoat, 2);
  const b = await chayVoi(binhThuong(), null);
  assert.equal(b.maThoat, 2);
});

test('backend đã khai commit (sau T-06): khớp thì đạt, lệch thì trượt', async () => {
  const dung = await chayVoi(binhThuong({ [D.health]: { status: 200, body: JSON.stringify({ db: 'up', build: SHA }) } }));
  assert.equal(dung.muc.find((m) => m.ten === 'backend-build').trangThai, 'dat');
  const lech = await chayVoi(binhThuong({ [D.health]: { status: 200, body: JSON.stringify({ db: 'up', build: '1234567890' }) } }));
  assert.equal(lech.maThoat, 1);
});

test('chỉ GET, chỉ ba đường đã khai — không đường bài học, không /api', async () => {
  const f = fetchGia(binhThuong());
  await chay({ frontend: 'https://fe.test/', api: 'https://api.test', sha: SHA, fetchFn: f, timeoutMs: 50 });
  assert.ok(f.goi.length > 0);
  for (const g of f.goi) {
    assert.equal(g.method, 'GET');
    assert.ok([D.trang, D.health, D.ready].includes(g.url), `gọi lạ: ${g.url}`);
    assert.doesNotMatch(g.url, /\/lesson|\/api\//);
  }
});

test('so SHA theo tiền tố, đọc thẻ meta chặt', () => {
  assert.ok(cungCommit('6ef8c74', SHA));
  assert.ok(!cungCommit('6ef8c7', SHA), 'tiền tố dưới 7 ký tự không tính');
  assert.ok(!cungCommit(null, SHA));
  assert.equal(docTheBuild(html('6ef8c74')), '6ef8c74');
  assert.equal(docTheBuild('<meta name="pe-build" content="">'), null);
});
