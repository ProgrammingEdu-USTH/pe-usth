/**
 * ĐIỆN THOẠI XOAY NGANG VÀ MÁY TÍNH BẢNG (01/12/2026, port quyết định từ `test` c2d3c704).
 *
 * Triệu chứng đo được: 667×375 tấm đáy 52% đè gần hết phòng; 844×390 cột phải bị cắt ở mép; điện thoại Hồ sơ còn
 * 104px bề ngang; tủ sách phải cuộn qua đồ trang trí mới thấy bìa. Hai phép tính phải khớp nhau: `L.ngang` của
 * engine.js và @media landscape của scene.css (cùng ngưỡng 500px, cùng cột 260–320px / 40vw), kể cả khung giữ chỗ
 * `.gh-cho-phong` — lệch thì cú nhảy lúc tải quay lại.
 *
 * ABLATION: bỏ `|| L.ngang` ở engine → 1 đỏ; đổi cột 40vw trong CSS → 1 đỏ; bỏ khối landscape của #side → 1 đỏ;
 * hạ sàn kệ của màn bìa (`bia.dt.van` 404 → 520) → 1 đỏ.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const doc = (p) => readFileSync(join(SRC, p), 'utf8').replace(/\r/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const ENGINE = readFileSync(join(SRC, 'components/goc-hoc/engine.js'), 'utf8');
const CSS = doc('components/goc-hoc/scene.css');
const NGANG = '@media (orientation: landscape) and (max-height: 500px){';

/** Thân khối @media bắt đầu bằng `mo` (đếm ngoặc). */
function khoi(css, mo) {
  const i = css.indexOf(mo);
  if (i < 0) return '';
  let n = 0;
  for (let k = i; k < css.length; k++) {
    if (css[k] === '{') n++;
    else if (css[k] === '}' && --n === 0) return css.slice(i, k + 1);
  }
  return '';
}

test('engine: xoay ngang thấp thì dùng bố cục cột phải hẹp 260–320px theo 40vw', () => {
  assert.match(ENGINE, /L\.ngang = W > H && H <= 500;/);
  assert.match(ENGINE, /if \(!L\.mobile \|\| L\.ngang\)\{/);
  assert.match(ENGINE, /Math\.round\(Math\.min\(320, Math\.max\(260, W\*0\.4\)\)\)/);
  assert.match(ENGINE, /demo\.style\.right = \(L\.mobile && !L\.ngang \?/);
});

test('scene.css: cùng ngưỡng — #side về cột phải, khung giữ chỗ dùng đúng cột 260–320px / 40vw', () => {
  const k = khoi(CSS, NGANG);
  assert.match(k, /#side\{[^}]*right:calc\(12px[^}]*width:var\(--side\)[^}]*max-height:none/);
  assert.match(k, /\.phone \.pframe\{display:none\}/);
  const cho = khoi(CSS, '@media (max-width: 820px) and (orientation: landscape) and (max-height: 500px){');
  assert.match(cho, /clamp\(260px,40vw,320px\) - 16px\)\/2 - \.51653\*var\(--rw\)/);
});

test('cảm ứng: đích bấm 44px ở Góc học và /ide máy tính bảng', () => {
  assert.match(khoi(CSS, '@media (pointer: coarse){\n  #side .pills'), /\.back,\.tab,\.seg button\{min-height:44px\}/);
  assert.match(doc('app/ide/ide.module.css'), /@media \(max-width: 1023\.98px\), \(pointer: coarse\) \{[\s\S]*?\.select \{ font-size: 16px; \}/);
});

// Đo 390px (01/12/2026): ~45 ảnh quầng sáng từng tải ngay lúc dựng cảnh; nay chờ load + máy rảnh, ngoài màn thì chờ
// camera lia tới (34 ảnh không tải ở điện thoại dọc; mở rộng khung thì tải đủ, 0 ảnh hỏng).
test('ảnh quầng sáng: tải sau load lúc rảnh, chỉ cái trong màn; observer tải tiếp khi vào màn', () => {
  assert.match(ENGINE, /if \(document\.readyState === 'complete'\) ranh\(\); else window\.addEventListener\('load', ranh, \{ once: true \}\);/);
  assert.match(ENGINE, /if \(trongMan\(i\.parentElement\)\) napAnhQuang\(i\);/);
  assert.match(ENGINE, /if \(d\.isIntersecting && quangSan\) napTrong\(d\.target\);/);
});

test('màn bìa sách: bìa đứng trước chữ, và mọi khổ điện thoại thấy cả bìa lẫn nút trong một màn', () => {
  const tsx = doc('components/bookshelf/BookCoverStage.tsx');
  assert.ok(tsx.indexOf('<BookCoverArt') > 0 && tsx.indexOf('<BookCoverArt') < tsx.indexOf('styles.words'), 'bìa phải đứng trước chữ trong DOM');
  const css = doc('components/bookshelf/cover-stage.module.css');
  const { bia } = JSON.parse(doc('components/bookshelf/scene-layout.json'));
  // Từ 22/12/2026 cuốn sách đứng trong cảnh vẽ, bề cao của nó theo bề NGANG màn. Dọc: dưới mép kệ còn đủ chỗ cho mô tả
  // và nút đầu (đo được 190px khi máy thấp đã bớt một câu). Ngang: cả cuốn sách lẫn mặt kệ nằm trong màn, chữ đứng cạnh nên có cùng bề cao.
  const doc_ = khoi(css, '@media (max-width: 1023.98px) and (orientation: portrait), (max-width: 639.98px) {');
  assert.match(doc_, /--u: max\(min\(100vw, 560px\) \/ 390, 100vw \/ 700\);/);
  for (const [w, h] of [[320, 640], [360, 640], [390, 664], [390, 844], [430, 932]]) {
    const u = Math.max(Math.min(w, 560) / 390, w / 700);
    assert.ok((bia.dt.van + bia.dt.mep) * u <= h - 200, `${w}×${h}: mép kệ ở ${Math.round((bia.dt.van + bia.dt.mep) * u)}px`);
  }
  assert.match(khoi(css, '@media (max-width: 1023.98px) and (orientation: portrait) and (max-height: 700px) {'), /\.status \{\s*display: none;/);
  const ngang = khoi(css, '@media (max-width: 1023.98px) and (min-width: 640px) and (orientation: landscape) {');
  assert.match(ngang, /--u: 100vw \/ 1600;/);
  assert.match(ngang, /\.facts,\s*\.status \{\s*display: none;/);
  for (const [w, h] of [[640, 360], [667, 375], [844, 390], [932, 430]]) {
    assert.ok((bia.mt.van * w) / 1600 <= h, `${w}×${h}: chân sách ở ${Math.round((bia.mt.van * w) / 1600)}px`);
  }
});
