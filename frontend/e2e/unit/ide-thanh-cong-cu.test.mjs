import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { moiRule, px } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const TEP_IDE = 'src/app/ide/ide.module.css';
const TEP_CV = 'src/components/code-visualizer/CodeVisualizer.module.css';

const doc = (p) => readFileSync(join(GOC, p), 'utf8');
const RULES = { [TEP_IDE]: moiRule(doc(TEP_IDE)), [TEP_CV]: moiRule(doc(TEP_CV)) };

function coBan(p, sel, prop) {
  for (const r of RULES[p]) {
    if (r.media !== null || !r.sels.includes(sel)) continue;
    const v = px(r.than, prop);
    if (v !== null) return v;
  }
  return null;
}

function thanCoBan(p, sel) {
  return RULES[p].filter((r) => r.media === null && r.sels.includes(sel))
    .map((r) => r.than).join(';');
}

test('thanh công cụ /ide: phép đọc tìm được hai tệp và các rule (tự kiểm)', () => {
  for (const [p, rs] of Object.entries(RULES)) {
    assert.ok(rs.length >= 30, `${p}: phép duyệt rule trượt, chỉ thấy ${rs.length}`);
  }
  const hover = Object.values(RULES).flat()
    .filter((r) => r.sels.some((s) => s.includes(':hover')));
  assert.ok(hover.length >= 6, `chỉ thấy ${hover.length} rule \`:hover\` — trượt?`);
  assert.match(
    thanCoBan(TEP_IDE, '.visualizeSlot'), /display\s*:\s*contents/,
    '`.visualizeSlot` thôi dùng `display: contents` — nút "Xem từng bước" không '
    + 'còn là con trực tiếp của `.actions`, nên ca căn hàng dưới đây phải xem lại.',
  );
});

test('thanh công cụ /ide: bốn control CÙNG một hàng phải khai CÙNG chiều cao', () => {
  const HANG = [[TEP_IDE, '.select'], [TEP_IDE, '.run'], [TEP_IDE, '.stop'],
                [TEP_CV, '.start']];
  const cao = HANG.map(([p, sel]) => {
    const v = coBan(p, sel, 'height') ?? coBan(p, sel, 'min-height');
    assert.ok(
      v !== null,
      `\`${sel}\` (${p}) không khai chiều cao nào ở tầng gốc — nó đứng cùng hàng `
      + 'flex với ba control kia, nên chiều cao do nội dung quyết là chiều cao sẽ lệch.',
    );
    return [sel, v];
  });
  const khac = new Set(cao.map(([, v]) => v));
  assert.equal(
    khac.size, 1,
    'BỐN CONTROL CÙNG HÀNG KHAI CHIỀU CAO KHÁC NHAU: '
    + cao.map(([s, v]) => `${s} ${v}`).join(' · ')
    + `. Chúng nằm cùng hàng flex (\`.visualizeSlot { display: contents }\`) với `
    + '`align-items: center`, nên lệch là thụt mép. Đo 10/11/2026: `.start` 38 '
    + 'trong khi ba cái kia 42. Nếu đổi thang thì đổi CẢ BỐN — và đừng lấy con số '
    + 'của nhánh `test` (52 ở đó), vì thanh công cụ bên ấy đã thiết kế lại.',
  );
});

test('thanh công cụ /ide: "Xem từng bước" là nút PHỤ, không phải nút chính thứ hai', () => {
  const than = thanCoBan(TEP_CV, '.start');
  const nenRun = /background\s*:\s*([^;]+)/.exec(thanCoBan(TEP_IDE, '.run'));
  assert.ok(nenRun, '`.run` không khai `background` — ca này so với nó, nên sửa ca.');
  assert.ok(
    !than.includes(nenRun[1].trim()),
    `\`.start\` dùng CÙNG nền với \`.run\` (${nenRun[1].trim()}) — hai nút trông `
    + 'chính ngang nhau. Nút phụ phải nói ra thứ bậc (viền + nền trong suốt), '
    + 'không mượn nền của nút chính.',
  );
  assert.match(
    than, /background\s*:\s*transparent/,
    '`.start` thôi dùng nền trong suốt — xem lý lẽ thứ bậc ở chú thích của nó.',
  );
  assert.ok(
    !/box-shadow/.test(than),
    '`.start` lại có `box-shadow` — bóng là dấu của mặt NỔI, tức của nút chính.',
  );
  assert.ok(
    !than.includes('var(--ds-ink)'),
    '`.start` dùng `var(--ds-ink)` = #0F1B33 — navy LẠNH (B > R) trên trang giấy '
    + 'kem. Tệp này vốn dùng `--edu-t1` (#2A2018, 13,8:1 trên #F4EEE3).',
  );
});

test('thanh công cụ /ide: hai khung có dải tiêu đề, và nó ẤM — không phải bộ token lạnh của nhánh `test`', () => {
  const CSS_IDE = doc(TEP_IDE);
  const TSX = readFileSync(join(GOC, 'src/app/ide/IdeClient.tsx'), 'utf8');

  const n = TSX.split('styles.paneHead').length - 1;
  assert.equal(
    n, 2,
    `\`styles.paneHead\` dựng ${n} lần trong IdeClient.tsx, phải 2 (khung soạn `
    + 'thảo và khung kết quả). Một dải thôi là nửa bản sửa — khung kia lại thành '
    + 'một tấm thẻ trắng không tên.',
  );
  const an = TSX.split('className={styles.paneHead} aria-hidden="true"').length - 1;
  assert.equal(an, 2, `chỉ ${an}/2 dải mang \`aria-hidden\` — xem chú thích tại chỗ.`);

  const than = thanCoBan(TEP_IDE, '.paneHead');
  assert.ok(than, '`.paneHead` không có rule nào ở tầng gốc của ide.module.css');
  for (const t of ['--ds-tint', '--ds-soft', '--ds-line']) {
    assert.ok(
      !than.includes(`var(${t})`),
      `\`.paneHead\` dùng \`var(${t})\` — đó là bộ token LẠNH của nhánh \`test\` `
      + '(#E8F0FE · #3A4A66 · #CFD9E8, B > R) trên một trang giấy kem #F4EEE3. '
      + 'Dùng `--edu-t2` / `--edu-bg-solid` / `--edu-card-line`.',
    );
  }

  const THEME = readFileSync(join(GOC, 'public/static/css/edu-theme.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const NGAY = THEME.slice(0, THEME.indexOf('body.dark {'));
  const mau = (ten) => {
    const i = NGAY.indexOf(ten + ':');
    assert.ok(i >= 0, `khối NGÀY của edu-theme.css không khai ${ten}`);
    const m = /^\s*(#[0-9a-fA-F]{6})\s*;/.exec(NGAY.slice(i + ten.length + 1, i + ten.length + 40));
    assert.ok(m, `${ten} ở khối NGÀY không phải một mã màu`);
    return [1, 3, 5].map((k) => parseInt(m[1].slice(k, k + 2), 16));
  };
  for (const ten of ['--edu-t2', '--edu-bg-solid', '--edu-card-line']) {
    assert.ok(
      than.includes(`var(${ten})`),
      `\`.paneHead\` thôi dùng \`var(${ten})\` — ba màu của dải phải đến từ bảng ấm.`,
    );
    const [r, , b] = mau(ten);
    assert.ok(
      r >= b,
      `${ten} nay có kênh xanh dương (${b}) cao hơn kênh đỏ (${r}) — dải tiêu đề `
      + 'của /ide đọc màu từ nó, và bảng lofi đòi ẤM.',
    );
  }

  assert.ok(
    !/overflow\s*:\s*auto/.test(thanCoBan(TEP_IDE, '.outputPane')),
    '`.outputPane` lại tự đặt `overflow: auto` — nó đè `hidden` của rule dùng '
    + 'chung, và khi đó dải tiêu đề thò ra ngoài bo góc. Phần cuộn thuộc `.outputBody`.',
  );
  assert.match(
    thanCoBan(TEP_IDE, '.outputBody'), /overflow\s*:\s*auto/,
    '`.outputBody` phải là chỗ cuộn — nếu không thì kết quả dài đẩy vỡ khung.',
  );
  for (const sel of ['.paneHead', '.editorBody', '.outputBody']) {
    assert.ok(thanCoBan(TEP_IDE, sel).length > 10, `không đọc được rule \`${sel}\``);
  }
  assert.ok(CSS_IDE.length > 3000, 'ide.module.css quá ngắn — đọc trượt?');
});
