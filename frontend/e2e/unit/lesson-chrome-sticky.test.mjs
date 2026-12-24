import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const CHROME = readFileSync(
  join(GOC, 'src/components/lesson-chrome/LessonChrome.module.css'), 'utf8',
);
const RESP = readFileSync(join(GOC, 'public/static/css/edu-responsive.css'), 'utf8');

const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');

test('vỏ bài học: phép đọc tìm được cả hai file (tự kiểm)', () => {
  assert.ok(CHROME.length > 2000, `LessonChrome.module.css chỉ ${CHROME.length} byte`);
  assert.ok(RESP.length > 2000, `edu-responsive.css chỉ ${RESP.length} byte`);
  assert.match(CHROME, /\.topBar/);
  assert.match(CHROME, /\.bottomBar/);
});

test('vỏ bài học: hai thanh vẫn khai `position: sticky`', () => {
  const ma = boChuThich(CHROME);
  for (const ten of ['topBar', 'bottomBar']) {
    const i = ma.indexOf(`.${ten} {`);
    assert.ok(i > 0, `không còn rule \`.${ten} {\` — đổi tên thì phải sửa ca này`);
    const than = ma.slice(i, ma.indexOf('}', i));
    assert.match(than, /position:\s*sticky/, `.${ten} thôi khai position: sticky`);
    assert.match(than, /(top|bottom):\s*0/, `.${ten} thiếu mốc ghim (top/bottom: 0)`);
  }
});

test('gốc trang: KHÔNG được `overflow-x: hidden` trên html/body — nó phá sticky', () => {
  const thuMuc = join(GOC, 'public/static/css');
  const tep = readdirSync(thuMuc).filter((t) => t.endsWith('.css'));
  assert.ok(tep.length >= 5, `chỉ thấy ${tep.length} tệp CSS — phép quét trượt?`);

  const laGoc = (compound) => /^(html|body)$/.test(compound.trim());
  const xau = [];
  for (const t of tep) {
    const van = boChuThich(readFileSync(join(thuMuc, t), 'utf8'));
    for (const m of van.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      const sel = m[1].split(/[\n;]/).pop().trim();
      const chon = sel.split(',').map((s) => s.trim().split(/[\s>+~]+/).pop() || '');
      if (!chon.some(laGoc)) continue;
      const than = m[2];
      const ov = /overflow(-x)?\s*:\s*(hidden|auto|scroll)/.exec(than);
      if (ov) xau.push(`${t}: \`${sel}\` đặt \`${ov[0].trim()}\``);
    }
  }
  assert.deepEqual(
    xau, [],
    'một `overflow` khác `visible`/`clip` trên html/body biến gốc trang thành '
    + 'scroll container, và `position: sticky` của hai thanh vỏ bài học thôi ghim '
    + 'theo viewport — đo được: phải cuộn 606px mới tới nút chính. Dù'
    + 'ng `overflow-x: clip` (clip mà KHÔNG tạo scroll container).\n   '
    + xau.join('\n   '),
  );
});

test('gốc trang: phép chống tràn ngang vẫn còn, chỉ đổi cách clip', () => {
  const ma = boChuThich(RESP);
  assert.match(ma, /html,\s*body\s*\{\s*overflow-x:\s*clip;?\s*\}/,
    'mục CHỐNG TRÀN NGANG không còn khai `overflow-x: clip` cho html/body');
  const i = ma.indexOf('html, body { overflow-x: clip');
  assert.ok(i > 0);
  assert.ok(
    !/overflow-y/.test(ma.slice(i, i + 80)),
    'khai thêm overflow-y ở đây là dư: `clip` không buộc trục kia thành `auto`',
  );
});
