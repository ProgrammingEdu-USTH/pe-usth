import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { laCaDuLieu } from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const FE = join(ROOT, 'frontend');

const doc = (...p) => readFileSync(join(FE, ...p), 'utf8');

const bundle = JSON.parse(
  readFileSync(join(ROOT, 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;

const coBaiTap = bundle.filter((b) => (b.content_json?.step_4?.tests ?? []).length);

test('laCaDuLieu: ca có `call` là dạng biểu thức, ca có `input` là dạng dữ liệu', () => {
  assert.equal(laCaDuLieu({ name: 'x', call: 'f(1)', expect: '1' }), false);
  assert.equal(laCaDuLieu({ name: 'x', input: [1], expected: 1 }), true);
  assert.equal(laCaDuLieu({ name: 'x', input: [], expected: null }), true);
});

test('bài CÓ contract thì không được trộn hai hợp đồng', () => {
  let thuanMotHopDong = 0;
  for (const b of coBaiTap) {
    const t = b.content_json.step_4.tests;
    const duLieu = t.filter(laCaDuLieu).length;
    const thuan = duLieu === 0 || duLieu === t.length;
    if (thuan) thuanMotHopDong += 1;
    if (b.content_json.step_4.contract) {
      assert.ok(
        thuan,
        `${b.lesson_code}: ${duLieu}/${t.length} ca dạng dữ liệu — bài CÓ contract mà trộn hai hợp đồng`,
      );
    }
  }
  assert.ok(
    thuanMotHopDong >= coBaiTap.length - 2,
    `${coBaiTap.length - thuanMotHopDong} bài trộn hợp đồng — quá nhiều, xem lại thay vì nới tiếp`,
  );
});

test('bài script khai ĐỦ cả inputVariable và resultVariable', () => {
  const script = coBaiTap.filter((b) => b.content_json.step_4.contract?.mode === 'script');
  assert.ok(script.length >= 1, 'bản dựng phải có bài mode=script để ca này nói được gì');
  for (const b of script) {
    const hd = b.content_json.step_4.contract;
    assert.ok(hd.inputVariable, `${b.lesson_code}: thiếu inputVariable`);
    assert.ok(hd.resultVariable, `${b.lesson_code}: thiếu resultVariable`);
  }
});

test('contract chỉ chứa khoá bộ chấm thật sự đọc', () => {
  const biet = new Set(['mode', 'inputVariable', 'resultVariable', 'returnType']);
  for (const b of coBaiTap) {
    for (const k of Object.keys(b.content_json.step_4.contract ?? {})) {
      assert.ok(biet.has(k), `${b.lesson_code}: contract có khoá lạ "${k}"`);
    }
  }
});

test('bài nào có ca dạng dữ liệu thì PHẢI có contract hoặc theo mặc định solve(data)', () => {
  for (const b of coBaiTap) {
    const s4 = b.content_json.step_4;
    if (!s4.tests.some(laCaDuLieu)) continue;
    const mode = s4.contract?.mode ?? 'function';
    assert.ok(
      mode === 'function' || mode === 'script',
      `${b.lesson_code}: contract.mode lạ: ${mode}`,
    );
    if (mode === 'function') {
      assert.match(
        s4.starterCode ?? '',
        /def\s+solve\s*\(/,
        `${b.lesson_code}: hợp đồng solve(data) nhưng khung đề không có def solve(`,
      );
    }
  }
});

test('useCodeRunner gửi contract của bài', () => {
  const src = doc('src', 'components', 'python-studio', 'useCodeRunner.ts');
  assert.match(
    src,
    /^\s*contract:\s*four\.contract,?$/m,
    'useCodeRunner.execute() phải đưa four.contract vào RunRequest',
  );
});

test('runner gửi contract trong postMessage', () => {
  const src = doc('src', 'components', 'python-studio', 'runner', 'pyodide-runner.ts');
  assert.match(
    src,
    /^\s*contract:\s*request\.contract\s*\?\?\s*null,?$/m,
    'pyodide-runner.send() phải truyền contract sang worker',
  );
});

test('contract gửi đi là null, KHÔNG phải undefined', () => {
  const src = doc('src', 'components', 'python-studio', 'runner', 'pyodide-runner.ts');
  assert.ok(
    !/contract:\s*request\.contract,/.test(src),
    'gửi contract mà không có `?? null` thì worker JSON.stringify ra "undefined"',
  );
});

test('worker đọc contract từ thông điệp', () => {
  const src = doc('public', 'static', 'js', 'studio-lesson.worker.js');
  assert.match(
    src,
    /^\s*const contract = data\.contract/m,
    'studio-lesson.worker.js phải đọc data.contract',
  );
});

test('worker truyền contract vào _studio_main ở ĐÚNG vị trí tham số thứ 6', () => {
  const src = doc('public', 'static', 'js', 'studio-lesson.worker.js');
  const dau = src.indexOf('grade(');
  assert.notEqual(dau, -1, 'không tìm thấy lời gọi grade(...) trong worker');
  let sau = dau + 'grade('.length;
  let sau_ngoac = 1;
  while (sau < src.length && sau_ngoac > 0) {
    if (src[sau] === '(') sau_ngoac += 1;
    else if (src[sau] === ')') sau_ngoac -= 1;
    sau += 1;
  }
  assert.equal(sau_ngoac, 0, 'lời gọi grade(...) không đóng ngoặc');
  const doi = src.slice(dau + 'grade('.length, sau - 1);
  assert.match(doi, /JSON\.stringify\(stdin\)/, 'tham số 4 phải là stdin');
  assert.match(doi, /'null'/, "tham số 5 (perf_json) phải là 'null'");
  assert.match(doi, /JSON\.stringify\(contract\)/, 'tham số 6 phải là contract');
  assert.ok(
    doi.indexOf("'null'") < doi.indexOf('JSON.stringify(contract)'),
    'contract phải đứng SAU perf_json',
  );
});

test('harness khai contract_json và phân nhánh theo trường có mặt', () => {
  const py = readFileSync(
    join(FE, 'public', 'static', 'js', 'studio-harness.py'), 'utf8');
  assert.match(py, /def _studio_main\([^)]*contract_json/s,
    '_studio_main phải nhận contract_json');
  assert.match(py, /^\s*if 'call' in case:/m,
    "phân nhánh phải theo `'call' in case`, không theo một cờ riêng");
  assert.match(py, /_chay_ca_du_lieu\(studio, case, hop_dong or \{\}\)/,
    'nhánh dữ liệu phải gọi _chay_ca_du_lieu');
});

test('bản dựng có 143 bài tập được chấm và 480 ca', () => {
  const ca = coBaiTap.reduce((s, b) => s + b.content_json.step_4.tests.length, 0);
  assert.equal(coBaiTap.length, 143, 'số bài có bài tập được chấm');
  assert.equal(ca, 480, 'tổng số ca chấm');
});

test('mọi bài tập được chấm đều có lời giải mẫu KHÁC khung đề', () => {
  for (const b of coBaiTap) {
    const s4 = b.content_json.step_4;
    assert.ok(s4.solutionCode?.trim(), `${b.lesson_code}: không có lời giải mẫu`);
    assert.notEqual(
      s4.solutionCode.trim(), (s4.starterCode ?? '').trim(),
      `${b.lesson_code}: lời giải mẫu trùng khung đề`,
    );
  }
});

test('CỔNG LUYỆN TẬP: chưa gõ gì thì không xem được đáp án', () => {
  const src = doc('src', 'components', 'python-studio', 'screens', 'PracticeScreen.tsx');
  assert.match(src, /disabled=\{!typed\.trim\(\)/);
  assert.match(src, /Viết thử rồi mới xem được/);
});
