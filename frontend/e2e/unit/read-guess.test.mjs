import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DOAN_OUTPUT_MAX_DONG,
  DOAN_OUTPUT_MAX_KY_TU,
  doanDuocOutput,
  initialLessonDraft,
  khopDapAn,
  doanDuocHinh,
} from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const doc = (...p) => readFileSync(join(ROOT, ...p), 'utf8').replace(/\r/g, '');

const SCREEN = doc('frontend', 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx');
const CSS = doc('frontend', 'src', 'components', 'python-studio', 'studio-chrome.module.css');
const LIB = doc('frontend', 'src', 'lib', 'studio-lesson.ts');

const bocChuThich = (s) =>
  s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
const SCREEN_CODE = bocChuThich(SCREEN);

const DA = JSON.parse(doc('scripts', 'pe-da', 'out', 'lessons.json')).lessons;

const KHOI = DA.flatMap((b) =>
  (b.content_json.step_1?.read ?? []).flatMap((lat, man) =>
    lat.map((k, i) => ({
      ma: b.lesson_code,
      module: String(b.module).slice(0, 3).trim(),
      man,
      i,
      k,
      sau: lat[i + 1],
    })),
  ),
);
const CODE = KHOI.filter((x) => x.k.type === 'code');
const DU_DIEU_KIEN = CODE.filter((x) => doanDuocOutput(x.k));

const gon = (s) => s.replace(/\s+/g, '');

test('bản dựng thật: cổng phủ được một phần ĐÁNG KỂ số khối code, và không bao giờ 0', () => {
  assert.equal(CODE.length, 508, 'số khối code của bản dựng đã đổi — đo lại các số dưới');
  assert.ok(DU_DIEU_KIEN.length > 0, 'KHÔNG khối nào đủ điều kiện — cổng không tới được ai');
  assert.ok(
    DU_DIEU_KIEN.length >= 200,
    `chỉ còn ${DU_DIEU_KIEN.length} khối đủ điều kiện (sàn 200) — phép lọc đã siết lại?`,
  );
  const bai = new Set(DU_DIEU_KIEN.map((x) => x.ma));
  assert.ok(bai.size >= 110, `chỉ ${bai.size} bài có cổng (sàn 110)`);
});

test('module 1 ĐƯỢC phủ — đó là chỗ bảng từng bước CỐ Ý không có', () => {
  const m1 = DU_DIEU_KIEN.filter((x) => x.module === 'M1');
  assert.ok(m1.length >= 20, `module 1 chỉ có ${m1.length} khối có cổng (sàn 20)`);
  const vet = KHOI.filter((x) => x.k.trace && x.module === 'M1');
  assert.equal(vet.length, 0, 'module 1 nay có vết — đọc lại quyết định ở gen_traces.py');
});

test('khối đã có bảng từng bước thì KHÔNG có cổng — không hỏi hai câu dự đoán một khối', () => {
  const coVet = CODE.filter((x) => x.k.trace);
  assert.ok(coVet.length >= 50, `bản dựng chỉ còn ${coVet.length} khối có vết`);
  const trung = coVet.filter((x) => doanDuocOutput(x.k));
  assert.equal(
    trung.length,
    0,
    `${trung.length} khối vừa có vết vừa có cổng: ${trung.slice(0, 3).map((x) => x.ma)}`,
  );
});

test('khối VẼ HÌNH không có cổng — kiểm bằng khối figure đứng sau, không bằng regex của hàm', () => {
  const veHinh = CODE.filter((x) => x.sau && x.sau.type === 'figure');
  assert.ok(veHinh.length >= 70, `chỉ còn ${veHinh.length} khối có figure đứng sau`);
  const lot = veHinh.filter((x) => doanDuocOutput(x.k));
  assert.equal(
    lot.length,
    0,
    `${lot.length} khối vẽ hình vẫn có cổng: ${lot.slice(0, 3).map((x) => x.ma)}`,
  );
});

test('đáp án không được nằm NGUYÊN VĂN trong đoạn code', () => {
  const lo = DU_DIEU_KIEN.filter((x) => gon(x.k.code).includes(gon(x.k.expected)));
  assert.equal(lo.length, 0, `${lo.length} khối lộ đáp án: ${lo.slice(0, 3).map((x) => x.ma)}`);
});

test('trần số dòng và số ký tự được tôn trọng trên MỌI khối đủ điều kiện', () => {
  assert.equal(DOAN_OUTPUT_MAX_DONG, 2);
  assert.equal(DOAN_OUTPUT_MAX_KY_TU, 40);
  for (const x of DU_DIEU_KIEN) {
    const exp = x.k.expected.trim();
    const dong = exp.split('\n').filter((d) => d.trim()).length;
    assert.ok(dong <= DOAN_OUTPUT_MAX_DONG, `${x.ma}: ${dong} dòng`);
    assert.ok(exp.length <= DOAN_OUTPUT_MAX_KY_TU, `${x.ma}: ${exp.length} ký tự`);
  }
});

test('mọi khối có cổng đều có một câu trả lời GÕ LẠI ĐƯỢC làm người học khớp', () => {
  for (const x of DU_DIEU_KIEN) {
    assert.ok(khopDapAn(x.k.expected, x.k.expected), `${x.ma}: không ai khớp được`);
  }
  const haiDong = DU_DIEU_KIEN.filter(
    (x) => x.k.expected.trim().split('\n').filter((d) => d.trim()).length === 2,
  );
  assert.ok(haiDong.length > 0, 'không khối 2 dòng nào — trần đã bị hạ mà chú thích chưa đổi?');
  for (const x of haiDong) {
    assert.ok(khopDapAn(gon(x.k.expected), x.k.expected), `${x.ma}: gõ liền dòng không khớp`);
  }
});

test('doanDuocOutput loại đúng những hình dạng không phải khối code', () => {
  assert.equal(doanDuocOutput({ type: 'paragraph', text: 'x' }), false);
  assert.equal(doanDuocOutput({ type: 'terminal', code: 'ls', expected: 'a' }), false);
  assert.equal(doanDuocOutput({ type: 'table', headers: [], rows: [] }), false);
  assert.equal(doanDuocOutput({ type: 'code', code: 'x = 1' }), false);
  assert.equal(doanDuocOutput({ type: 'code', code: 'x = 1', expected: '   ' }), false);
  assert.equal(doanDuocOutput({ type: 'code', code: 'print(3 * 7)', expected: '21' }), true);
});

test('ReadScreen DỰNG cổng ở nhánh khối code, và phép chọn đến từ lib', () => {
  assert.match(SCREEN, /import \{[^}]*doanDuocOutput[^}]*\} from '@\/lib\/studio-lesson'/s);
  assert.match(SCREEN_CODE, /doanDuocOutput\(block\)/);
  assert.match(SCREEN_CODE, /<CongDuDoan\s/);
  assert.ok(
    !/expected\.length\s*<=\s*\d/.test(SCREEN_CODE),
    'ReadScreen tự đo độ dài expected — luật phải nằm ở doanDuocOutput',
  );
});

test('cổng KHOÁ tới khi người học gõ gì đó — một dòng, và là toàn bộ phần có bằng chứng', () => {
  assert.match(SCREEN_CODE, /disabled=\{!doan\.trim\(\)\}/);
});

test('ô "Kết quả:" MỞ RA dù đoán đúng hay sai', () => {
  assert.match(
    SCREEN_CODE,
    /<\/p>\s*<KetQua expected=\{expected\} \/>/,
    'ô Kết quả không đứng liền sau verdict — có thể đã bị điều kiện hoá theo `khop`',
  );
  assert.equal(SCREEN_CODE.match(/<span className=\{c\.readExpectedLabel\}>/g).length, 1);
});

test('verdict không phán xét, và NÓI RA giới hạn của phép so', () => {
  assert.ok(SCREEN_CODE.includes('Chưa khớp từng ký tự.'), 'thiếu chữ "Chưa khớp từng ký tự"');
  assert.match(SCREEN_CODE, /chỉ bỏ khoảng trắng, không bỏ dấu nháy/);
  for (const xau of ['Sai.', 'sai rồi', 'Bạn sai']) {
    assert.ok(!SCREEN_CODE.includes(xau), `verdict mang chữ phán xét "${xau}"`);
  }
});

test('KHÔNG animation lúc mở đáp án — Tversky 2002, cùng kết luận đã ghim cho khối diagram', () => {
  assert.ok(
    !/animation|transition|@keyframes/.test(bocChuThich(SCREEN)),
    'ReadScreen khai animation/transition',
  );
  const readExpected = CSS.match(/\.readExpected\s*\{([^}]*)\}/);
  assert.ok(readExpected, 'thiếu quy tắc .readExpected');
  assert.ok(
    !/animation|transition/.test(readExpected[1]),
    '.readExpected có animation — ô kết quả phải hiện ra ngay',
  );
});

test('cổng DÙNG LẠI bộ class của StepTrace, không dựng bộ thứ hai', () => {
  for (const cls of [
    'c.tracePredict',
    'c.tracePredictAsk',
    'c.tracePredictWhy',
    'c.tracePredictLine',
    'c.tracePredictInput',
    'c.tracePredictGo',
  ]) {
    assert.ok(SCREEN_CODE.includes(cls), `cổng không dùng ${cls}`);
  }
  assert.match(CSS.match(/\.tracePredictInput\s*\{([^}]*)\}/)[1], /font-size:\s*16px/);
});

test('câu đã nộp nằm trong NHÁP, nên rời màn rồi quay lại không bị hỏi lại', () => {
  assert.match(LIB, /readGuess\?: Record<string, string>/);
  assert.deepEqual(initialLessonDraft({}).readGuess, {});
  assert.match(SCREEN_CODE, /draft\.readGuess\?\.\[/);
  assert.match(SCREEN_CODE, /update\(\{ readGuess:/);
  const moiUseState = SCREEN_CODE.match(/useState\([^)]*\)/g) ?? [];
  assert.ok(moiUseState.length >= 1, 'không còn useState nào cho chữ đang gõ');
  for (const u of moiUseState)
    assert.equal(u, "useState('')", `useState giữ thứ khác chữ đang gõ: ${u}`);
  assert.ok(!SCREEN_CODE.includes('useEffect'), 'ReadScreen dựng useEffect');
});

test('khoá nháp mang CẢ chỉ số màn — thiếu nó là đoán ở màn 1 mở sẵn đáp án màn 2', () => {
  assert.match(SCREEN_CODE, /`\$\{at\}-\$\{i\}`/);
  const nhieuMan = DA.filter((b) => (b.content_json.step_1?.read ?? []).length >= 4);
  assert.ok(nhieuMan.length >= 40, `chỉ ${nhieuMan.length} bài có ≥4 màn đọc`);
  const theoBai = new Map();
  for (const x of DU_DIEU_KIEN) {
    if (!theoBai.has(x.ma)) theoBai.set(x.ma, new Set());
    theoBai.get(x.ma).add(x.man);
  }
  assert.ok(
    [...theoBai.values()].filter((s) => s.size >= 2).length >= 20,
    'không bài nào có cổng ở hai màn — khoá nháp chưa cần phân biệt màn?',
  );
});

test('cổng hình chỉ dựng ở hình ĐẦU của mỗi màn', () => {
  const f = (t) => ({ type: t });
  const man = [f('code'), f('figure'), f('code'), f('figure')];
  assert.equal(doanDuocHinh(man, 1), true);
  assert.equal(doanDuocHinh([f('paragraph'), f('figure')], 1), false, 'hình đứng một mình cũng bị hỏi trục ngang');
  assert.equal(doanDuocHinh(man, 3), false, 'hình thứ hai cũng bị che — mất phép so');
  assert.equal(doanDuocHinh(man, 0), false);
  assert.equal(doanDuocHinh(man, 2), false, 'khối code bị coi là hình');
  assert.equal(doanDuocHinh([], 0), false);
});

test('bản dựng: 9 màn có HAI hình — đó là lý do luật "hình đầu" tồn tại', () => {
  let mot = 0;
  let haiTroLen = 0;
  let tongCong = 0;
  for (const b of DA)
    for (const man of b.content_json.step_1?.read ?? []) {
      const n = man.filter((x) => x.type === 'figure').length;
      if (n === 1) mot += 1;
      if (n >= 2) haiTroLen += 1;
      tongCong += n;
    }
  assert.ok(tongCong >= 70, `chỉ còn ${tongCong} khối figure`);
  assert.ok(mot >= 50, `chỉ ${mot} màn có đúng 1 hình`);
  assert.ok(haiTroLen >= 1, 'không còn màn nào có 2 hình, luật hình-đầu thành vô nghĩa');
});

test('cổng hình KHÔNG có verdict — không có đáp án máy đọc được', () => {
  const i = SCREEN_CODE.indexOf('function CongDuDoanHinh');
  assert.ok(i > 0, 'không tìm thấy CongDuDoanHinh');
  const than = SCREEN_CODE.slice(i, SCREEN_CODE.indexOf('\nfunction ', i + 10));
  assert.ok(!/khopDapAn|traceVerdict/.test(than), 'cổng hình đang chấm câu trả lời');
  assert.ok(/disabled=\{!doan\.trim\(\)\}/.test(than), 'nút mở hình không khoá khi ô trống');
  assert.ok(/tracePredict/.test(than), 'cổng hình dựng bộ class riêng');
});
