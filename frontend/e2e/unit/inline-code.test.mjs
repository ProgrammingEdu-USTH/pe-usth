import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const doc = (p) => readFileSync(p, 'utf8').replace(/\r/g, '');

const LIB = doc(join(FE, 'src', 'lib', 'inline-code.tsx'));
const RECAP = doc(join(FE, 'src', 'components', 'lesson-chrome', 'exercises', 'Recap.tsx'));
const CHROME = doc(join(FE, 'src', 'components', 'python-studio', 'screens', 'chrome.tsx'));

test('ô tổng kết bóc backtick, không dựng chuỗi trần', () => {
  assert.match(
    RECAP,
    /\{withInlineCode\(f\)\}/,
    'Ý chính ở màn tổng kết lấy từ đoạn văn của màn đọc, mà giáo trình 172 bài '
      + 'dùng backtick dày đặc. Dựng trần thì học viên đọc ra cả dấu backtick.',
  );
});

test('CẢ HAI nhánh import cùng một hàm, không mỗi nơi một bản', () => {
  for (const [ten, ma] of [['Recap.tsx', RECAP], ['screens/chrome.tsx', CHROME]]) {
    assert.match(
      ma,
      /import \{ withInlineCode \} from '@\/lib\/inline-code'/,
      `${ten} phải dùng bản dùng chung ở src/lib/inline-code.tsx.`,
    );
  }
  for (const [ten, ma] of [['Recap.tsx', RECAP], ['screens/chrome.tsx', CHROME]]) {
    assert.ok(
      !/function withInlineCode/.test(ma),
      `${ten} định nghĩa lại withInlineCode — phải import, không chép.`,
    );
  }
  assert.match(LIB, /export function withInlineCode/);
});

test('regex chỉ nhận cặp backtick TRONG MỘT DÒNG', () => {
  const m = /const INLINE_CODE = (\/.+\/g);/.exec(LIB);
  assert.ok(m, 'Không tìm thấy hằng INLINE_CODE trong nguồn.');
  const re = eval(m[1]);

  const motDong = 'gõ `pip install numpy` vào terminal';
  assert.deepEqual([...motDong.matchAll(re)].map((x) => x[1]), ['pip install numpy']);

  re.lastIndex = 0;
  const haiDong = 'dòng đầu có một ` lẻ\ndòng sau cũng có ` lẻ';
  assert.deepEqual([...haiDong.matchAll(re)], [], 'Regex đã vắt qua xuống dòng.');
});

test('ý chính ở màn tổng kết là MỘT flex item: withInlineCode nằm trong một <span>', () => {
  const sach = RECAP.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  const li = sach.slice(sach.indexOf('facts.map'), sach.indexOf('</li>', sach.indexOf('facts.map')));
  assert.ok(li.length > 0, 'không tìm thấy khối <li> của facts.map — đổi cấu trúc thì sửa ca này.');
  const lop = /className=\{styles\.(\w+)\}/.exec(li);
  assert.ok(lop, '<li> của facts.map không còn gắn một lớp CSS — đổi cấu trúc thì sửa ca này.');
  const css = doc(join(FE, 'src', 'components', 'lesson-chrome', 'exercises', 'exercises.module.css'));
  const rule = new RegExp(`\\.${lop[1]}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(rule, `không tìm thấy rule .${lop[1]} trong exercises.module.css`);
  assert.match(rule[1], /display:\s*flex/, '<li> thôi là flex thì ca này hết lý do — xem lại.');
  assert.match(
    li,
    /<span>\{withInlineCode\(f\)\}<\/span>/,
    'withInlineCode(f) là con TRỰC TIẾP của <li> flex ⇒ mỗi đoạn chữ / <code> thành một cột.',
  );
});

const DUONG_BOC = {
  'step_1.read[][].text': ['screens/ReadScreen.tsx', '{paragraphs(block.text)}'],
  'step_1.read[][].rows[][]': ['screens/ReadScreen.tsx', '{paragraphs(cell)}'],
  'step_1.read[][].headers[]': ['screens/ReadScreen.tsx', '{paragraphs(h)}'],
  'step_1.read[][].lanes[].label': ['screens/ReadScreen.tsx', 'paragraphs(lane.label)'],
  'step_1.read[][].lanes[].note': ['screens/ReadScreen.tsx', 'paragraphs(lane.note)'],
  'step_1.read[][].trace.predict.prompt': [
    'screens/StepTrace.tsx', '{paragraphs(trace.predict.prompt)}'],
  'step_2.practice[].prompt': ['screens/PracticeScreen.tsx', 'paragraphs(item.prompt)'],
  'step_2.practice[].answer': ['screens/PracticeScreen.tsx', '{paragraphs(item.answer)}'],
  'step_2.mcq[].question': ['screens/McqScreen.tsx', 'title={paragraphs(de)}'],
  'step_2.mcq[].options[].text': [
    '../lesson-chrome/exercises/Mcq.tsx', '{withInlineCode(opt.label)}'],
  'step_2.mcq[].options[].detail': [
    '../lesson-chrome/exercises/Mcq.tsx', '{withInlineCode(opt.sub)}'],
  'step_2.mcq[].explanation': ['screens/chrome.tsx', 'paragraphs(verdict.explain)'],
  'step_4.task.body': ['screens/SandboxScreen.tsx', 'paragraphs(phim?.de.than || four?.task?.body)'],
  'step_4.hints[].body': ['screens/SandboxScreen.tsx', 'paragraphs(h.body)'],
};

function duongCoBacktick() {
  const goi = JSON.parse(
    readFileSync(join(FE, '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
  );
  const ls = Array.isArray(goi) ? goi : goi.lessons;
  const dem = new Map();
  const di = (o, duong) => {
    if (typeof o === 'string') {
      if (o.includes('`')) dem.set(duong, (dem.get(duong) ?? 0) + 1);
      return;
    }
    if (Array.isArray(o)) return o.forEach((x) => di(x, `${duong}[]`));
    if (o && typeof o === 'object') {
      for (const [k, v] of Object.entries(o)) di(v, duong ? `${duong}.${k}` : k);
    }
  };
  for (const b of ls) di(b.content_json ?? b, '');
  return dem;
}

test('phép quét bản dựng còn đọc được — rỗng thì hai ca dưới vô nghĩa', () => {
  const dem = duongCoBacktick();
  assert.ok(
    dem.size >= 8,
    `chỉ thấy ${dem.size} đường dẫn trường có backtick trong bản dựng — phép duyệt đã `
      + 'trượt, và khi đó ca dưới XANH vì không có gì để kiểm. Sửa `duongCoBacktick`, '
      + 'đừng nới ca.',
  );
});

test('MỌI trường có backtick đều được khai, kèm biểu thức dựng có thật', () => {
  const dem = duongCoBacktick();
  const chuaKhai = [...dem.keys()].filter((k) => !(k in DUONG_BOC));
  assert.deepEqual(
    chuaKhai.map((k) => `${k} (${dem.get(k)} chuỗi)`),
    [],
    'Đường dẫn trường có backtick mà CHƯA KHAI ở `DUONG_BOC`. Hoặc renderer của nó đã '
      + 'bóc backtick — thì thêm một dòng khai — hoặc nó đang dựng trần và người học '
      + 'đọc ra nguyên dấu `. Đây là lỗi đã xảy ra BA lần.',
  );
});

test('mỗi dòng khai phải trỏ vào một biểu thức CÓ THẬT trong renderer', () => {
  const GOC = join(FE, 'src', 'components', 'python-studio');
  for (const [duong, [tep, bieuThuc]] of Object.entries(DUONG_BOC)) {
    const ma = doc(join(GOC, tep));
    assert.ok(
      ma.includes(bieuThuc),
      `"${duong}" khai là được bóc bởi \`${bieuThuc}\` trong ${tep}, nhưng tệp đó KHÔNG `
        + 'còn chứa biểu thức ấy. Hoặc renderer đã đổi (thì sửa dòng khai), hoặc ai đó '
        + 'vừa gỡ phép bóc đi (thì trả lại). Im lặng xanh ở đây là bỏ mất phép đo.',
    );
  }
});
