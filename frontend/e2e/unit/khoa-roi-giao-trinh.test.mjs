import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const LESSON = join(GOC, 'src/app/(standalone)/lesson');
const CURRICULA = JSON.parse(
  readFileSync(join(GOC, 'src/lib/curricula.json'), 'utf8'),
).CURRICULA;

function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
}

function routeTinh() {
  return readdirSync(LESSON)
    .filter((t) => statSync(join(LESSON, t)).isDirectory() && !/^\[.*\]$/.test(t))
    .map((id) => ({ id, nguon: boChuThich(readFileSync(join(LESSON, id, 'page.tsx'), 'utf8')) }));
}

const DUNG_NOI_DUNG = ['StudioLesson'];

test('route /lesson tĩnh: phép quét tìm được đủ route và giáo trình', () => {
  const rs = routeTinh();
  assert.ok(rs.length >= 3, `phép quét route trượt, chỉ thấy ${rs.length}`);
  assert.ok(rs.some((r) => r.id === 'python_advanced'), 'không thấy python_advanced');
  assert.ok(Object.keys(CURRICULA).length >= 4,
    `curricula.json chỉ có ${Object.keys(CURRICULA).length} khoá — phép đọc trượt?`);
});

test('route /lesson tĩnh: dựng nội dung bài ⇒ khoá phải còn giáo trình', () => {
  for (const { id, nguon } of routeTinh()) {
    const dung = DUNG_NOI_DUNG.filter((r) => new RegExp(`<${r}\\b`).test(nguon));
    if (dung.length === 0) continue;
    assert.ok(
      Object.prototype.hasOwnProperty.call(CURRICULA, id),
      `/lesson/${id} dựng ${dung.join('+')} nhưng curricula.json KHÔNG có khoá `
      + `"${id}" — trang sẽ mời ghi danh vào một khoá không có giáo trình, và `
      + '`/courses/' + id + '` cũng 404 nên không có đường quay về. Cho nhánh đó '
      + '`notFound()`, hoặc đưa khoá trở lại giáo trình.',
    );
  }
});

test('/lesson/python: 404 ở MỌI tham số, không mount PythonStudio nữa', () => {
  const p = join(LESSON, 'python/page.tsx');
  const nguon = boChuThich(readFileSync(p, 'utf8'));
  assert.ok(!/<StudioLesson\b/.test(nguon),
    'không được dựng nội dung bài cho khoá python: khoá đó không còn giáo trình');

  assert.ok(!/<PythonStudio\b/.test(nguon),
    'trang này không được mount PythonStudio nữa — đường đó đã đo là không dùng '
    + 'được; nếu hồi sinh thì phải sửa cả ba việc đã khai trong GIU_DU_CHET và gỡ '
    + 'mục khai đó đi');

  const canh = nguon
    .split(/[;{}\n]/)
    .map((s) => s.trim())
    .filter((s) => s.includes('notFound()'));
  assert.equal(canh.length, 1, 'phải có đúng một lời gọi notFound()');
  assert.equal(canh[0], 'notFound()',
    `notFound() phải đứng TRẦN, đo được "${canh[0]}" — mọi tham số đều 404`);
});

test('PythonStudio được KHAI là chết-mà-giữ, kèm ba việc phải sửa nếu hồi sinh', () => {
  const nguon = readFileSync(join(GOC, '../scripts/check-tai-nguyen-chet.mjs'), 'utf8');
  const i = nguon.indexOf("'component/PythonStudio.tsx'");
  assert.ok(i > 0, 'chưa khai component/PythonStudio.tsx vào GIU_DU_CHET');
  const khai = nguon.slice(i, nguon.indexOf('\n  }', i) + 4);
  for (const viec of ['hasStoredSession', '!enrolled', '404']) {
    assert.ok(khai.includes(viec), `lời khai thiếu việc phải sửa: ${viec}`);
  }
});

test('/lesson/python: metadata không còn hứa một khoá không tồn tại', () => {
  const nguon = boChuThich(readFileSync(join(LESSON, 'python/page.tsx'), 'utf8'));
  const than = nguon.slice(nguon.indexOf('export const metadata'));
  const mota = than.slice(0, than.indexOf('};'));
  assert.ok(!/40 bài/.test(mota), 'metadata còn hứa "40 bài" — khoá đó không còn');
  assert.ok(!/Giáo trình Python/.test(mota),
    'metadata còn nói về giáo trình Python v3 đã rời khoá');
});
