import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');

const CATALOG = read('frontend', 'src', 'lib', 'catalog.ts');
const SEED = read('scripts', 'seed-python-da.ts');
const SEEDS = [['seed-python-da.ts', SEED]];
const EXPECTED_TITLE = 'Python cho Data Analyst';

function codeOnly(src) {
  const comment = /^\s*(\/\/|\/\*|\*)/;
  return src.split('\n').filter((l) => !comment.test(l)).join('\n');
}

function advancedEntry() {
  const start = CATALOG.indexOf("id: 'python_advanced'");
  assert.notEqual(start, -1, 'catalog.ts phải còn khoá python_advanced');
  const end = CATALOG.indexOf('},', start);
  return CATALOG.slice(start, end);
}

test('catalog.ts: khoá python_advanced tên "Python cho Data Analyst", không còn chữ mini-game', () => {
  const entry = advancedEntry();
  for (const field of ['label', 'title']) {
    assert.match(
      entry,
      new RegExp(`${field}: '${EXPECTED_TITLE}'`),
      `catalog.ts: ${field} phải là "${EXPECTED_TITLE}"`,
    );
  }
  assert.doesNotMatch(
    codeOnly(CATALOG),
    /mini-?game/i,
    'catalog.ts không được còn chữ "mini-game" trong chuỗi hiển thị',
  );
});

test('catalog.ts: python_advanced không khai `tag` (không có nhãn thừa)', () => {
  assert.doesNotMatch(advancedEntry(), /^\s*tag:/m, 'khoá này phải KHÔNG có trường tag');
});

test('seed dùng cùng một tên khoá với catalog.ts', () => {
  for (const [name, src] of SEEDS) {
    assert.match(
      src,
      new RegExp(`const TITLE = '${EXPECTED_TITLE}';`),
      `${name}: TITLE phải khớp catalog.ts`,
    );
    const literals = codeOnly(src).match(/'[^'\n]*'/g) ?? [];
    assert.deepEqual(
      literals.filter((s) => /mini-?game/i.test(s)),
      [],
      `${name}: chuỗi ghi vào DB không được còn chữ "mini-game"`,
    );
  }
});

test('src/app: không chuỗi hiển thị nào còn "Python Advanced" hoặc "172 bài"; trang bài học lấy tên khoá từ catalog', () => {
  const cacTep = [];
  const duyet = (thuMuc) => {
    for (const m of readdirSync(join(ROOT, 'frontend', 'src', 'app', ...thuMuc), { withFileTypes: true })) {
      if (m.isDirectory()) duyet([...thuMuc, m.name]);
      else if (/\.tsx?$/.test(m.name)) cacTep.push([...thuMuc, m.name]);
    }
  };
  duyet([]);
  assert.ok(cacTep.length >= 8, `chỉ duyệt được ${cacTep.length} tệp trong src/app — phép duyệt trượt?`);
  const loi = [];
  for (const p of cacTep) {
    const ma = codeOnly(read('frontend', 'src', 'app', ...p));
    if (/Python Advanced|172 bài|Python nâng cao/.test(ma)) loi.push(p.join('/'));
  }
  assert.deepEqual(loi, [], `chuỗi hiển thị còn tên/số cũ: ${loi.join(', ')}`);
  const bai = read('frontend', 'src', 'app', '(standalone)', 'lesson', 'python_advanced', 'page.tsx');
  assert.match(codeOnly(bai), /courseName=\{findCourse\('python_advanced'\)\?\.title/, 'courseName phải lấy từ findCourse()');
});
