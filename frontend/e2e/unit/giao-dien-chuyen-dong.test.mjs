import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const BUDGET_VO_HAN = 12;
const BUDGET_DIEN_THOAI = 4;

const TIEN_TO = 'html[data-theme="thien-van"]';
const TAT = /animation\s*:\s*none|animation-duration\s*:\s*0(?:\.0*1)?m?s|animation-play-state\s*:\s*paused|display\s*:\s*none/;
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

function tatTrong(tep, dk) {
  const ra = new Set();
  for (const r of moiRule(readFileSync(join(GOC, tep), 'utf8'))) {
    if (!r.media || !dk.test(r.media) || !TAT.test(r.than)) continue;
    for (const s of r.sels) ra.add(s);
  }
  return ra;
}

const LA_NONE = /^none\b/;
const TAT_ANIM = hoatAnhTheme().filter((a) => (a.media === null || !/prefers-reduced-motion/.test(a.media)) && !LA_NONE.test(a.gt));
const VO_HAN = TAT_ANIM.filter((a) => a.voHan);

test('chuyển động theme: phép đọc tìm được hoạt ảnh, và theme CÓ chuyển động (lời hứa với chủ dự án)', () => {
  assert.ok(moiCss().length >= 10, 'phép duyệt tìm ít hơn 10 tệp .css: bộ đọc hỏng');
  assert.deepEqual(['none', 'none !important', 'nonestop 1s ease'].map((g) => LA_NONE.test(g)), [true, true, false], 'bộ lọc `animation: none` hỏng');
  const vaoMan = TAT_ANIM.filter((a) => /\.stepEnter$/.test(a.sel) && !a.voHan);
  assert.ok(vaoMan.length >= 1, 'theme không có chuyển động VÀO MÀN — lofi có (`stepIn`), theme chiêm tinh phải có bản của nó');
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

const CUA_2 = `${TIEN_TO}[data-tv-dot="2"]`;
const KHUNG = 'src/components/lesson-chrome/LessonChrome.module.css';
const TRAN_VAO_MAN_MS = 320;
const TRAN_VAO_MAN_PX = 12;
const TRAN_VAO_MAN_DO = 0.4;
const TRAN_LUI_MS = 120;
const TRAN_THUOC_MS = 420;

const docGoc = (p) => readFileSync(join(GOC, p), 'utf8');
function thoiLuongMs(gt) {
  const m = /(?:^|\s)(\d*\.?\d+)(ms|s)(?=\s|$)/.exec(gt.replace(/var\([^)]*\)/g, ''));
  assert.ok(m, `không đọc được thời lượng trong "${gt}"`);
  return m[2] === 's' ? Number(m[1]) * 1000 : Number(m[1]);
}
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

const BAI_TAP = 'src/components/lesson-chrome/exercises/exercises.module.css';
const TRAN_BUOC_SO_LE_MS = 60;
const anh2 = (cuoi) => TAT_ANIM.find((a) => a.tep === BAI_TAP && a.sel.includes(CUA_2) && a.sel.endsWith(cuoi));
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
