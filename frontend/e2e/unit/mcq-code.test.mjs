import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { tachDeVaCode } from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const DUNG = join(FE, '..', 'scripts', 'pe-da', 'out', 'lessons.json');

test('tachDeVaCode: đề một dòng → không có code, trả nguyên đề', () => {
  const r = tachDeVaCode('Giá trị nào đúng?');
  assert.equal(r.de, 'Giá trị nào đúng?');
  assert.equal(r.code, undefined);
});

test('tachDeVaCode: tách ở dòng trống, code bị cắt khoảng trắng hai đầu', () => {
  const r = tachDeVaCode('Đoạn code dưới in gì?\n\nx = 1\nprint(x)\n');
  assert.equal(r.de, 'Đoạn code dưới in gì?');
  assert.equal(r.code, 'x = 1\nprint(x)');
});

test('tachDeVaCode: chỉ tách ở dòng trống ĐẦU — code nhiều khối vẫn nguyên', () => {
  const r = tachDeVaCode('In gì?\n\na = 1\n\nb = 2\nprint(a + b)');
  assert.equal(r.de, 'In gì?');
  assert.equal(r.code, 'a = 1\n\nb = 2\nprint(a + b)');
});

test('tachDeVaCode: dòng trống mà sau đó RỖNG → không bịa ra khối code', () => {
  const r = tachDeVaCode('Giá trị nào đúng?\n\n   \n');
  assert.equal(r.code, undefined);
  assert.equal(r.de, 'Giá trị nào đúng?');
});

test('tachDeVaCode: đề nhiều dòng nhưng KHÔNG có dòng trống → vẫn là đề', () => {
  const r = tachDeVaCode('Dòng một\nDòng hai');
  assert.equal(r.de, 'Dòng một\nDòng hai');
  assert.equal(r.code, undefined);
});

const coDung = existsSync(DUNG);
const bai = coDung ? JSON.parse(readFileSync(DUNG, 'utf8')).lessons : [];
const boQua = { skip: coDung ? false : 'chưa dựng — chạy `py scripts/pe-da/build.py`' };

const cauCua = (b) => (b.content_json?.step_2?.mcq ?? []);

test('bản dựng: 161/537 câu mang đoạn code (219 trừ 42 bỏ tự động, trừ 16 khai tay), và mọi đoạn tách lại được', boQua, () => {
  let tong = 0;
  let coCode = 0;
  for (const b of bai) {
    for (const q of cauCua(b)) {
      tong += 1;
      const { de, code } = tachDeVaCode(q.question);
      if (!code) continue;
      coCode += 1;
      assert.ok(de.trim(), `${b.lesson_code}: tách ra đề RỖNG`);
      assert.ok(!code.startsWith('\n'), `${b.lesson_code}: code còn dòng trống đầu`);
    }
  }
  assert.equal(tong, 537);
  assert.equal(coCode, 161);
});

test('bản dựng: mọi câu khai trong mcq-bo-code.json đã MẤT đoạn code, và đề vẫn nguyên vẹn', boQua, () => {
  const khai = JSON.parse(readFileSync(new URL('../../../scripts/pe-da/mcq-bo-code.json', import.meta.url), 'utf8')).cau;
  const nguon = JSON.parse(readFileSync(new URL('../../../scripts/pe-da/source/practice.json', import.meta.url), 'utf8'));
  const dePhatRa = new Map();
  for (const b of bai) for (const q of cauCua(b)) dePhatRa.set(b.lesson_code + '|' + q.question.trim(), q);
  const ids = Object.keys(khai);
  assert.ok(ids.length >= 10, 'danh sách khai tay phải còn ít nhất 10 mục — rỗng thì ca này không chứng minh gì');
  for (const id of ids) {
    const l = nguon.lessons.find((x) => id.startsWith(x.id + '-'));
    assert.ok(l, `${id}: không tìm được bài trong gói nguồn`);
    const q0 = l.mcq[0];
    const goc = [q0, ...(q0.variants ?? [])].find((q) => q.id === id);
    assert.ok(goc && goc.code, `${id}: nguồn không có câu hoặc không có code`);
    const q = dePhatRa.get(l.id + '|' + goc.prompt.trim());
    assert.ok(q, `${id}: bản dựng không có câu nào có ĐÚNG đề của nguồn (code vẫn còn gắn, hoặc câu không được phát)`);
    assert.equal(tachDeVaCode(q.question).code, undefined, `${id}: bản dựng vẫn mang code`);
  }
});

test('bản dựng: câu còn mang code không phải loại "code trang trí" (không định danh nào chung với đề)', boQua, () => {
  const dinhDanh = (s) => new Set((s.match(/[A-Za-z_][A-Za-z_0-9]{2,}/g) ?? []).map((x) => x.toLowerCase()));
  const chiVaoCode = /code|đoạn|lệnh|biến|ở trên|bên trên|dưới đây|in ra|print|đầu ra|output|dòng (?:cuối|đầu|thứ|số|\d)/;
  const sai = [];
  for (const b of bai) {
    const qs = cauCua(b);
    const des = qs.map((q) => tachDeVaCode(q.question).de.trim());
    qs.forEach((q, i) => {
      const { de, code } = tachDeVaCode(q.question);
      if (!code) return;
      const a = dinhDanh(de);
      const chung = [...a].some((x) => dinhDanh(code).has(x));
      const trangTri = a.size >= 2 && !chung && !chiVaoCode.test(de.toLowerCase());
      if (trangTri && des.filter((d) => d === de.trim()).length === 1) sai.push(`${b.lesson_code} câu ${i}`);
    });
  }
  assert.deepEqual(sai, [], `còn câu mang code trang trí: ${sai.slice(0, 6).join(', ')}`);
});

test('bản dựng: KHÔNG bài nào có hai câu trùng nguyên văn', boQua, () => {
  const trung = [];
  for (const b of bai) {
    const seen = new Set();
    for (const q of cauCua(b)) {
      if (seen.has(q.question)) trung.push(`${b.lesson_code}: ${q.question.slice(0, 50)}`);
      seen.add(q.question);
    }
  }
  assert.deepEqual(trung, []);
});

test('bản dựng: đề bài tách ra không bao giờ RỖNG', boQua, () => {
  const xau = [];
  for (const b of bai) {
    for (const q of cauCua(b)) {
      if (!tachDeVaCode(q.question).de.trim()) xau.push(b.lesson_code);
    }
  }
  assert.deepEqual(xau, []);
});

test('McqScreen thực sự dựng khối code: gọi tachDeVaCode và dùng CodeBlock', () => {
  const src = readFileSync(
    join(FE, 'src', 'components', 'python-studio', 'screens', 'McqScreen.tsx'),
    'utf8',
  );
  assert.ok(src.includes('tachDeVaCode('), 'không tách thì cả chuỗi gộp vào tiêu đề');
  assert.ok(src.includes('CodeBlock'), 'code phải dựng bằng CodeBlock, không phải văn xuôi');
  assert.ok(!/title=\{q\.question\}/.test(src), 'vẫn truyền nguyên question làm tiêu đề');
});

test('McqScreen: khối code của đề KHÔNG nằm trong .readCode — nếu không nó dính liền phương án A', () => {
  const src = readFileSync(
    join(FE, 'src', 'components', 'python-studio', 'screens', 'McqScreen.tsx'),
    'utf8',
  );
  const khongChuThich = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/className=\{c\.readCode\}/.test(khongChuThich), 'McqScreen lại bọc khối code bằng c.readCode');
  const css = readFileSync(join(FE, 'src', 'components', 'python-studio', 'studio-chrome.module.css'), 'utf8');
  assert.match(css, /\.readCode > div \{\s*margin-bottom: 0;/, 'luật .readCode đổi rồi: xem lại vì sao McqScreen từng né nó');
  const ex = readFileSync(join(FE, 'src', 'components', 'lesson-chrome', 'exercises', 'exercises.module.css'), 'utf8');
  assert.match(ex, /\.codeCard \{[^}]*margin-bottom: 16px;/, '.codeCard thôi mang 16px: khối code và phương án A lại dính nhau');
});
