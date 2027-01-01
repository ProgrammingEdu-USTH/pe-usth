import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { khopDapAn } from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const doc = (...p) => readFileSync(join(ROOT, ...p), 'utf8').replace(/\r/g, '');

const SCREEN = doc('frontend', 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx');
const TRACE = doc('frontend', 'src', 'components', 'python-studio', 'screens', 'StepTrace.tsx');
const CSS = doc('frontend', 'src', 'components', 'python-studio', 'studio-chrome.module.css');
const LIB = doc('frontend', 'src', 'lib', 'studio-lesson.ts');
const BUILD = doc('scripts', 'pe-da', 'build.py');
const CHECK = doc('scripts', 'pe-da', 'check.py');
const bocChuThich = (s) =>
  s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
const SCREEN_CODE = bocChuThich(SCREEN);
const TRACE_CODE = bocChuThich(TRACE);

const DA = JSON.parse(doc('scripts', 'pe-da', 'out', 'lessons.json')).lessons;

const coVet = DA.flatMap((b) =>
  (b.content_json.step_1?.read ?? []).flatMap((lat, man) =>
    lat.filter((k) => k.trace).map((k) => ({ ma: b.lesson_code, thu: b.sort_order, man, k })),
  ),
);

function rule(selector) {
  const esc = selector.replace(/[.+*()[\]]/g, (ch) => `\\${ch}`);
  const m = CSS.match(new RegExp(`${esc}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `thiếu quy tắc CSS ${selector}`);
  return m[1];
}

test('khopDapAn bỏ khoảng trắng nhưng KHÔNG bóc dấu nháy', () => {
  assert.equal(khopDapAn("{'a':1}", "{'a': 1}"), true);
  assert.equal(khopDapAn('  40 ', '40'), true);
  assert.equal(khopDapAn('2', "'2'"), false);
  assert.equal(khopDapAn("'An'", 'An'), false);
  assert.equal(khopDapAn('', ''), false);
  assert.equal(khopDapAn('   ', ''), false);
});

test('bảng CÓ ĐƯỜNG TỚI người học, và KHÔNG có ở module 1', () => {
  assert.ok(coVet.length >= 50, `chỉ ${coVet.length} khối có bảng từng bước`);
  const m1 = coVet.filter((x) => x.thu <= 18);
  assert.equal(m1.length, 0, `module 1 có bảng ở ${m1.map((x) => x.ma)}`);
});

test('mọi dòng bảng trỏ vào một dòng CÓ THẬT, KHÔNG RỖNG của chính khối', () => {
  for (const { ma, k } of coVet) {
    const dong = k.code.split('\n');
    for (const h of k.trace.rows) {
      assert.ok(
        Number.isInteger(h.line) && h.line >= 1 && h.line <= dong.length,
        `${ma}: bảng trỏ vào dòng ${h.line} nhưng khối có ${dong.length} dòng`,
      );
      assert.ok(dong[h.line - 1].trim(), `${ma}: bảng nói dòng ${h.line} chạy nhưng nó RỖNG`);
    }
  }
});

test('mỗi bảng có câu dự đoán, và BẢNG trả lời được câu đó', () => {
  for (const { ma, k } of coVet) {
    const d = k.trace.predict;
    assert.ok(d?.prompt?.trim(), `${ma}: bảng không có câu dự đoán`);
    assert.ok(String(d.answer ?? '').trim(), `${ma}: câu dự đoán không có đáp án`);
    assert.equal((d.prompt.match(/`/g) ?? []).length % 2, 0, `${ma}: backtick lẻ`);
    if (d.kind === 'final' || d.kind === 'mid') {
      const hien = k.trace.rows.some((h) => (h.set ?? []).some(([t]) => t === d.var));
      assert.ok(hien, `${ma}: hỏi về \`${d.var}\` nhưng không dòng nào hiện biến đó`);
    } else if (d.kind === 'count') {
      const lan = k.trace.rows.filter((h) => h.line === d.line && !h.fn).length;
      assert.equal(String(lan), String(d.answer), `${ma}: số lần chạy không khớp bảng`);
    } else {
      assert.fail(`${ma}: loại câu hỏi lạ ${d.kind}`);
    }
  }
});

test('đáp án KHÔNG nằm sẵn trong ô "Kết quả:" ngay phía trên', () => {
  const gon = (t) => String(t ?? '').replace(/\s+/g, '');
  for (const { ma, k } of coVet) {
    const kq = gon(k.expected);
    const da = gon(k.trace.predict.answer);
    assert.ok(!(da && kq.includes(da)), `${ma}: đáp án "${k.trace.predict.answer}" đã có trong Kết quả`);
  }
});

test('bảng có cỡ đọc được: ≥ 3 dòng, ≤ 42 dòng, chỗ bỏ hợp lệ', () => {
  for (const { ma, k } of coVet) {
    const n = k.trace.rows.length;
    assert.ok(n >= 3, `${ma}: bảng ${n} dòng — ít thế thì không có gì để xem`);
    assert.ok(n <= 42, `${ma}: bảng ${n} dòng — không ai đọc hết`);
    if (k.trace.elided) {
      assert.ok(k.trace.elidedAt > 0 && k.trace.elidedAt < n, `${ma}: elidedAt ngoài bảng`);
    }
  }
});

test('ReadScreen dựng StepTrace cho khối có vết', () => {
  assert.match(SCREEN, /import StepTrace from '\.\/StepTrace'/);
  assert.match(SCREEN_CODE, /block\.trace \? <StepTrace trace=\{block\.trace\} code=\{block\.code\}/);
});

test('CỔNG DỰ ĐOÁN: không gõ gì thì không mở được bảng', () => {
  assert.match(TRACE_CODE, /disabled=\{!doan\.trim\(\)\}/);
  assert.match(TRACE_CODE, /daNop === null \?/);
});

test('bảng là CHỮ THẬT: <table> thật, không <img>, không <canvas>', () => {
  assert.ok(!/<img|<canvas|<svg/.test(TRACE_CODE), 'bảng dựng bằng ảnh/canvas/svg');
  assert.match(TRACE_CODE, /<table role="table">/);
  assert.match(TRACE_CODE, /<th role="columnheader" scope="col">/);
  assert.match(TRACE_CODE, /<th role="rowheader" scope="row">/);
  assert.match(TRACE_CODE, /<caption>/);
});

test('câu hỏi đi qua withInlineCode — backtick không lọt ra', () => {
  assert.ok(TRACE_CODE.includes('paragraphs(trace.predict.prompt)'), 'thiếu paragraphs()');
  assert.ok(!TRACE_CODE.includes('{trace.predict.prompt}'), 'prompt dựng trần');
});

test('360px: bảng cuộn ngang, ô nhập không làm iOS tự phóng trang', () => {
  assert.match(rule('.traceTable'), /overflow-x:\s*auto/);
  assert.match(rule('.tracePredictLine'), /flex-wrap:\s*wrap/);
  const px = Number(rule('.tracePredictInput').match(/font-size:\s*(\d+)px/)?.[1]);
  assert.ok(px >= 16, `ô nhập có font-size ${px}px — iOS sẽ phóng trang`);
});

test('tôn trọng prefers-reduced-motion: TẮT HẲN, không "chậm hơn"', () => {
  const khoi = [...CSS.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)];
  assert.ok(khoi.length, 'không có khối @media prefers-reduced-motion nào');
  assert.ok(
    khoi.some((m) => /\.trace\s*\{[^}]*animation:\s*none/.test(m[1])),
    'không tắt animation của .trace',
  );
});

test('màn đọc KHÔNG còn in dòng "Nguồn: …", nhưng dữ liệu vẫn còn', () => {
  assert.ok(!SCREEN_CODE.includes('Nguồn:'), 'ReadScreen còn dựng dòng Nguồn');
  assert.ok(!SCREEN_CODE.includes('readSource'), 'ReadScreen còn dùng .readSource');
  assert.ok(!/^\.readSource\s*\{/m.test(CSS), 'CSS còn quy tắc .readSource mồ côi');
  const coSlides = DA.filter((b) => b.content_json.source?.slides).length;
  assert.ok(coSlides > 150, `chỉ ${coSlides}/172 bài còn source.slides — dữ liệu đã bị xoá`);
});

test('cả BỐN chỗ biết về `trace`', () => {
  assert.match(LIB, /trace\?: ReadTrace/);
  assert.match(LIB, /export type ReadTrace = \{/);
  assert.match(SCREEN, /<StepTrace /);
  assert.match(BUILD, /def vet_cua_bai\(/);
  assert.match(CHECK, /def kiem_vet\(/);
});

test('build.py ĐỎ khi số vết phát ra không khớp số khối đủ điều kiện', () => {
  assert.match(BUILD, /if loi_vet or vet_phat != vet_co or vet_co \+ vet_bo != vet_can:/);
  assert.match(BUILD, /vet_phat != vet_co[\s\S]{0,900}return 1/);
  assert.match(BUILD, /codeHash/);
});

test('cột "Sau đó" không bị bóp: ô mang .traceSau và .traceSau có min-width ≥ 10em', () => {
  assert.match(TRACE_CODE, /<td role="cell" className=\{c\.traceSau\}>\s*\{dienBien\(r\)/,
    'ô "Sau đó" thôi mang .traceSau ⇒ ở điện thoại cột giá trị lại còn ~50px.');
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const m = /(^|\})\s*\.traceSau\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu quy tắc .traceSau ở phạm vi gốc.');
  const w = /min-width:\s*(\d+(?:\.\d+)?)em/.exec(m[2]);
  assert.ok(w && Number(w[1]) >= 10,
    `.traceSau min-width ${w ? w[1] + 'em' : 'không khai'} — dưới 10em thì giá trị biến lại gãy thành cột hẹp.`);
});

test('chú thích bảng từng bước: chữ bọc trong khối sticky rộng bằng khung nhìn', () => {
  assert.match(TRACE, /<caption>\s*<span className=\{c\.traceCaptionText\}>/, '<caption> phải bọc chữ trong .traceCaptionText');
  const khung = /\.traceTable\s*\{([^}]*)\}/.exec(CSS.replace(/\/\*[\s\S]*?\*\//g, ''));
  assert.ok(khung && /container-type\s*:\s*inline-size/.test(khung[1]), '.traceTable phải là container (cqw đo theo khung cuộn)');
  const chu = /\.traceCaptionText\s*\{([^}]*)\}/.exec(CSS.replace(/\/\*[\s\S]*?\*\//g, ''));
  assert.ok(chu, 'thiếu rule .traceCaptionText');
  assert.match(chu[1], /display\s*:\s*block/);
  assert.match(chu[1], /position\s*:\s*sticky/);
  assert.match(chu[1], /left\s*:\s*0/);
  assert.match(chu[1], /max-width\s*:\s*100cqw/);
});
