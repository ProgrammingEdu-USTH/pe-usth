import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MAX_IDE_CODE_CHARS } from '../../src/lib/ide-handoff.ts';
import { maDeThu } from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const DUNG = join(FE, '..', 'scripts', 'pe-da', 'out', 'lessons.json');

const MOC = '# ── Đoạn ';

const code = (c, thu) => (thu ? { type: 'code', code: c, tryIt: true } : { type: 'code', code: c });
const van = (t) => ({ type: 'paragraph', text: t });

test('maDeThu: không có khối nào chạy được → null, không phải chuỗi rỗng', () => {
  const read = [[van('a'), code('import seaborn')]];
  assert.equal(maDeThu(read, 0, 1), null);
});

test('maDeThu: read rỗng hoặc undefined → null', () => {
  assert.equal(maDeThu(undefined, 0, 0), null);
  assert.equal(maDeThu([], 0, 0), null);
  assert.equal(maDeThu([[]], 0, 0), null);
});

test('maDeThu: một đoạn duy nhất thì KHÔNG chèn mốc "Đoạn 1"', () => {
  const read = [[code('print(1)', true)]];
  const ra = maDeThu(read, 0, 0);
  assert.equal(ra, 'print(1)\n');
  assert.ok(!ra.includes(MOC), 'một đoạn mà có mốc thì người học tưởng bài có nhiều phần');
});

test('maDeThu: nhiều đoạn thì chèn mốc, đánh số từ 1', () => {
  const read = [[code('a = 1', true), code('print(a)', true)]];
  assert.equal(maDeThu(read, 0, 1), '# ── Đoạn 1 ──\na = 1\n\n# ── Đoạn 2 ──\nprint(a)\n');
});

test('maDeThu: TIỀN TỐ — bấm ở đoạn 2 thì mã gồm cả đoạn 1 (bẫy NameError)', () => {
  const read = [[code('import pandas as pd\ndf = pd.DataFrame()', true), code('print(df)', true)]];
  const ra = maDeThu(read, 0, 1);
  assert.ok(ra.includes('import pandas'), 'thiếu import của đoạn trước → ModuleNotFoundError');
  assert.ok(ra.includes('df = pd.DataFrame()'), 'thiếu phép gán của đoạn trước → NameError');
  assert.ok(ra.includes('print(df)'));
});

test('maDeThu: tiền tố vắt QUA ranh giới màn — đoạn của màn trước vẫn được gộp', () => {
  const read = [
    [van('dẫn chuyện'), code('x = 10', true)],
    [van('giải thích'), code('print(x)', true)],
  ];
  const ra = maDeThu(read, 1, 1);
  assert.ok(ra.includes('x = 10'), 'build đã chia bài thành màn; tiền tố phải đi qua được');
  assert.ok(ra.includes('print(x)'));
});

test('maDeThu: KHÔNG lấy đoạn đứng SAU khối được bấm trong cùng màn', () => {
  const read = [[code('a = 1', true), code('b = 2', true)]];
  const ra = maDeThu(read, 0, 0);
  assert.equal(ra, 'a = 1\n');
  assert.ok(!ra.includes('b = 2'), 'bấm ở đoạn 1 mà nhận cả đoạn 2 là lộ phần chưa đọc');
});

test('maDeThu: KHÔNG lấy đoạn của màn SAU', () => {
  const read = [[code('a = 1', true)], [code('b = 2', true)]];
  assert.ok(!(maDeThu(read, 0, 0) ?? '').includes('b = 2'));
});

test('maDeThu: bỏ qua khối code KHÔNG có cờ — đoạn không chạy được thì không bàn giao', () => {
  const read = [[code('import plotly.express as px'), code('print(1)', true)]];
  const ra = maDeThu(read, 0, 1);
  assert.equal(ra, 'print(1)\n');
  assert.ok(!ra.includes('plotly'), 'bàn giao đoạn thiếu wheel = mở IDE rồi ném ModuleNotFoundError');
});

test('maDeThu: bỏ qua khối terminal dù nó cũng có trường `code`', () => {
  const read = [[{ type: 'terminal', code: 'py -m venv .venv' }, code('print(1)', true)]];
  const ra = maDeThu(read, 0, 1);
  assert.ok(!ra.includes('venv'), 'lệnh shell vào sandbox Python là SyntaxError');
});

test('maDeThu: cắt khoảng trắng cuối mỗi đoạn, luôn kết bằng đúng một \\n', () => {
  const read = [[code('print(1)\n\n\n', true)]];
  assert.equal(maDeThu(read, 0, 0), 'print(1)\n');
});

test('maDeThu: chỉ số khối vượt mảng thì không nổ', () => {
  const read = [[code('print(1)', true)]];
  assert.equal(maDeThu(read, 0, 99), 'print(1)\n');
  assert.equal(maDeThu(read, 99, 0), 'print(1)\n');
});

const coDung = existsSync(DUNG);
const bai = coDung ? JSON.parse(readFileSync(DUNG, 'utf8')).lessons : [];
const boQua = { skip: coDung ? false : 'chưa dựng — chạy `py scripts/pe-da/build.py`' };

const khoiCua = (b) => b.content_json?.step_1?.read ?? [];

test('bản dựng: `tryIt` chỉ nằm trên khối `code`', boQua, () => {
  const sai = [];
  for (const b of bai) {
    khoiCua(b).forEach((lat, i) => lat.forEach((k) => {
      if ('tryIt' in k && k.type !== 'code') sai.push(`${b.lesson_code} màn ${i}: ${k.type}`);
    }));
  }
  assert.deepEqual(sai, []);
});

test('bản dựng: KHÔNG bài nào phát `tryIt: false`', boQua, () => {
  const sai = [];
  for (const b of bai) {
    for (const lat of khoiCua(b)) {
      for (const k of lat) if ('tryIt' in k && k.tryIt !== true) sai.push(b.lesson_code);
    }
  }
  assert.deepEqual(sai, []);
});

test('bản dựng: 411 nút trên 147 bài — khớp số đoạn check-pyodide.mjs chạy thật', boQua, () => {
  let nut = 0;
  const coNut = new Set();
  for (const b of bai) {
    for (const lat of khoiCua(b)) {
      for (const k of lat) if (k.tryIt) { nut += 1; coNut.add(b.lesson_code); }
    }
  }
  assert.equal(nut, 411);
  assert.equal(coNut.size, 147);
});

test('bản dựng: bài phải chạy trên máy thì KHÔNG có nút nào', boQua, () => {
  const sai = bai
    .filter((b) => b._mode === 'local')
    .filter((b) => khoiCua(b).some((lat) => lat.some((k) => k.tryIt)))
    .map((b) => b.lesson_code);
  assert.deepEqual(sai, []);
});

test('bản dựng: tiền tố ĐẦY ĐỦ khớp step_4.starterCode của ô chạy thử', boQua, () => {
  const sai = [];
  let daSo = 0;
  for (const b of bai) {
    const bon = b.content_json?.step_4 ?? {};
    if (bon.tests || bon.dataFiles?.length || !bon.starterCode) continue;
    const read = khoiCua(b);
    let cuoi = null;
    read.forEach((lat, i) => lat.forEach((k, j) => { if (k.tryIt) cuoi = [i, j]; }));
    if (!cuoi) continue;
    daSo += 1;
    if (maDeThu(read, cuoi[0], cuoi[1]) !== bon.starterCode) sai.push(b.lesson_code);
  }
  assert.deepEqual(sai, []);
  assert.ok(daSo > 0, 'không bài nào so được thì ca này không chứng minh gì');
});

test('bản dựng: mọi mã bàn giao nằm trong trần của /ide — nút không được biến mất im lặng', boQua, () => {
  const vuot = [];
  for (const b of bai) {
    const read = khoiCua(b);
    read.forEach((lat, i) => lat.forEach((k, j) => {
      if (!k.tryIt) return;
      const ma = maDeThu(read, i, j);
      if (ma && ma.length > MAX_IDE_CODE_CHARS) vuot.push(`${b.lesson_code} ${ma.length}`);
    }));
  }
  assert.deepEqual(vuot, []);
});

test('ReadScreen thực sự dựng nút: có import TryItButton và có gọi maDeThu', () => {
  const src = readFileSync(
    join(FE, 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx'),
    'utf8',
  );
  assert.ok(src.includes('TryItButton'), 'màn đọc không mount nút thì 172 bài không có đường tới /ide');
  assert.ok(src.includes('maDeThu('), 'không gọi maDeThu nghĩa là bàn giao một khối lẻ, không phải tiền tố');
  assert.ok(src.includes('block.tryIt'), 'không đọc cờ nghĩa là dựng nút cả cho đoạn không chạy được');
});

test('nhãn nút nói ra khi mã bàn giao gồm cả các đoạn TRƯỚC', () => {
  const src = readFileSync(
    join(FE, 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx'),
    'utf8',
  );
  assert.ok(src.includes(MOC), 'ReadScreen phải nhận ra mốc "# ── Đoạn " để đổi nhãn');
  assert.equal(maDeThu([[code('a=1', true)]], 0, 0)?.includes(MOC), false);
  assert.equal(
    maDeThu([[code('a=1', true), code('print(a)', true)]], 0, 1)?.includes(MOC),
    true,
  );
});

test('màn đọc: khối `code` có nút Sao chép với đúng `block.code`; lệnh terminal thì không', () => {
  const rs = readFileSync(new URL('../../src/components/python-studio/screens/ReadScreen.tsx', import.meta.url), 'utf8').replace(/\r/g, '');
  assert.ok(rs.includes('action={<CopyCodeButton code={block.code} />}'), 'khối code phải truyền nút Sao chép với block.code');
  assert.ok(rs.includes("import CopyCodeButton from '@/components/lesson-chrome/exercises/CopyCodeButton';"), 'ReadScreen thiếu import nút');
  const cb = readFileSync(new URL('../../src/components/lesson-chrome/exercises/CodeBlock.tsx', import.meta.url), 'utf8').replace(/\r/g, '');
  assert.ok(cb.includes('{action}'), 'CodeBlock không dựng `action` ở thanh tiêu đề');
  const tu = rs.indexOf("case 'terminal':");
  const den = rs.indexOf('case ', tu + 10);
  assert.ok(tu > 0 && den > tu, 'không bóc được nhánh terminal của ReadScreen');
  assert.ok(!rs.slice(tu, den).includes('CopyCodeButton'), 'lệnh terminal không được mang nút chép (nó là lệnh shell, chạy trên máy)');
});

test('nút Sao chép: hai đường chép đều bọc try/catch, có vùng trạng thái, dọn hẹn giờ', () => {
  const src = readFileSync(new URL('../../src/components/lesson-chrome/exercises/CopyCodeButton.tsx', import.meta.url), 'utf8')
    .replace(/\r/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.ok(src.includes('navigator.clipboard.writeText'), 'thiếu Clipboard API');
  assert.ok(src.includes("execCommand('copy')"), 'thiếu đường dự phòng execCommand');
  assert.equal((src.match(/try \{/g) ?? []).length, 2, 'cả hai đường chép phải bọc try/catch — chép hỏng không được ném');
  assert.ok(src.includes('role="status"'), 'thiếu vùng trạng thái cho trình đọc màn hình');
  assert.ok((src.match(/clearTimeout/g) ?? []).length >= 2, 'thiếu dọn hẹn giờ khi rời màn');
  assert.ok(!src.includes('apiFetch') && !src.includes('record('), 'nút chép không được gọi API hay ghi sự kiện học');
});

test('nút Sao chép: đích bấm 44×44, :hover chỉ trong guard con trỏ, có vành focus', () => {
  const css = readFileSync(new URL('../../src/components/lesson-chrome/exercises/exercises.module.css', import.meta.url), 'utf8').replace(/\r/g, '');
  const i = css.indexOf('.copyBtn {');
  assert.ok(i > 0, 'thiếu rule .copyBtn');
  const khoi = css.slice(i, css.indexOf('}', i));
  assert.ok(/min-height:\s*44px/.test(khoi) && /min-width:\s*44px/.test(khoi), '.copyBtn phải khai min-height và min-width 44px');
  assert.ok(css.includes('.copyBtn:focus-visible'), 'thiếu vành focus');
  const h = css.indexOf('.copyBtn:hover');
  assert.ok(h > 0 && css.lastIndexOf('@media (hover: hover) and (pointer: fine)', h) > css.lastIndexOf('}', h - 40) - 200, '.copyBtn:hover phải nằm trong @media (hover: hover) and (pointer: fine)');
  assert.ok(css.includes('.copySr {'), 'thiếu lớp vùng trạng thái ẩn');
});
