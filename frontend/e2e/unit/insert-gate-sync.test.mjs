import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FE = join(GOC, 'frontend', 'src', 'lib', 'studio-lesson.ts');
const BE = join(GOC, 'src', 'course-admin', 'lesson-insert.ts');

function boChuThich(src) {
  return src
    .replace(/\r/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

function than(src, ten) {
  const i = src.indexOf(ten);
  assert.notEqual(i, -1, `không tìm thấy ${ten} — ai đó đã đổi tên hàm?`);
  const j = src.indexOf('\n}', i);
  return src.slice(i, j);
}

function nguonManFrontend() {
  const s = than(boChuThich(readFileSync(FE, 'utf8')), 'export function buildPlainScreens');
  const buoc = { one: 'step_1', two: 'step_2', three: 'step_3', four: 'step_4' };
  const ra = new Set();
  for (const m of s.matchAll(/\b(one|two|three|four)\?\.(\w+)/g)) {
    ra.add(`${buoc[m[1]]}.${m[2]}`);
  }
  if (/\blesson\.play\?\./.test(s)) ra.add('play');
  return ra;
}

function nguonManBackend() {
  const s = than(boChuThich(readFileSync(BE, 'utf8')), 'export function sinhDuocManNao');
  const buoc = { one: 'step_1', two: 'step_2', three: 'step_3', four: 'step_4' };
  const ra = new Set();
  for (const m of s.matchAll(/truong\((one|two|three|four), '(\w+)'\)/g)) {
    ra.add(`${buoc[m[1]]}.${m[2]}`);
  }
  if (/truong\(content, 'play'\)/.test(s)) ra.add('play');
  return ra;
}

test('cổng INSERT biết ĐÚNG mọi nguồn màn mà buildScreens dựng', () => {
  const fe = nguonManFrontend();
  const be = nguonManBackend();

  const thieu = [...fe].filter((k) => !be.has(k)).sort();
  assert.deepEqual(
    thieu,
    [],
    'buildScreens dựng màn từ những khoá này mà sinhDuocManNao() KHÔNG biết:\n'
      + `  ${thieu.join(', ')}\n`
      + '  → thêm nhánh tương ứng vào src/course-admin/lesson-insert.ts,\n'
      + '    kèm một ca trong lesson-insert.spec.ts (it.each "một mình đã đủ dựng màn").',
  );

  const thua = [...be].filter((k) => !fe.has(k)).sort();
  assert.deepEqual(
    thua,
    [],
    'sinhDuocManNao() còn nhận những khoá mà buildScreens không còn dựng:\n'
      + `  ${thua.join(', ')}\n`
      + '  → gỡ nhánh đó khỏi lesson-insert.ts và ca tương ứng.',
  );
});

test('phép quét thật sự tìm thấy khoá — không phải so hai tập RỖNG', () => {
  const fe = nguonManFrontend();
  assert.ok(fe.size >= 15, `chỉ quét ra ${fe.size} khoá ở frontend — regex đã trượt?`);
  assert.ok(fe.has('step_1.memory'), 'thiếu step_1.memory — chính khoá gây ra lỗi cũ');
  assert.ok(fe.has('play'), 'thiếu play');
});
