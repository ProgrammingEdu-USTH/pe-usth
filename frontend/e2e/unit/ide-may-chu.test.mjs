// Bàn thí nghiệm chạy mã trên MÁY CHỦ (src/lib/ide-may-chu.ts) — chỉ tài khoản thật; máy chủ không dùng được
// hay thiếu thư viện thì chạy lại trong trình duyệt và NÓI vì sao (chủ dự án quyết 02/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const M = await import('../../src/lib/ide-may-chu.ts');

const token = (email) => ['h', Buffer.from(JSON.stringify({ sub: 7, email })).toString('base64url'), 's'].join('.');
const THAT = token('nguoi@dung.vn');
const KHACH = token('guest_0a1b2c3d-0000-4000-8000-000000000000@guest.local');

test('chỉ tài khoản thật đi máy chủ; khách và người chưa có phiên chạy trong trình duyệt (không gọi mạng)', () => {
  M._quenNghi();
  assert.equal(M.nenChayMayChu(THAT), true);
  assert.equal(M.nenChayMayChu(KHACH), false);
  assert.equal(M.nenChayMayChu(null), false);
  assert.equal(M.nenChayMayChu('rac'), false);
});

test('200: trả kết quả của máy chủ; thiếu thư viện → chạy trong trình duyệt, kèm tên thư viện', () => {
  const ok = M.docPhanHoiMayChu(200, { stdout: 'hi\n', stderr: '', exitCode: 0, timedOut: false, outputTruncated: false, durationMs: 13 });
  assert.deepEqual(ok, { kind: 'ok', result: { stdout: 'hi\n', stderr: '', exitCode: 0, timedOut: false, outputTruncated: false, durationMs: 13 } });
  const het = M.docPhanHoiMayChu(200, { stdout: '', stderr: '', exitCode: null, timedOut: true });
  assert.equal(het.result.timedOut, true);
  assert.equal(het.result.exitCode, null);
  const thieu = M.docPhanHoiMayChu(200, { stdout: '', missingModule: 'pandas' });
  assert.equal(thieu.kind, 'trinh-duyet');
  assert.match(thieu.ghiChu, /pandas/);
});

test('máy chủ tắt/bận/mất mạng → chạy trong trình duyệt và NGHỈ 60 s; 403 thì không nghỉ', () => {
  M._quenNghi();
  const t = 1_000_000;
  const tat = M.docPhanHoiMayChu(503, { error: { status: 503, code: 'GRADER_OFFLINE' } }, t);
  assert.equal(tat.kind, 'trinh-duyet');
  assert.match(tat.ghiChu, /chưa sẵn sàng/);
  assert.equal(M.nenChayMayChu(THAT, t + 1), false, 'vừa tắt mà vẫn hỏi lại: mỗi lần bấm Chạy thêm một vòng mạng vô ích');
  assert.equal(M.nenChayMayChu(THAT, t + M.IDE_MAY_CHU_NGHI_MS), true);

  M._quenNghi();
  assert.match(M.docPhanHoiMayChu(503, { error: { code: 'GRADER_BUSY' } }, t).ghiChu, /bận/);
  M._quenNghi();
  assert.match(M.docPhanHoiMayChu(0, null, t).ghiChu, /chưa sẵn sàng/);
  M._quenNghi();
  const cam = M.docPhanHoiMayChu(403, { error: { code: 'LOGIN_REQUIRED' } }, t);
  assert.equal(cam.kind, 'trinh-duyet');
  assert.equal(M.nenChayMayChu(THAT, t + 1), true);
});

test('chayTrenMayChu: gửi đúng route/thân; bấm Dừng → "dung"; lỗi mạng → trình duyệt', async () => {
  M._quenNghi();
  const goi = [];
  const fetcher = async (path, opts) => {
    goi.push({ path, method: opts.method, body: JSON.parse(opts.body) });
    return new Response(JSON.stringify({ stdout: 'x\n', stderr: '', exitCode: 0, durationMs: 5 }), { status: 200 });
  };
  const r = await M.chayTrenMayChu('print("x")', { fetcher, signal: new AbortController().signal });
  assert.equal(r.kind, 'ok');
  assert.deepEqual(goi, [{ path: '/api/python/run', method: 'POST', body: { code: 'print("x")', stdin: '' } }]);

  const ctrl = new AbortController();
  const treo = (_p, opts) => new Promise((_ok, loi) => opts.signal.addEventListener('abort', () => loi(new Error('abort'))));
  const p = M.chayTrenMayChu('x', { fetcher: treo, signal: ctrl.signal });
  ctrl.abort();
  assert.deepEqual(await p, { kind: 'dung' });

  const hong = await M.chayTrenMayChu('x', { fetcher: async () => { throw new TypeError('fetch failed'); }, signal: new AbortController().signal });
  assert.equal(hong.kind, 'trinh-duyet');
  M._quenNghi();
});

test('chayTrenMayChu: máy không có AbortSignal.any (iPhone iOS 17.3 trở xuống) vẫn gửi máy chủ, vẫn dừng và vẫn có hạn giờ', async (t) => {
  M._quenNghi();
  const goc = AbortSignal.any;
  AbortSignal.any = undefined;
  t.after(() => { AbortSignal.any = goc; M._quenNghi(); });
  let tinHieu;
  const fetcher = async (_p, opts) => {
    tinHieu = opts.signal;
    return new Response(JSON.stringify({ stdout: 'x\n', stderr: '', exitCode: 0, durationMs: 5 }), { status: 200 });
  };
  const r = await M.chayTrenMayChu('x', { fetcher, signal: new AbortController().signal });
  assert.equal(r.kind, 'ok');
  assert.equal(tinHieu.aborted, false);

  const treo = (_p, opts) => new Promise((_ok, loi) => opts.signal.addEventListener('abort', () => loi(new Error('abort'))));
  const ctrl = new AbortController();
  const p = M.chayTrenMayChu('x', { fetcher: treo, signal: ctrl.signal });
  ctrl.abort();
  assert.deepEqual(await p, { kind: 'dung' });

  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cham = M.chayTrenMayChu('x', { fetcher: treo, signal: new AbortController().signal });
  t.mock.timers.tick(M.IDE_MAY_CHU_TIMEOUT_MS + 1);
  assert.equal((await cham).kind, 'trinh-duyet');
});
