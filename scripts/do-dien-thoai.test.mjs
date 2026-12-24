// Không cần Chromium hay mạng để kiểm cách tính, bảo vệ API và xử lý lượt hỏng.
import assert from 'node:assert/strict';
import test from 'node:test';
import { busy, fixture, intercept, median, pages, policy, report, sample, throttle } from './do-dien-thoai.mjs';

const web = 'https://www.programmingedu.io.vn';
const api = 'https://api.programmingedu.io.vn';
const point = path => ({ path, lcpMs: 900, busyMs: 500, bytes: 300, requests: 4, build: 'abcdef1' });

test('đúng 7 URL, không làm mất tham số bài đầu', () => {
  assert.deepEqual([...pages.keys()], ['/', '/lo-trinh', '/bookshelf/python',
    '/lesson/python_advanced?lesson=0', '/quan-may', '/ide', '/login']);
});

test('chỉ đọc trang và tài nguyên, chặn yêu cầu ghi và bên thứ ba', () => {
  assert.equal(policy(web + '/_next/a.js', 'GET'), 'read');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(policy(web, method), 'block');
  assert.equal(policy('https://other.invalid/a.js', 'GET'), 'block');
});

test('API cùng gốc, khác gốc, đăng nhập và OPTIONS đều trả tại chỗ', async () => {
  for (const [url, method] of [[web + '/api/user', 'GET'], [api + '/new', 'GET'],
    [api + '/api/lessons/1/complete', 'POST'], [web + '/auth/guest', 'POST'], [api, 'OPTIONS']]) {
    const result = await intercept({
      request: () => ({ url: () => url, method: () => method, headers: () => ({}) }),
      fulfill: args => args, continue: () => assert.fail('lọt API'), abort: () => assert.fail('thiếu dữ liệu giả'),
    });
    assert.equal(result.headers['access-control-allow-origin'], web);
    if (method === 'OPTIONS') assert.equal(result.status, 204);
    else assert.ok(result.json.ok);
  }
});

test('trang bài nhận nội dung PY01 và phiên thử không có bài hoàn thành', () => {
  const data = fixture('/api/courses/python_advanced/lessons/1/content');
  assert.match(data.lesson.title, /^PY01/);
  assert.ok(data.lesson.contentJson.step_1);
  assert.equal(fixture('/api/enrolled').enrolled[0].completedLessons, 0);
});

test('đo chênh lệch thời gian luồng chính và chuẩn hóa cửa sổ 5 giây', () => {
  const start = { Timestamp: 11, TaskDuration: 2 };
  assert.deepEqual(busy(start, { Timestamp: 16.1, TaskDuration: 3.02 }), { taskUs: 1020000, elapsedUs: 5100000, busyMs: 1000, elapsedMs: 5100 });
  assert.throws(() => busy(start, start));
  assert.throws(() => busy(start, { Timestamp: 16, TaskDuration: 9 }));
});

test('trung vị số từng cột độc lập, cho phép luồng chính rảnh', () => {
  const r = point('/');
  const a = { ...r, lcpMs: 99, busyMs: 0, bytes: 310, requests: 8 };
  const b = { ...r, lcpMs: 1001, busyMs: 100, bytes: 130, requests: 9 };
  assert.deepEqual(median([a, r, b]), { lcpMs: 900, busyMs: 100, bytes: 300, requests: 8 });
});

test('không gộp khác trang, khác bản dựng hoặc số liệu thiếu', () => {
  const r = point('/');
  assert.throws(() => median([r, r]));
  for (const bad of [{ path: '/ide' }, { build: 'abcdef2' }, { bytes: NaN }, { lcpMs: 0 }])
    assert.throws(() => median([r, r, { ...r, ...bad }]));
});

test('cha đặt hạn 90 giây cho riêng mỗi tiến trình đo', () => {
  assert.throws(() => sample('/ide', (_, args, opts) => {
    assert.deepEqual(args.slice(-2), ['--trial', '/ide']);
    assert.equal(opts.timeout, 90_000);
    assert.equal(opts.killSignal, 'SIGKILL');
    return { error: new Error('ETIMEDOUT') };
  }), /ETIMEDOUT/);
});

test('lượt hỏng làm kết quả đỏ, giữ bảng các trang còn lại và log đủ 21 dòng', () => {
  const out = [], log = [];
  const ok = report(path => {
    if (!log.length) throw new Error('timeout');
    return point(path);
  }, line => out.push(line), line => log.push(JSON.parse(line)));
  assert.equal(ok, false);
  assert.equal(log.length, 21);
  assert.match(out.join('\n'), /Cần đủ ba lượt/);
  assert.match(out.join('\n'), /login.*900.*500.*10\.0.*300.*4/);
});

test('phiên đủ 21 lượt cùng bản dựng mới cho bảng hợp lệ', () => {
  const skip = () => {};
  assert.equal(report(point, skip, skip), true);
  assert.equal(report(p => ({ ...point(p), build: p }), skip, skip), false);
});

test('CDP đặt CPU chậm 4 lần và 1,6 megabit mỗi giây theo đơn vị byte', async () => {
  const calls = new Map();
  await throttle({ send: (key, value) => calls.set(key, value) });
  assert.deepEqual(calls.get('Emulation.setCPUThrottlingRate'), { rate: 4 });
  assert.deepEqual(calls.get('Network.emulateNetworkConditions'), {
    offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 200_000,
  });
  assert.equal(calls.get('Network.setCacheDisabled').cacheDisabled, true);
});

test('không coi tải thiếu tài nguyên là cải thiện tốc độ', () => {
  const r = point('/ide');
  for (const bad of [{ failed: ['/a.js'] }, { blocked: ['other.invalid/a'] }])
    assert.throws(() => median([r, r, { ...r, ...bad }]), /tài nguyên/);
});

test('không ghi số của trang khác vào hàng đang đo', () => {
  const skip = () => {};
  assert.equal(report(() => point('/login'), skip, skip), false);
});

test('giữ tác vụ dưới nửa mili giây và lưu đủ số để tính lại', () => {
  const first = { Timestamp: 1000, TaskDuration: 2 };
  const last = { Timestamp: 1005.002134, TaskDuration: 2.000105 };
  const r = busy(first, last);
  assert.equal(r.taskUs, 105);
  assert.equal(r.elapsedUs, 5002134);
  assert.equal(r.busyMs, 105 * 5000 / 5002134);
  assert.throws(() => busy(first, { ...last, TaskDuration: 1 }));
  assert.throws(() => busy(first, { Timestamp: last.Timestamp }));
});

test('bảng phân biệt trung vị rất nhỏ, đúng 0 và đúng ngưỡng hiển thị', () => {
  const out = [];
  const inputs = [5, 0.105, 0.06, 0, 0, 0, 0.5, 0.5, 0.5];
  assert.equal(report(path => ({ ...point(path), busyMs: inputs.shift() ?? 1 }), s => out.push(s), () => {}), true);
  assert.match(out[3], /[|] 0[.]105 [|] <0[.]01 [|]/);
  assert.match(out[4], /[|] 0[.]000 [|] 0[.]00 [|]/);
  assert.match(out[5], /[|] 0[.]500 [|] 0[.]01 [|]/);
});
