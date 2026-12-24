import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NHAN_KET_QUA_CU, ketQuaLaCu } from '../../src/lib/run-freshness.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const doc = (...p) => readFileSync(join(FE, ...p), 'utf8').replace(/\r/g, '');

const RUNNER = doc('src', 'components', 'python-studio', 'useCodeRunner.ts');
const STUDIO = doc('src', 'components', 'python-studio', 'StudioLesson.tsx');
const SANDBOX = doc('src', 'components', 'python-studio', 'screens', 'SandboxScreen.tsx');
const EDITOR = doc('src', 'components', 'lesson-chrome', 'exercises', 'SandboxEditor.tsx');
const CSS = doc('src', 'components', 'lesson-chrome', 'exercises', 'exercises.module.css');

test('chưa chạy lần nào thì không có xuất xứ nào để nói', () => {
  assert.equal(ketQuaLaCu({ daChay: null, dangGo: 'print(1)', coKetQua: false }), false);
  assert.equal(ketQuaLaCu({ daChay: null, dangGo: 'print(1)', coKetQua: true }), false);
});

test('chạy rồi, không sửa gì → kết quả vẫn là của bản đang gõ', () => {
  assert.equal(ketQuaLaCu({ daChay: 'print(1)', dangGo: 'print(1)', coKetQua: true }), false);
});

test('sửa một ký tự mà chưa chạy lại → kết quả là CŨ', () => {
  assert.equal(ketQuaLaCu({ daChay: 'print(1)', dangGo: 'print(2)', coKetQua: true }), true);
});

test('gõ rồi XOÁ VỀ ĐÚNG NHƯ CŨ → kết quả vẫn đúng', () => {
  const goc = 'total = 10\nprint(total)';
  const daGo = 'total = 10\nprint(total) ';
  assert.equal(ketQuaLaCu({ daChay: goc, dangGo: daGo, coKetQua: true }), true);
  assert.equal(ketQuaLaCu({ daChay: goc, dangGo: goc, coKetQua: true }), false);
});

test('bấm Chạy rồi bấm Dừng: console rỗng thì KHÔNG đeo băng', () => {
  assert.equal(ketQuaLaCu({ daChay: 'while True: pass', dangGo: 'print(1)', coKetQua: false }), false);
});

test('khác nhau CHỈ ở khoảng trắng vẫn tính là cũ — chiều lệch có chủ đích', () => {
  assert.equal(ketQuaLaCu({ daChay: 'x=1', dangGo: 'x=1\n', coKetQua: true }), true);
  assert.equal(ketQuaLaCu({ daChay: 'if x:\n  y=1', dangGo: 'if x:\n    y=1', coKetQua: true }), true);
});

test('ô soạn mã RỖNG khác hẳn "chưa chạy lần nào"', () => {
  assert.equal(ketQuaLaCu({ daChay: '', dangGo: '', coKetQua: true }), false);
  assert.equal(ketQuaLaCu({ daChay: '', dangGo: 'print(1)', coKetQua: true }), true);
});

test('xuất xứ được CHỤP lúc gửi, không đọc lại draft.code trong callback', () => {
  assert.match(RUNNER, /const maDaGui = draft\.code;/);
  assert.match(RUNNER, /execute\(maDaGui, \(data\) => \{/);
  assert.match(RUNNER, /setResult\(data\);\s*\n\s*setRanCode\(maDaGui\);/);
  assert.doesNotMatch(RUNNER, /setRanCode\(draft\.code\)/);
});

test('useLessonRun phơi `ranCode` ra ngoài', () => {
  assert.match(RUNNER, /^\s{4}ranCode,$/m);
});

test('StudioLesson dùng hàm thuần, không tự so trong component', () => {
  assert.match(STUDIO, /import \{ ketQuaLaCu \} from '@\/lib\/run-freshness';/);
  assert.match(STUDIO, /ketQuaLaCu\(\{\s*\n\s*daChay: lessonRun\.ranCode,/);
  assert.match(STUDIO, /dangGo: d\.code,/);
  assert.match(STUDIO, /coKetQua: result !== null,/);
  assert.match(STUDIO, /resultStale=\{resultStale\}/);
});

test('SandboxScreen nối cờ đó vào ô kết quả', () => {
  assert.match(SANDBOX, /\|\s*'resultStale'/);
  assert.match(SANDBOX, /stale=\{resultStale\}/);
});

test('SandboxEditor dựng ĐÚNG hằng chung, không ghi lại câu chữ', () => {
  assert.match(EDITOR, /import \{ NHAN_KET_QUA_CU \} from '@\/lib\/run-freshness';/);
  assert.match(EDITOR, /\{NHAN_KET_QUA_CU\}/);
  assert.doesNotMatch(EDITOR, /'Kết quả này của bản code trước/);
  assert.match(EDITOR, /className=\{styles\.staleNotice\} role="status"/);
});

test('cả BA phần của ô kết quả cùng mờ, và băng chữ đứng TRƯỚC chúng', () => {
  const boc = EDITOR.indexOf('className={stale ? styles.staleResult : undefined}');
  const bang = EDITOR.indexOf('styles.staleNotice');
  assert.ok(boc > 0, 'không có lớp bọc staleResult quanh vùng kết quả');
  assert.ok(bang > 0 && bang < boc, 'băng chữ phải đứng trước vùng bị làm mờ');
  for (const phan of ['<Console', 'HÌNH VỪA VẼ', 'Kiểm thử']) {
    assert.ok(EDITOR.indexOf(phan) > boc, `${phan} phải nằm TRONG lớp bọc staleResult`);
  }
});

test('CSS làm mờ có thật, và không mờ tới mức không đọc nổi', () => {
  const rule = CSS.match(/\.staleResult \{([^}]*)\}/);
  assert.ok(rule, 'thiếu quy tắc .staleResult');
  const opacity = Number(rule[1].match(/opacity:\s*([\d.]+)/)?.[1]);
  assert.ok(opacity >= 0.5 && opacity < 1, `opacity ${opacity} ngoài khoảng dùng được`);
  assert.match(CSS, /\.staleNotice \{/);
  assert.match(CSS, /\.staleNotice \{[^}]*--st-warn-/s);
});

test('câu nói ra xuất xứ nói đúng việc phải làm', () => {
  assert.match(NHAN_KET_QUA_CU, /bản code trước/);
  assert.match(NHAN_KET_QUA_CU, /bấm Chạy/);
});
