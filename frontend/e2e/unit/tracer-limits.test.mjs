import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const NGUON = new URL('../../../scripts/tracer/pe_tracer.py', import.meta.url);
const MIN = new URL('../../public/static/py/pe_tracer.min.py', import.meta.url);
const IDE_TRACE = new URL('../../src/lib/ide-trace.ts', import.meta.url);
const RUNNER_TYPES = new URL(
  '../../src/components/python-studio/runner/types.ts',
  import.meta.url,
);
const DO = new URL('../../../scripts/tracer/do-settrace.mjs', import.meta.url);

function doc(url) {
  return readFileSync(url, 'utf8').replace(/\r/g, '');
}

function tran(text, khoa) {
  const m = new RegExp(`['"]${khoa}['"]\\s*:\\s*(\\d+)(?:\\s*\\*\\s*(\\d+))?`).exec(text);
  assert.ok(m, `không thấy trần ${khoa} trong PE_LIMITS`);
  return Number(m[1]) * (m[2] ? Number(m[2]) : 1);
}

const nguon = doc(NGUON);

test('trần thời gian của tracer phải THẮNG trần 5 giây của bài học, còn chỗ gửi vết về', () => {
  const execMs = Number(/execMs:\s*(\d+)/.exec(doc(RUNNER_TYPES))?.[1]);
  assert.ok(Number.isFinite(execMs), 'không đọc được execMs trong runner/types.ts');
  const budget = tran(nguon, 'timeBudgetMs');
  assert.ok(
    budget <= execMs - 1000,
    `timeBudgetMs=${budget} không thắng được trần ${execMs} ms của bài học `
      + '(cần nhỏ hơn ít nhất 1 giây để kịp tuần tự hoá và gửi vết). '
      + 'Hạ timeBudgetMs trong scripts/tracer/pe_tracer.py, đừng nâng execMs.',
  );
});

test('và cũng phải thắng hạn của ide-trace.ts — hạn đó cố ý phải THUA', () => {
  const timeout = Number(/const TIMEOUT_MS = ([\d_]+)/.exec(doc(IDE_TRACE))?.[1].replace(/_/g, ''));
  assert.ok(Number.isFinite(timeout), 'không đọc được TIMEOUT_MS trong ide-trace.ts');
  const budget = tran(nguon, 'timeBudgetMs');
  assert.ok(
    budget < timeout,
    `timeBudgetMs=${budget} >= TIMEOUT_MS=${timeout}: lớp ngoài sẽ terminate() `
      + 'trước khi tracer kịp trả vết, và người học nhận một ô trống.',
  );
});

test('trần byte không được tụt về mức cắt một chương trình tầm thường ở bước 150', () => {
  const bytes = tran(nguon, 'maxBytes');
  assert.ok(
    bytes >= 1024 * 1024,
    `maxBytes=${bytes} byte: dưới 1 MB thì vết của một chương trình có list/dict `
      + 'bị cắt sau trăm bước đầu. Trần cũ 700 KB là dấu vết của stdout 1 MB '
      + 'bên Node, không phải giới hạn của trình duyệt.',
  );
});

test('bản .min.py mà trình duyệt tải mang ĐÚNG ba trần của nguồn', () => {
  assert.ok(existsSync(MIN), 'không thấy pe_tracer.min.py');
  const min = doc(MIN);
  for (const khoa of ['maxSteps', 'maxBytes', 'timeBudgetMs']) {
    assert.equal(
      tran(min, khoa), tran(nguon, khoa),
      `${khoa} lệch giữa nguồn và bản .min.py — chạy: node scripts/build-tracer-source.mjs`,
    );
  }
});

test('maxSteps giữ 1000, và chạm trần thì NGỪNG GHI chứ không cắt chương trình', () => {
  assert.equal(tran(nguon, 'maxSteps'), 1000);
  assert.match(
    nguon,
    /if len\(st\["steps"\]\) >= lim\["maxSteps"\]:\n\s+st\["stop"\] = "step-limit"\n(?:\s+#[^\n]*\n)*\s+return _stop_tracing\(\)/,
    'nhánh chạm trần bước không còn trả về _stop_tracing(): trả None là CẮT vết '
      + 'im lặng ở một chương trình vẫn đang chạy, trả tracer là mất cả chỗ ngừng ghi.',
  );
  assert.match(
    nguon,
    /if st\["watchdog"\]:\n\s+st\["off"\] = True\n\s+sys\.settrace\(None\)\n\s+return None\n\s+return tracer/,
    '_stop_tracing không còn GIỮ callback khi thiếu báo thức. Trong Pyodide '
      + 'signal.setitimer không tồn tại, nên bỏ nhánh này là bỏ chỗ DUY NHẤT '
      + 'còn canh được timeBudgetMs.',
  );
});

test('bộ đo hệ số chậm còn đo trong module worker THẬT, không trong Node', () => {
  assert.ok(existsSync(DO), 'không thấy scripts/tracer/do-settrace.mjs');
  const d = doc(DO);
  assert.match(
    d,
    /new Worker\('\/static\/js\/ide\.worker\.js', \{ type: 'module' \}\)/,
    'do-settrace.mjs không còn tạo module worker từ /static/js/ide.worker.js',
  );
  for (const can of ["type: 'warmup'", "type: 'run'", "type: 'trace'"]) {
    assert.ok(d.includes(can), `do-settrace.mjs không còn gửi ${can}`);
  }
});
