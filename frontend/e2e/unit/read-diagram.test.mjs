import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const doc = (...p) => readFileSync(join(ROOT, ...p), 'utf8').replace(/\r/g, '');

const SCREEN = doc('frontend', 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx');
const CSS = doc('frontend', 'src', 'components', 'python-studio', 'studio-chrome.module.css');
const SCREEN_CODE = SCREEN.replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/.*$/gm, '');
const BUILD = doc('scripts', 'pe-da', 'build.py');
const CHECK = doc('scripts', 'pe-da', 'check.py');

const DA = JSON.parse(doc('scripts', 'pe-da', 'out', 'lessons.json')).lessons;

const soDo = DA.flatMap((b) =>
  (b.content_json.step_1?.read ?? []).flatMap((lat, man) =>
    lat
      .map((k, i) => ({ ma: b.lesson_code, man, i, lat, k }))
      .filter((x) => x.k.type === 'diagram'),
  ),
);

function rule(selector) {
  const esc = selector.replace(/[.+*()[\]]/g, (ch) => `\\${ch}`);
  const m = CSS.match(new RegExp(`${esc}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `thiếu quy tắc CSS ${selector}`);
  return m[1];
}

test('sơ đồ CÓ ĐƯỜNG TỚI người học, và đứng ĐÚNG CHỖ', () => {
  assert.ok(soDo.length >= 1, 'bản dựng không có khối diagram nào');
  for (const sd of soDo) {
    const truoc = sd.lat.slice(0, sd.i).map((k) => k.type);
    assert.ok(truoc.includes('code'), `${sd.ma}: sơ đồ đứng sau ${truoc.join(' ')} — thiếu code`);
  }
});

test('hình dạng: chữ thật ở cả ba chỗ, làn CHẴN, bước ≥ 2', () => {
  for (const { ma, k } of soDo) {
    assert.equal(typeof k.title, 'string');
    assert.ok(k.title.trim().length > 0, `${ma}: sơ đồ không có tiêu đề`);
    assert.ok(Array.isArray(k.lanes) && k.lanes.length >= 2, `${ma}: cần ≥ 2 làn`);
    assert.equal(k.lanes.length % 2, 0, `${ma}: ${k.lanes.length} làn, phải chẵn`);
    for (const lane of k.lanes) {
      assert.ok(lane.label?.trim(), `${ma}: làn thiếu nhãn`);
      assert.ok(lane.note?.trim(), `${ma}: làn thiếu lời chú`);
      assert.ok(Array.isArray(lane.steps) && lane.steps.length >= 2, `${ma}: làn < 2 bước`);
      for (const s of lane.steps) assert.ok(String(s).trim(), `${ma}: bước rỗng`);
      for (const chu of [lane.label, lane.note, k.title]) {
        assert.equal((chu.match(/`/g) ?? []).length % 2, 0, `${ma}: backtick lẻ trong "${chu}"`);
      }
    }
  }
});

test('sơ đồ còn NỐI VỚI bài: bước đầu trong code, bước cuối trong kết quả', () => {
  const gon = (t) => String(t).replace(/\s+/g, '');
  for (const { ma, k } of soDo) {
    const bai = DA.find((b) => b.lesson_code === ma);
    const khoi = bai.content_json.step_1.read.flat();
    const code = gon(
      khoi
        .filter((x) => x.type === 'code')
        .map((x) => x.code)
        .join(''),
    );
    const kq = gon(
      khoi
        .filter((x) => x.type === 'code')
        .map((x) => x.expected ?? '')
        .join(''),
    );
    for (const lane of k.lanes) {
      assert.ok(
        code.includes(gon(lane.steps[0])),
        `${ma}: biểu thức "${lane.steps[0]}" không có trong code của bài`,
      );
      assert.ok(
        kq.includes(gon(lane.steps.at(-1))),
        `${ma}: kết quả "${lane.steps.at(-1)}" không có trong expected của bài`,
      );
    }
  }
});

test('ReadScreen có nhánh diagram, và `default` vẫn ép never', () => {
  assert.match(SCREEN, /case 'diagram':/);
  assert.match(SCREEN, /const unhandled: never = block;/);
});

test('CẢ BA chỗ có chữ đi qua CÙNG một hàm bóc backtick', () => {
  for (const chu of ['paragraphs(block.title)', 'paragraphs(lane.label)', 'paragraphs(lane.note)']) {
    assert.ok(SCREEN.includes(chu), `thiếu ${chu}`);
  }
  for (const tran of ['{block.title}', '{lane.label}', '{lane.note}']) {
    assert.ok(!SCREEN_CODE.includes(tran), `${tran} dựng trần — backtick sẽ lọt ra`);
  }
});

test('các bước là DÃY CÓ THỨ TỰ (<ol>), mũi tên do CSS vẽ', () => {
  assert.match(SCREEN, /<ol className=\{c\.readDiagramSteps\}>/);
  assert.match(SCREEN, /<li key=\{j\}>/);
  assert.ok(!SCREEN_CODE.includes('→'), 'mũi tên nằm trong DOM — phải để CSS vẽ');
  assert.match(rule('.readDiagramSteps li + li::before'), /content: '→'/);
});

test('hai cột khi còn chỗ, một cột khi hẹp — KHÔNG ghim cứng 2 cột', () => {
  const grid = rule('.readDiagramGrid');
  assert.match(grid, /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(/);
  assert.ok(!/repeat\(2,/.test(grid), 'ghim cứng 2 cột — hỏng ở màn hẹp');
  const min = Number(grid.match(/minmax\((\d+)px/)[1]);
  const max = Number(grid.match(/max-width:\s*(\d+)px/)[1]);
  assert.ok(max >= 2 * min + 10, `max-width ${max}px không đủ cho hai cột ${min}px`);
  assert.ok(max < 3 * min + 20, `max-width ${max}px lọt được cột thứ BA`);
});

test('chữ của sơ đồ KẾ THỪA font của trang', () => {
  for (const sel of ['.readDiagram', '.readDiagramTitle', '.readDiagramLabel', '.readDiagramNote']) {
    assert.ok(!/font-family/.test(rule(sel)), `${sel} khai font-family`);
  }
  assert.match(rule('.readDiagramSteps code'), /font-family:\s*'JetBrains Mono'/);
});

test('cỡ chữ trong sơ đồ không nhỏ hơn 14px — đây chính là lời phàn nàn', () => {
  for (const sel of ['.readDiagramSteps code', '.readDiagramLabel', '.readDiagramNote']) {
    const px = Number(rule(sel).match(/font-size:\s*(\d+)px/)?.[1]);
    assert.ok(px >= 14, `${sel} có font-size ${px}px — nhỏ hơn thân bài`);
  }
});

test('HÌNH TĨNH: không animation, không transition trên khối sơ đồ', () => {
  for (const sel of [
    '.readDiagram',
    '.readDiagramGrid',
    '.readDiagramLane',
    '.readDiagramTitle',
    '.readDiagramLabel',
    '.readDiagramNote',
    '.readDiagramSteps',
  ]) {
    assert.ok(!/animation|transition/.test(rule(sel)), `${sel} có animation/transition`);
  }
});

test('cả BỐN chỗ biết loại khối mới', () => {
  assert.match(doc('frontend', 'src', 'lib', 'studio-lesson.ts'), /type: 'diagram';/);
  assert.match(SCREEN, /case 'diagram':/);
  assert.match(BUILD, /^SO_DO_DOC: dict\[tuple\[str, int\], dict\] = \{/m);
  assert.match(CHECK, /LOAI_KHOI = \{[^}]*'diagram'/);
  assert.match(CHECK, /def kiem_so_do\(/);
});

test('build.py đỏ khi một khoá SO_DO_DOC không trúng khối nào', () => {
  assert.match(BUILD, /if so_do_phat != len\(SO_DO_DOC\):/);
  assert.match(BUILD, /so_do_phat != len\(SO_DO_DOC\)[\s\S]{0,400}return 1/);
});
