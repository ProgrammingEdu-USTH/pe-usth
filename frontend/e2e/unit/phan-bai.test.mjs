import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nhomMan, phanCuaMan, PHAN_NHAN } from '../../src/lib/studio-lesson.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const doc = (p) => readFileSync(join(ROOT, p), 'utf8');

const SRC_LIB = doc('frontend/src/lib/studio-lesson.ts');
const SRC_CHROME = doc('frontend/src/components/python-studio/screens/chrome.tsx');
const SRC_LC = doc('frontend/src/components/lesson-chrome/LessonChrome.tsx');
const SRC_CSS = doc('frontend/src/components/lesson-chrome/LessonChrome.module.css');
const SRC_SANDBOX = doc('frontend/src/components/python-studio/screens/SandboxScreen.tsx');

const BUILD = JSON.parse(doc('scripts/pe-da/out/lessons.json'));

function loaiMan(c) {
  const ra = [];
  ra.push(...(c.step_1?.read ?? []).map(() => 'read'));
  ra.push(...(c.step_2?.mcq ?? []).map(() => 'mcq'));
  ra.push(...(c.step_2?.practice ?? []).map(() => 'practice'));
  const s4 = c.step_4 ?? {};
  if (s4.tests || s4.starterCode || s4.procedure) ra.push('sandbox');
  ra.push('recap');
  return ra;
}

test('phanCuaMan phủ HẾT ScreenKind — 12/18 loại không có bài nào đi qua', () => {
  const khoi = SRC_LIB.split('export type ScreenKind =')[1].split(';')[0];
  const loai = [...khoi.matchAll(/\|\s*'([a-zA-Z]+)'/g)].map((m) => m[1]);
  assert.ok(loai.length >= 18, `chỉ tìm được ${loai.length} ScreenKind — regex trượt?`);
  assert.ok(loai.includes('read') && loai.includes('sandbox') && loai.includes('recap'));

  const phan = new Set();
  for (const k of loai) {
    const p = phanCuaMan(k);
    assert.ok(
      p === null || p in PHAN_NHAN,
      `ScreenKind '${k}' trả phần lạ: ${String(p)}`,
    );
    phan.add(p);
  }
  for (const p of ['lyThuyet', 'thucHanh', 'baiTap']) assert.ok(phan.has(p), `không loại màn nào thuộc ${p}`);
});

test('mcq thuộc THỰC HÀNH, không thuộc lý thuyết — nó ĐƯỢC CHẤM', () => {
  assert.equal(phanCuaMan('mcq'), 'thucHanh');
  assert.equal(phanCuaMan('practice'), 'thucHanh');
  assert.equal(phanCuaMan('read'), 'lyThuyet');
  assert.equal(phanCuaMan('sandbox'), 'baiTap');
});

test('recap KHÔNG thuộc phần nào — dán nó vào "bài tập" là nói sai', () => {
  assert.equal(phanCuaMan('recap'), null);
});

test('bản dựng THẬT: ba phần LIỀN KHỐI ở mọi bài', () => {
  const bai = BUILD.lessons;
  assert.ok(bai.length >= 179, `bản dựng chỉ có ${bai.length} bài`);
  const xau = [];
  for (const row of bai) {
    const kinds = loaiMan(row.content_json);
    const nhom = nhomMan(kinds.map((kind) => ({ kind })));
    const day = nhom.map((g) => g.phan);
    if (day.join('|') !== 'lyThuyet|thucHanh|baiTap|') xau.push([row.lesson_code, day.join('|')]);
  }
  assert.deepEqual(xau, []);
});

test('nhomMan gom theo khối LIỀN NHAU, không theo phần', () => {
  const xenke = ['read', 'mcq', 'read'].map((kind) => ({ kind }));
  const nhom = nhomMan(xenke);
  assert.equal(nhom.length, 3);
  assert.deepEqual(nhom.map((g) => g.phan), ['lyThuyet', 'thucHanh', 'lyThuyet']);
  assert.deepEqual(nhom.map((g) => g.tu), [1, 2, 3]);
  const gon = nhomMan(['read', 'read', 'mcq'].map((kind) => ({ kind })));
  assert.deepEqual(gon.map((g) => [g.tu, g.so]), [[1, 2], [3, 1]]);
});

test('nhãn thẻ dùng TÊN PHẦN, không còn S{origin}', () => {
  assert.ok(SRC_CHROME.includes('phanCuaMan('), 'eyebrowOf không gọi phanCuaMan');
  assert.ok(
    !SRC_CHROME.includes('`S${scr.origin} · '),
    'eyebrowOf vẫn dán tiền tố S1..S4 — với người học đó là tên một khoá JSON',
  );
});

test('phần BA đọc sandboxMode — 49/179 bài không có ca chấm nào', () => {
  assert.ok(SRC_CHROME.includes("che === 'procedure'"), 'nhãn không phân biệt procedure');
  assert.ok(SRC_CHROME.includes("che === 'free'"), 'nhãn không phân biệt free');
  assert.ok(
    SRC_SANDBOX.includes('eyebrowOf(scr, mode)'),
    'SandboxScreen không truyền chế độ xuống eyebrowOf — nhãn sẽ luôn là "Bài tập"',
  );
  let che = { graded: 0, procedure: 0, free: 0 };
  for (const row of BUILD.lessons) {
    const s4 = row.content_json.step_4 ?? {};
    che[s4.tests ? 'graded' : s4.procedure ? 'procedure' : 'free'] += 1;
  }
  assert.ok(che.procedure > 0 && che.free > 0, `không còn bài procedure/free: ${JSON.stringify(che)}`);
  assert.ok(che.graded >= 130, `chỉ còn ${che.graded} bài có ca chấm`);
});

test('thanh tiến độ chừa khe hở ở ranh giới phần', () => {
  assert.ok(SRC_LC.includes('mocPhan'), 'LessonChrome không nhận mốc phần');
  assert.ok(
    SRC_LC.includes('idx > 1 && mocPhan?.includes(idx)'),
    'mốc đầu tiên (màn 1) phải được bỏ qua — khe hở ở đầu thanh là một khoảng trống vô nghĩa',
  );
  assert.ok(SRC_CSS.includes('.segmentDauPhan'), 'thiếu quy tắc CSS cho khe hở');
  assert.ok(
    /\.segmentDauPhan\s*\{[^}]*margin-left/.test(SRC_CSS),
    '.segmentDauPhan không chừa khoảng — khe hở không hiện ra',
  );
});
