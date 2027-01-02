import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  DU_LIEU_HOP_LE,
  validateStudioLesson,
} from '../../../src/course-admin/studio-lesson.schema.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const DU_LIEU_DIR = join(ROOT, 'frontend', 'public', 'static', 'da-dulieu');
const WORKER = readFileSync(
  join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-lesson.worker.js'), 'utf8');
const BUILD_PY = readFileSync(join(ROOT, 'scripts', 'pe-da', 'build.py'), 'utf8');
const CHECK_PY = readFileSync(join(ROOT, 'scripts', 'pe-da', 'check.py'), 'utf8');
const SCHEMA = readFileSync(
  join(ROOT, 'src', 'course-admin', 'studio-lesson.schema.ts'), 'utf8');
const RUNNER = readFileSync(
  join(ROOT, 'frontend', 'src', 'components', 'python-studio', 'runner',
    'pyodide-runner.ts'), 'utf8');
const USE_RUNNER = readFileSync(
  join(ROOT, 'frontend', 'src', 'components', 'python-studio', 'useCodeRunner.ts'), 'utf8');
const doc = (...p) => readFileSync(join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');
const CHECK_PYODIDE = doc('scripts', 'pe-da', 'check-pyodide.mjs');
const CHECK_PRACTICE = doc('scripts', 'pe-da', 'check-practice.mjs');

function baiDungDuLieu() {
  const duong = join(ROOT, 'scripts', 'pe-da', 'out', 'lessons.json');
  if (!existsSync(duong)) return null;
  const bundle = JSON.parse(readFileSync(duong, 'utf8'));
  return bundle.lessons.filter((b) => (b.content_json?.step_4?.dataFiles || []).length);
}

test('danh sách trắng ở schema KHỚP thư mục được phục vụ', () => {
  const tren_dia = readdirSync(DU_LIEU_DIR).filter((f) => f.endsWith('.csv')).sort();
  assert.deepEqual([...DU_LIEU_HOP_LE].sort(), tren_dia,
    'DU_LIEU_HOP_LE trong studio-lesson.schema.ts lệch với static/da-dulieu/');
  assert.ok(tren_dia.length > 0, 'không có file dữ liệu nào — cơ chế không có gì để nạp');
});

test('BỐN bản regex tên file giống nhau từng ký tự', () => {
  const mau = String.raw`^[a-z0-9_-]+\.csv$`;
  assert.ok(BUILD_PY.includes(`re.compile(r'${mau}')`), 'build.py: TEN_FILE_DU_LIEU lệch');
  assert.ok(CHECK_PY.includes(`re.compile(r'${mau}')`), 'check.py: TEN_FILE_DU_LIEU lệch');
  assert.ok(SCHEMA.includes(`const TEN_DU_LIEU = /${mau}/;`), 'schema: TEN_DU_LIEU lệch');
  assert.ok(WORKER.includes(`const TEN_DU_LIEU = /${mau}/;`), 'worker: TEN_DU_LIEU lệch');
});

test('mọi file trong danh sách trắng khớp chính regex đó', () => {
  const re = /^[a-z0-9_-]+\.csv$/;
  for (const ten of DU_LIEU_HOP_LE)
    assert.ok(re.test(ten), `"${ten}" trong danh sách trắng mà không khớp regex`);
});

function bai(step4) {
  return {
    schema: 'studio-lesson/v2',
    title: 'PD13 · JSON và Excel',
    step_1: { read: [[]] },
    step_4: { task: { title: 'Chạy thử', body: 'Ô này chạy Python.' }, ...step4 },
  };
}

test('schema CHẤP NHẬN tên file có trong bộ dữ liệu', () => {
  assert.deepEqual(validateStudioLesson(bai({ dataFiles: ['mon.csv', 'quay.csv'] })), []);
});

test('schema TỪ CHỐI file không có trong bộ dữ liệu', () => {
  const loi = validateStudioLesson(bai({ dataFiles: ['luong_nhan_vien.csv'] }));
  assert.equal(loi.length, 1);
  assert.match(loi[0], /không có trong bộ dữ liệu/);
});

test('schema TỪ CHỐI đường dẫn, không chỉ tên lạ', () => {
  for (const xau of ['../../pyodide/v314.0.7/pyodide-lock.json', '/etc/passwd',
    'da-dulieu/mon.csv', 'MON.CSV', 'mon.csv ']) {
    const loi = validateStudioLesson(bai({ dataFiles: [xau] }));
    assert.equal(loi.length, 1, `"${xau}" đi lọt qua cửa vào DB`);
  }
});

test('schema TỪ CHỐI khai trùng tên', () => {
  const loi = validateStudioLesson(bai({ dataFiles: ['mon.csv', 'mon.csv'] }));
  assert.equal(loi.length, 1);
  assert.match(loi[0], /khai trùng/);
});

test('schema TỪ CHỐI dataFiles không phải mảng', () => {
  assert.equal(validateStudioLesson(bai({ dataFiles: 'mon.csv' })).length, 1);
});

test('worker lấy file ở CÙNG ORIGIN, không CDN', () => {
  assert.ok(WORKER.includes("const DU_LIEU_DIR = '/static/da-dulieu/';"),
    'worker không còn trỏ vào /static/da-dulieu/');
  const fetchDuLieu = /fetch\(DU_LIEU_DIR \+ ten/.test(WORKER);
  assert.ok(fetchDuLieu, 'worker không fetch theo DU_LIEU_DIR + tên file');
  assert.ok(!/fetch\(\s*['"`]https?:/.test(WORKER), 'worker fetch một địa chỉ tuyệt đối');
});

test('file dữ liệu tải XONG trước khi worker báo "ready"', () => {
  const tai = WORKER.indexOf('await taiDuLieu(dataFiles)');
  const ready = WORKER.indexOf("bao({ type: 'ready' })", tai);
  assert.ok(tai > 0, 'worker không còn gọi taiDuLieu');
  assert.ok(ready > tai, "taiDuLieu phải chạy TRƯỚC bao('ready')");
});

test('thiếu file là NỔ, không phải chạy tiếp với thư mục rỗng', () => {
  assert.match(WORKER, /if \(!r\.ok\) throw new Error\(`không tải được dữ liệu/,
    'worker nuốt lỗi tải file — mã học viên sẽ nhận FileNotFoundError thay vì câu thật');
});

test('file dữ liệu được GỘP vào tham số `files` của bộ chấm', () => {
  assert.match(WORKER, /JSON\.stringify\(\[\.\.\.fileDuLieu, \.\.\.files\]\)/,
    'worker không gộp file dữ liệu vào `files`');
});

test('React chuyển `dataFiles` từ bài xuống worker', () => {
  assert.match(RUNNER, /dataFiles: request\.dataFiles \?\? \[\]/,
    'pyodide-runner không gửi dataFiles trong postMessage');
  assert.match(USE_RUNNER, /dataFiles: four\.dataFiles \?\? \[\]/,
    'useCodeRunner không lấy dataFiles từ step_4');
});

function maCuaBai(b) {
  const bon = b.content_json.step_4 ?? {};
  const khoi = (b.content_json.step_1?.read ?? [])
    .flat().filter((k) => k.type === 'code').map((k) => k.code);
  return [...khoi, bon.starterCode ?? '', bon.solutionCode ?? ''].join('\n');
}

test('bản dựng: cơ chế CÓ NGƯỜI DÙNG, và file được khai thì có mã đọc nó', () => {
  const dung = baiDungDuLieu();
  if (dung === null) return;
  assert.ok(dung.length >= 1,
    'không bài nào khai step_4.dataFiles — cơ chế nạp file không có đường tới người học');
  for (const b of dung) {
    const ma = maCuaBai(b);
    for (const ten of b.content_json.step_4.dataFiles) {
      assert.ok(ma.includes(`'${ten}'`) || ma.includes(`"${ten}"`),
        `${b.lesson_code}: khai "${ten}" nhưng không mã nào của bài đọc nó`);
    }
  }
});

test('bản dựng: có bài vừa CÓ CA CHẤM vừa khai dataFiles', () => {
  const dung = baiDungDuLieu();
  if (dung === null) return;
  const cham = dung.filter((b) => (b.content_json.step_4?.tests ?? []).length);
  assert.ok(cham.length >= 1,
    'không bài tập được chấm nào khai dataFiles — nhánh nạp file của '
    + 'check-practice.mjs không có đường nào được gọi');
});

test('`fileDuLieu` của hai bộ chấm GIỐNG NHAU từng ký tự', () => {
  const lay = (src, ten) => {
    const i = src.indexOf(ten);
    assert.ok(i > 0, `không tìm thấy ${ten}`);
    return src.slice(i, src.indexOf('\n}\n', i) + 3);
  };
  assert.equal(lay(CHECK_PRACTICE, 'function fileDuLieu('),
    lay(CHECK_PYODIDE, 'function fileDuLieu('));
  for (const dong of ["const DU_LIEU = join(ROOT, 'frontend', 'public', 'static', 'da-dulieu');",
    'const TEN_DU_LIEU = /^[a-z0-9_-]+\\.csv$/;',
    'const daDoc = new Map();']) {
    assert.ok(CHECK_PRACTICE.includes(dong), `check-practice.mjs thiếu: ${dong}`);
    assert.ok(CHECK_PYODIDE.includes(dong), `check-pyodide.mjs thiếu: ${dong}`);
  }
});

test('MỌI lời gọi bộ chấm trong check-practice.mjs đều truyền file dữ liệu', () => {
  const phan = CHECK_PRACTICE.slice(0, CHECK_PRACTICE.indexOf('const GAY_LOI = {'));
  assert.ok(phan.length > 10000, 'không tìm thấy mốc "const GAY_LOI" — cắt sai thì ca này đếm rỗng');
  const goi = [...phan.matchAll(/grade\(([\s\S]{0,240}?)\)\);/g)].map((m) => m[1]);
  assert.equal(goi.length, 3, 'số lời gọi `grade(` đã đổi — xem lại ca này');
  for (const args of goi) {
    assert.match(args, /JSON\.stringify\(file(CuaBai)?\)/,
      'một lời gọi `grade(` không truyền file dữ liệu làm tham số thứ ba');
  }
});

test('bản dựng: mọi file được khai đều có thật trên đĩa', () => {
  const dung = baiDungDuLieu();
  if (dung === null) return;
  for (const b of dung)
    for (const ten of b.content_json.step_4.dataFiles) {
      assert.ok([...DU_LIEU_HOP_LE].includes(ten),
        `${b.lesson_code} khai "${ten}" — không có trong danh sách trắng của schema`);
      assert.ok(existsSync(join(DU_LIEU_DIR, ten)),
        `${b.lesson_code} khai "${ten}" nhưng file không có — worker sẽ nhận 404`);
    }
});
