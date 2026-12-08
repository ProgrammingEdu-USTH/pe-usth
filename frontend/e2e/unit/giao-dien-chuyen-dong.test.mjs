/**
 * CHUYỂN ĐỘNG CỦA GIAO DIỆN "ĐÀI THIÊN VĂN" — ngân sách, và lời hứa "phải sống".
 *
 * Chủ dự án (12/11/2026): theme chiêm tinh phải có animation như lofi đang chạy
 * trên production. Đo trang chủ lofi: **133 animation vô hạn** (breathe 39, twk
 * ~55, tw 25, city 5, steam 4, blink 1). Số đó tốn ~11% luồng chính trên GPU rời
 * và **62–98% trên điện thoại + CPU 4×** (AGENTS.md, mục độ giật của trang chủ),
 * nên theme KHÔNG sao chép số lượng — nó có một NGÂN SÁCH:
 *
 *   · tối đa BUDGET_VO_HAN animation vô hạn trên màn bài học;
 *   · tối đa BUDGET_DIEN_THOAI trong số đó còn chạy dưới 561px;
 *   · chỉ `opacity` / `transform` (compositor, không layout, không paint);
 *   · MỌI hoạt ảnh của theme tắt được dưới `prefers-reduced-motion`;
 *   · không `forwards`/`both` (giữ trạng thái cuối đè style nội tuyến của màn);
 *   · hai ca TỰ KIỂM: theme phải CÓ chuyển động sự kiện (vào màn) và nền sống.
 *     Ca này là lời hứa với chủ dự án: gỡ hết animation để "cho xanh" thì đỏ.
 *
 * ── Vì sao không dựa vào `giam-chuyen-dong.test.mjs` ─────────────────────────
 * Cổng đó chỉ đòi tắt keyframe DỊCH CHUYỂN (`transform`, `top`, …) và coi hoạt
 * ảnh chỉ đổi `opacity` là vô hại — đúng với một lần nhấp nháy, SAI với một
 * vòng lặp vô hạn: nó vẫn chiếm một lớp compositor và một lượt tính style mỗi
 * khung, và người nhạy cảm vẫn thấy nhấp nháy. Cổng này đòi chặt hơn, riêng cho
 * theme. Nó cũng không đọc longhand (`animation-name`), nên theme cấm longhand.
 *
 * Giới hạn: đọc CSS TĨNH. Chi phí thật đo bằng `document.getAnimations()` và
 * luồng chính ở 390px + CPU 4× (ghi ở AGENTS.md, không ở đây).
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

// ── NGÂN SÁCH (chỉ được HẠ — mỗi hằng có một mục trong nguong-mot-chieu.json) ──
const BUDGET_VO_HAN = 12;
const BUDGET_DIEN_THOAI = 4;

const TIEN_TO = 'html[data-theme="thien-van"]';
const TAT = /animation\s*:\s*none|animation-duration\s*:\s*0(?:\.0*1)?m?s|animation-play-state\s*:\s*paused|display\s*:\s*none/;
/** Khổ "điện thoại" của repo: dưới 561px (xem LessonChrome.module.css, `max-width: 560px`). */
const KHO_DIEN_THOAI = /max-width\s*:\s*(?:[1-4]\d\d|5[0-5]\d|560(?:\.\d+)?)(?:\.\d+)?px/;

function moiCss(thuMuc = 'src') {
  const ra = [];
  for (const m of readdirSync(join(GOC, thuMuc), { withFileTypes: true })) {
    const p = `${thuMuc}/${m.name}`;
    if (m.isDirectory()) ra.push(...moiCss(p));
    else if (m.name.endsWith('.css')) ra.push(p);
  }
  return ra;
}

/** @keyframes → tập thuộc tính nó đổi. */
function keyframes(van) {
  const ra = new Map();
  for (const m of boChuThich(van).matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    const s = boChuThich(van);
    let i = m.index + m[0].length;
    let d = 1;
    while (i < s.length && d > 0) {
      if (s[i] === '{') d += 1;
      else if (s[i] === '}') d -= 1;
      i += 1;
    }
    const than = s.slice(m.index + m[0].length, i - 1);
    const props = new Set();
    for (const p of than.matchAll(/([a-z-]+)\s*:/g)) props.add(p[1]);
    ra.set(m[1], props);
  }
  return ra;
}

/** Mọi hoạt ảnh của theme: [{tep, sel, media, kf, vo_han, giaTri}]. */
function hoatAnhTheme() {
  const ra = [];
  for (const tep of moiCss()) {
    const van = readFileSync(join(GOC, tep), 'utf8');
    const kf = keyframes(van);
    for (const r of moiRule(van)) {
      const ma = /(?:^|[;\s])animation\s*:\s*([^;]+)/.exec(r.than);
      for (const s of r.sels) {
        if (!s.includes(TIEN_TO)) continue;
        if (!ma) continue;
        const gt = ma[1].trim();
        const ten = [...kf.keys()].find((k) => new RegExp(`(?:^|\\s)${k}(?:\\s|$)`).test(gt));
        ra.push({ tep, sel: s, media: r.media, kf: ten ?? null, voHan: /\binfinite\b/.test(gt), gt });
      }
    }
  }
  return ra;
}

/** Selector bị TẮT trong một khối prefers-reduced-motion / khổ điện thoại. */
function tatTrong(tep, dk) {
  const ra = new Set();
  for (const r of moiRule(readFileSync(join(GOC, tep), 'utf8'))) {
    if (!r.media || !dk.test(r.media) || !TAT.test(r.than)) continue;
    for (const s of r.sels) ra.add(s);
  }
  return ra;
}

// `animation: none` là cách TẮT, không phải một hoạt ảnh — bỏ ra, cùng các khối reduced-motion.
const LA_NONE = /^none\b/;
const TAT_ANIM = hoatAnhTheme().filter((a) => (a.media === null || !/prefers-reduced-motion/.test(a.media)) && !LA_NONE.test(a.gt));
const VO_HAN = TAT_ANIM.filter((a) => a.voHan);

test('chuyển động theme: phép đọc tìm được hoạt ảnh, và theme CÓ chuyển động (lời hứa với chủ dự án)', () => {
  assert.ok(moiCss().length >= 10, 'phép duyệt tìm ít hơn 10 tệp .css: bộ đọc hỏng');
  // biểu thức nhận ra `none` từng mang một byte backspace thật thay cho `\b`, nên không khớp gì cả
  assert.deepEqual(['none', 'none !important', 'nonestop 1s ease'].map((g) => LA_NONE.test(g)), [true, true, false], 'bộ lọc `animation: none` hỏng');
  // sự kiện: vào màn
  const vaoMan = TAT_ANIM.filter((a) => /\.stepEnter$/.test(a.sel) && !a.voHan);
  assert.ok(vaoMan.length >= 1, 'theme không có chuyển động VÀO MÀN — lofi có (`stepIn`), theme chiêm tinh phải có bản của nó');
  // nền sống: theo yêu cầu "như lofi". Sàn 3 = quầng đèn + hai lớp sao.
  assert.ok(VO_HAN.length >= 3, `theme chỉ còn ${VO_HAN.length} hoạt ảnh nền (cần ≥ 3): gỡ hết animation để cho xanh là phá yêu cầu "phải có animation như lofi"`);
  for (const a of TAT_ANIM) assert.ok(a.kf, `${a.sel}: không tìm thấy @keyframes cho "${a.gt}" trong ${a.tep}`);
});

test('chuyển động theme: NGÂN SÁCH vô hạn — tổng và trên điện thoại', () => {
  assert.ok(VO_HAN.length <= BUDGET_VO_HAN, `${VO_HAN.length} animation vô hạn > ngân sách ${BUDGET_VO_HAN}: ${VO_HAN.map((a) => a.sel).join(' | ')}`);
  const choDienThoai = VO_HAN.filter((a) => !tatTrong(a.tep, KHO_DIEN_THOAI).has(a.sel));
  assert.ok(choDienThoai.length <= BUDGET_DIEN_THOAI, `${choDienThoai.length} animation vô hạn còn chạy dưới 561px > ngân sách ${BUDGET_DIEN_THOAI}`);
});

test('chuyển động theme: chỉ opacity/transform, không fill both/forwards, không longhand', () => {
  for (const a of TAT_ANIM) {
    const kf = keyframes(readFileSync(join(GOC, a.tep), 'utf8')).get(a.kf);
    for (const p of kf) {
      assert.ok(['opacity', 'transform'].includes(p), `${a.sel} → ${a.kf} đổi "${p}": chỉ opacity/transform (compositor) được phép`);
    }
    assert.ok(!/\b(?:both|forwards)\b/.test(a.gt), `${a.sel}: fill-mode both/forwards giữ trạng thái cuối và đè style nội tuyến của màn — dùng backwards`);
  }
  // longhand: cổng chỉ đọc shorthand `animation:`
  for (const tep of moiCss()) {
    for (const r of moiRule(readFileSync(join(GOC, tep), 'utf8'))) {
      if (!r.sels.some((s) => s.includes(TIEN_TO))) continue;
      assert.ok(!/animation-(?:name|iteration-count)\s*:/.test(r.than), `${tep}: ${r.sels.join(', ')} dùng longhand animation-* — cổng này chỉ đọc shorthand`);
    }
  }
});

test('chuyển động theme: MỌI hoạt ảnh tắt được dưới prefers-reduced-motion (kể cả chỉ-opacity)', () => {
  const ho = [];
  for (const a of TAT_ANIM) {
    if (!tatTrong(a.tep, /prefers-reduced-motion/).has(a.sel)) ho.push(`${a.tep} → ${a.sel}`);
  }
  assert.deepEqual(ho, [], `hoạt ảnh của theme không tắt được khi người dùng xin giảm chuyển động:\n${ho.join('\n')}`);
});

test('chuyển động theme: tệp token công khai không chứa animation (để mọi hoạt ảnh đi qua các cổng trong src/)', () => {
  const css = boChuThich(readFileSync(join(GOC, 'public/static/css/theme-thien-van.css'), 'utf8'));
  assert.ok(!/@keyframes|animation\s*:/.test(css), 'theme-thien-van.css không được khai animation: ba cổng chuyển động chỉ quét src/**/*.css');
});

// ── ĐỢT 2, vỏ bài học (TV-09, #60) ──────────────────────────────────────────
// Vào màn đủ nhanh để không ngáng đường (trần 320 ms: quãng người ta còn coi là
// tức thì), "Quay lại" không trượt, con trượt của thước chỉ đổi transform.
const CUA_2 = `${TIEN_TO}[data-tv-dot="2"]`;
const KHUNG = 'src/components/lesson-chrome/LessonChrome.module.css';
const TRAN_VAO_MAN_MS = 320;
const TRAN_VAO_MAN_PX = 12;
const TRAN_VAO_MAN_DO = 0.4;
const TRAN_LUI_MS = 120;
const TRAN_THUOC_MS = 420;

const docGoc = (p) => readFileSync(join(GOC, p), 'utf8');
/** Thời lượng đầu tiên trong một shorthand, đã bỏ var() (đường cong của theme). */
function thoiLuongMs(gt) {
  const m = /(?:^|\s)(\d*\.?\d+)(ms|s)(?=\s|$)/.exec(gt.replace(/var\([^)]*\)/g, ''));
  assert.ok(m, `không đọc được thời lượng trong "${gt}"`);
  return m[2] === 's' ? Number(m[1]) * 1000 : Number(m[1]);
}
/** Thân của một @keyframes. */
function khung(tep, ten) {
  const van = boChuThich(docGoc(tep));
  const i = van.indexOf(`@keyframes ${ten} {`);
  assert.ok(i >= 0, `thiếu @keyframes ${ten}`);
  let k = van.indexOf('{', i) + 1;
  const dau = k;
  for (let d = 1; k < van.length && d > 0; k += 1) {
    if (van[k] === '{') d += 1;
    else if (van[k] === '}') d -= 1;
  }
  return van.slice(dau, k - 1);
}
const vaoMan2 = (cuoi) => TAT_ANIM.find((a) => a.tep === KHUNG && a.sel.includes(CUA_2) && a.sel.endsWith(cuoi));

test('đợt 2: vào màn ≤ 320 ms, trượt ≤ 12px, xoay ≤ 0,4°', () => {
  const a = vaoMan2(' .stepEnter');
  assert.ok(a, 'không có hoạt ảnh vào màn sau cổng đợt 2');
  assert.ok(thoiLuongMs(a.gt) <= TRAN_VAO_MAN_MS, `vào màn ${thoiLuongMs(a.gt)} ms > ${TRAN_VAO_MAN_MS}`);
  const kf = khung(KHUNG, a.kf);
  const px = /translateY\(\s*(-?[\d.]+)px/.exec(kf);
  const xoay = /rotate\(\s*(-?[\d.]+)deg/.exec(kf);
  assert.ok(px && Math.abs(Number(px[1])) <= TRAN_VAO_MAN_PX, `trượt ${px?.[1]}px > ${TRAN_VAO_MAN_PX}`);
  assert.ok(xoay && Math.abs(Number(xoay[1])) <= TRAN_VAO_MAN_DO, `xoay ${xoay?.[1]}° > ${TRAN_VAO_MAN_DO}`);
});

test('đợt 2: "Quay lại" chỉ mờ vào ≤ 120 ms, không dịch chuyển, và LessonChrome đặt data-huong', () => {
  const a = vaoMan2(' .stepEnter[data-huong="lui"]');
  assert.ok(a, 'thiếu hoạt ảnh riêng cho đi lùi: lùi mà trượt từ dưới lên thì trông như đi tiếp');
  assert.ok(thoiLuongMs(a.gt) <= TRAN_LUI_MS, `đi lùi ${thoiLuongMs(a.gt)} ms > ${TRAN_LUI_MS}`);
  assert.ok(!/transform|translate|rotate|scale/.test(khung(KHUNG, a.kf)), `keyframe đi lùi (${a.kf}) không được dịch chuyển`);
  const tsx = docGoc('src/components/lesson-chrome/LessonChrome.tsx');
  assert.match(tsx, /data-huong=\{lui \? 'lui' : undefined\}/, 'CSS đi lùi là code chết nếu không ai đặt thuộc tính');
  assert.match(tsx, /setLui\(step < buocTruoc\)/);
});

test('thước đồng: con trượt chỉ chuyển transform ≤ 420 ms, và đứng yên dưới reduced-motion', () => {
  const rules = moiRule(docGoc(KHUNG));
  const cua = (r, cuoi) => r.sels.some((s) => s.includes(CUA_2) && s.endsWith(cuoi));
  const goc = rules.find((r) => r.media === null && cua(r, ' .track::after') && /transition\s*:/.test(r.than));
  assert.ok(goc, 'con trượt không có transition');
  const tr = /transition\s*:\s*([^;]+)/.exec(goc.than)[1].trim();
  assert.match(tr, /^transform\b[^,]*(\([^)]*\))?$/, `con trượt chỉ được chuyển transform, đang là: ${tr}`);
  assert.ok(thoiLuongMs(tr) <= TRAN_THUOC_MS, `con trượt ${thoiLuongMs(tr)} ms > ${TRAN_THUOC_MS}`);
  for (const lop of [' .track::before', ' .track::after']) {
    const tat = rules.some((r) => r.media && /prefers-reduced-motion/.test(r.media) && cua(r, lop) && /transition\s*:\s*none/.test(r.than));
    assert.ok(tat, `${lop} vẫn trượt khi người dùng xin giảm chuyển động`);
  }
});

// ── ĐỢT 2, bài tập (TV-10, #60): phương án vào so le, chòm sao tổng kết ──
const BAI_TAP = 'src/components/lesson-chrome/exercises/exercises.module.css';
const TRAN_BUOC_SO_LE_MS = 60;
const anh2 = (cuoi) => TAT_ANIM.find((a) => a.tep === BAI_TAP && a.sel.includes(CUA_2) && a.sel.endsWith(cuoi));
/** Bước so le (ms) khai trong rule sau cổng của `cuoi`. */
function buocSoLe(cuoi) {
  const r = moiRule(docGoc(BAI_TAP)).find((x) => x.media === null && x.sels.some((s) => s.includes(CUA_2) && s.endsWith(cuoi)) && /animation-delay/.test(x.than));
  assert.ok(r, `${cuoi}: không có animation-delay so le`);
  const m = /animation-delay\s*:\s*calc\(var\(--tv-i, 0\) \* (\d+)ms\)/.exec(r.than);
  assert.ok(m, `${cuoi}: không đọc được bước so le`);
  return Number(m[1]);
}

test('phương án vào so le: một lần, backwards, bước ≤ 60 ms, tối đa 6 bậc (Mcq.tsx kẹp)', () => {
  const a = anh2(' .optionCard');
  assert.ok(a && !a.voHan, 'không có hoạt ảnh vào so le trên .optionCard sau cổng đợt 2');
  assert.match(a.gt, /\bbackwards\b/);
  assert.ok(buocSoLe(' .optionCard') <= TRAN_BUOC_SO_LE_MS);
  const kep = /'--tv-i': Math\.min\(thuTu, (\d+)\)/.exec(docGoc('src/components/lesson-chrome/exercises/Mcq.tsx'));
  assert.ok(kep && Number(kep[1]) <= 5, `Mcq.tsx phải kẹp chỉ số so le ≤ 5 (6 bậc), đang là ${kep?.[1]}`);
});

test('chòm sao tổng kết: lofi ẩn hẳn, nét nối vẽ MỘT lần bằng scaleX, sao so le ≤ 60 ms, tối đa 24 sao, aria-hidden', () => {
  const goc = moiRule(docGoc(BAI_TAP)).find((r) => r.media === null && r.sels.includes('.recapChom'));
  assert.ok(goc && /display\s*:\s*none/.test(goc.than), 'lofi và theme-cổng-tắt phải ẩn hẳn dải sao');
  const noi = anh2(' .recapChomNoi');
  assert.ok(noi && !noi.voHan, 'nét nối phải chạy MỘT lần');
  assert.match(khung(BAI_TAP, noi.kf), /transform\s*:\s*scaleX\(\s*0\s*\)/, 'nét nối phải vẽ bằng scaleX (không width, không stroke-dashoffset)');
  const sao = anh2(' .recapSao');
  assert.ok(sao && !sao.voHan);
  assert.match(sao.gt, /\bbackwards\b/);
  assert.ok(buocSoLe(' .recapSao') <= TRAN_BUOC_SO_LE_MS);
  const tsx = docGoc('src/components/lesson-chrome/exercises/Recap.tsx');
  const kep = /Math\.min\(soSao, (\d+)\)/.exec(tsx);
  assert.ok(kep && Number(kep[1]) <= 24, `Recap.tsx phải kẹp số sao ≤ 24, đang là ${kep?.[1]}`);
  assert.match(tsx, /className=\{styles\.recapChom\} aria-hidden="true"/);
  const goi = docGoc('src/components/python-studio/screens/RecapScreen.tsx').match(/soSao=\{screens\.length - 1\}/g) ?? [];
  assert.equal(goi.length, 2, 'cả hai nhánh của màn tổng kết phải truyền số màn: thiếu là dải sao không bao giờ hiện');
});
