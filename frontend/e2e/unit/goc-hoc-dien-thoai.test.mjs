// Góc học và quyển sách bài học trên ĐIỆN THOẠI (dọc lẫn xoay ngang) và MÁY TÍNH BẢNG.
//
// VÌ SAO CÓ CỔNG NÀY. Đo 30/11/2026 bằng Playwright, giả lập thiết bị thật
// (isMobile, hasTouch, DPR 2–3) ở 844×390 · 667×375 · 390×844 · 360×740 ·
// 768×1024 · 820×1180 · 1024×768 · 1180×820:
//
//   | chỗ                                  | khổ               | trước              | sau             |
//   |--------------------------------------|-------------------|--------------------|-----------------|
//   | thân trang /lesson (.pageBodyFlow)   | 844×390           | 11–33px cho 365px  | 365/365         |
//   | bảng trong trang (.bookTableWrap)    | MỌI khổ, cả 1440  | 2px cho 118px      | 120/118         |
//   | "Câu trước/Câu tiếp theo" (Ôn tập)   | 844×390 · 360×740 | y = 770 / màn 740  | dính đáy, thấy  |
//   | hoạt ảnh chạy NGOÀI màn (trang chủ)  | 390×844           | 77/100             | (xem ca dưới)   |
//   | ô gõ dưới 16px (iOS phóng to trang)  | 1024×768          | 13,5px             | 16px            |
//
// GIỚI HẠN PHẢI NÓI RA: cổng này đọc CSS/JS TĨNH. Nó chứng minh luật đã khai và
// các nơi cùng một ngưỡng còn khớp nhau; nó KHÔNG chứng minh layout đúng — số
// trong bảng trên là của Chrome giả lập, không của cổng này.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'components', 'goc-hoc');
const doc = (f) => readFileSync(join(GOC, f), 'utf8').replace(/\r\n/g, '\n');
const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const SCENE = boChuThich(doc('scene.css'));
const SACH = boChuThich(doc('lofi-workspace.module.css'));
const ENGINE = doc('engine.js');

/**
 * Mọi luật của một tệp CSS, phẳng: { media, sel: [selector…], than }.
 * `media` là điều kiện @media BAO NGOÀI (chuẩn hoá khoảng trắng), '' nếu không có.
 * Đếm ngoặc chứ không dùng regex lồng — regex mơ hồ là cổng hỏng theo cả hai chiều.
 */
function luat(css) {
  const ra = [];
  const chay = (doan, media) => {
    let i = 0;
    while (i < doan.length) {
      const mo = doan.indexOf('{', i);
      if (mo < 0) break;
      const dau = doan.slice(i, mo).trim();
      let sau = 1, j = mo + 1;
      for (; j < doan.length && sau; j++) { if (doan[j] === '{') sau++; else if (doan[j] === '}') sau--; }
      const than = doan.slice(mo + 1, j - 1);
      if (dau.startsWith('@media')) chay(than, dau.replace(/^@media\s*/, '').replace(/\s+/g, ' '));
      else if (!dau.startsWith('@')) ra.push({ media, sel: tachSel(dau), than });
      i = j;
    }
  };
  chay(css, '');
  return ra;
}
/**
 * Tách danh sách selector theo dấu phẩy NGOÀI ngoặc: `:where(.a, .b) .x` là MỘT
 * selector. Bản đầu tách mọi dấu phẩy, nên luật `:where(.embeddedStage,
 * .stageContainer) .openBookCover` thành hai mảnh vô nghĩa và hai ca ĐỎ dù CSS đúng.
 */
function tachSel(s) {
  const ra = [];
  let sau = 0;
  let dau = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') sau++;
    else if (s[i] === ')') sau--;
    else if (s[i] === ',' && sau === 0) { ra.push(s.slice(dau, i)); dau = i + 1; }
  }
  ra.push(s.slice(dau));
  return ra.map((x) => x.trim().replace(/\s+/g, ' '));
}
const L_SCENE = luat(SCENE);
const L_SACH = luat(SACH);
const CHROME_THO = boChuThich(readFileSync(join(GOC, '..', 'ui', 'lofi-room-chrome.module.css'), 'utf8').replace(/\r\n/g, '\n'));
const L_CHROME = luat(CHROME_THO);
/** Thân các luật có selector `sel` trong khối @media có điều kiện thoả `media` (hàm/regex/chuỗi ''). */
const tim = (ds, sel, media = '') => ds.filter((r) => r.sel.includes(sel) && (typeof media === 'function' ? media(r.media) : media instanceof RegExp ? media.test(r.media) : r.media === media)).map((r) => r.than);
const NGANG = /\(orientation: ?landscape\) and \(max-height: ?500px\)/;
const COARSE = /^\(pointer: ?coarse\)$/;

test('phép bóc luật còn đọc được — rỗng thì mọi ca dưới đây xanh mà không chứng minh gì', () => {
  assert.ok(L_SCENE.length > 400, `scene.css chỉ bóc được ${L_SCENE.length} luật`);
  assert.ok(L_SACH.length > 200, `lofi-workspace.module.css chỉ bóc được ${L_SACH.length} luật`);
});

test('hoạt ảnh ngoài màn: engine GẮN lớp `khuat` và scene.css DỪNG đúng ba nhóm ấy', () => {
  // Hai nửa phải đi cùng nhau. Nhánh này từng có nửa engine (port từ main cde5b81)
  // mà thiếu nửa CSS: observer đổi tên lớp, không dừng gì — đo 77/100 hoạt ảnh vẫn
  // chạy ngoài màn ở 390×844.
  const m = /querySelectorAll\('([^']+)'\)\.forEach\(el => ngoaiMan\.observe\(el\)\)/.exec(ENGINE);
  assert.ok(m, 'engine.js không còn IntersectionObserver `ngoaiMan` gắn lớp cho phần tử ngoài màn');
  assert.match(ENGINE, /classList\.toggle\('khuat', !d\.isIntersecting\)/, 'engine.js không còn bật/tắt lớp `khuat` theo isIntersecting');
  const nhom = m[1].split(',').map((s) => s.trim());
  for (const n of nhom) {
    const dung = tim(L_SCENE, `${n}.khuat`).some((t) => /animation-play-state\s*:\s*paused/.test(t));
    assert.ok(dung, `scene.css không dừng \`${n}.khuat\` — engine theo dõi "${n}" nhưng lớp \`khuat\` không làm gì`);
  }
});

test('điện thoại xoay ngang: CÙNG một ngưỡng ở engine.js, scene.css và quyển sách', () => {
  // engine chọn bố cục "phòng trái, cột phải" khi W > H && H ≤ 500; CSS phải đổi
  // theo đúng lúc ấy, lệch một bên là cột phải nằm đè lên tấm đáy của bố cục dọc.
  const m = /L\.ngang = W > H && H <= (\d+);/.exec(ENGINE);
  assert.ok(m, 'engine.js không còn `L.ngang = W > H && H <= N`');
  const nguong = m[1];
  const re = new RegExp(`\\(orientation: ?landscape\\) and \\(max-height: ?${nguong}px\\)`);
  assert.ok(L_SCENE.some((r) => re.test(r.media) && r.sel.includes('#side')), `scene.css không có khối xoay ngang ${nguong}px cho #side`);
  assert.ok(L_SACH.some((r) => re.test(r.media)), `lofi-workspace.module.css không có khối xoay ngang ${nguong}px`);
});

test('xoay ngang: #side là CỘT PHẢI, không còn là tấm đáy 52% đè lên phòng', () => {
  const t = tim(L_SCENE, '#side', (m) => NGANG.test(m)).join(';');
  assert.match(t, /top\s*:/, '#side xoay ngang không đặt lại `top` — vẫn neo đáy như điện thoại dọc');
  assert.match(t, /width\s*:\s*var\(--side\)/, '#side xoay ngang không rộng theo --side (engine đặt 260–320px)');
  assert.match(t, /max-height\s*:\s*none/, '#side xoay ngang còn trần 52% của tấm đáy (đo: 223px ở 667×375)');
});

test('ba khối đầu của cột phải không co ở MỌI khổ — thẻ "Bắt đầu học" từng còn 34px', () => {
  const t = tim(L_SCENE, '#side>.hero').join(';');
  assert.match(t, /flex-shrink\s*:\s*0/, '`#side>.hero` không khai flex-shrink:0 ngoài khối @media: ở 844×390 và 1024×768 thẻ bị bóp, nút ▶ mất');
});

test('bảng và khối mã trong trang sách KHÔNG co — ở mọi khổ, cả máy tính', () => {
  for (const s of ['.pageBodyFlow > .bookTableWrap', '.pageBodyFlow > .bookCodeBox', '.pageBodyFlow > .bookMcqCodeBox']) {
    const t = tim(L_SACH, s).join(';');
    assert.match(t, /flex-shrink\s*:\s*0/, `\`${s}\` không khai flex-shrink:0 (ngoài @media): overflow-x:auto làm cỡ tối thiểu về 0 và bảng còn 2px`);
  }
});

test('hai sân khấu CUỘN thay vì CẮT, và đo theo vùng thật (cqh) thay vì 100vh', () => {
  for (const s of ['.embeddedStage', '.stageContainer']) {
    const t = tim(L_SACH, s).join(';');
    assert.match(t, /overflow-y\s*:\s*auto/, `\`${s}\` không cuộn được — phần tràn (nút "Câu tiếp theo") mất hẳn`);
    assert.match(t, /container-type\s*:\s*size/, `\`${s}\` không phải container: 100cqh bên trong sẽ đo theo cửa sổ`);
  }
  const bia = tim(L_SACH, ':where(.embeddedStage, .stageContainer) .openBookCover').join(';');
  assert.match(bia, /100cqh/, 'bìa sách trong sân khấu không còn tính theo 100cqh');
  assert.doesNotMatch(bia, /100vh/, 'bìa sách trong sân khấu lại tính theo 100vh — vh không trừ thanh trên, nên đáy bị cắt');
  const con = tim(L_SACH, '.stageContainer > *').join(';');
  assert.match(con, /margin-block\s*:\s*auto/, 'con của sân khấu không căn giữa AN TOÀN: align-items:center chia phần tràn ra hai mép, nửa trên mất');
});

test('một cột (dọc ≤ 900px) và xoay ngang: quyển sách cao theo nội dung, thanh trang DÍNH ĐÁY', () => {
  const laKhoi = (m) => /max-width: ?900px\) and \(orientation: ?portrait\)/.test(m) && NGANG.test(m);
  const W = ':where(.embeddedStage, .stageContainer) ';
  assert.match(tim(L_SACH, W + '.openBookCover', laKhoi).join(';'), /height\s*:\s*auto/, 'bìa sách còn cao cố định: mỗi trang chỉ còn 11–33px ở 844×390');
  assert.match(tim(L_SACH, W + '.pageBodyFlow', laKhoi).join(';'), /overflow\s*:\s*visible/, 'thân trang còn tự cuộn bên trong: cuộn trong cuộn');
  assert.match(tim(L_SACH, W + '.bookBottomNav', laKhoi).join(';'), /position\s*:\s*sticky/, 'thanh "Trang trước/Trang sau" không dính đáy: phải cuộn hết quyển mới thấy');
});

test('cảm ứng: ô gõ 16px (dưới 16px iOS phóng to cả trang) và đích bấm 44px', () => {
  const coS = (sel, re) => tim(L_SCENE, sel, (m) => COARSE.test(m)).some((t) => re.test(t));
  const coB = (sel, re) => tim(L_SACH, sel, (m) => COARSE.test(m)).some((t) => re.test(t));
  for (const s of ['#hint input', '.lf-search', '.namebox input']) assert.ok(coS(s, /font-size\s*:\s*16px/), `\`${s}\` không 16px khi cảm ứng`);
  for (const s of ['.bookLessonSelect', '.bookPracticeTextarea']) assert.ok(coB(s, /font-size\s*:\s*16px/), `\`${s}\` không 16px khi cảm ứng`);
  for (const s of ['.tab', '.btn', '.lf-search']) assert.ok(coS(s, /height\s*:\s*44px/), `\`${s}\` không cao 44px khi cảm ứng`);
  for (const s of ['.bookNavPrevBtn', '.bookNavNextBtn', '.bookLessonSelect', '.topBack']) assert.ok(coB(s, /min-height\s*:\s*44px/), `\`${s}\` không cao tối thiểu 44px khi cảm ứng`);
});

test('cảm ứng: phương án trắc nghiệm và nút "Chạy thử ở Bàn thí nghiệm" ≥ 44px', () => {
  // Đo 30/11/2026: phương án 37px, nút chạy thử 188×30.
  for (const s of ['.paperOptBtn', '.bookSecondaryBtn']) {
    const ok = tim(L_SACH, s, (m) => COARSE.test(m)).some((t) => /min-height\s*:\s*44px/.test(t));
    assert.ok(ok, `\`${s}\` không cao tối thiểu 44px khi cảm ứng`);
  }
});

test('máy tính bảng ngang (cảm ứng) cũng thôi cuộn-trong-trang', () => {
  // 1024×768: hai cột, thân trang giấu tới 463px sau một thanh cuộn mảnh (db_design bài 1).
  const W = ':where(.embeddedStage, .stageContainer) ';
  const coKhoi = L_SACH.some((r) => r.sel.includes(W + '.pageBodyFlow') && /\(pointer: ?coarse\)/.test(r.media) && /overflow\s*:\s*visible/.test(r.than));
  assert.ok(coKhoi, 'khối "bìa cao theo nội dung" không áp cho (pointer: coarse) — máy tính bảng ngang còn cuộn trong từng trang');
});

test('/bookshelf: thanh trên 44px khi cảm ứng, và :hover chỉ sống sau @media (hover: hover)', () => {
  for (const s of ['.topBack', '.topTab']) {
    const ok = tim(L_CHROME, s, (m) => COARSE.test(m)).some((t) => /min-height\s*:\s*44px/.test(t));
    assert.ok(ok, `lofi-room-chrome: \`${s}\` không cao tối thiểu 44px khi cảm ứng (đo: tab 30–32px, "Góc học" 36–40px)`);
  }
  const hoTran = L_CHROME.filter((r) => r.sel.some((s) => s.includes(':hover')) && !/\(hover: ?hover\)/.test(r.media));
  assert.equal(hoTran.length, 0, `lofi-room-chrome có :hover ngoài @media (hover: hover) — trên cảm ứng nó KẸT sau cú chạm: ${hoTran.map((r) => r.sel.join(', ')).join(' | ')}`);
  assert.ok(L_CHROME.some((r) => r.sel.some((s) => s.includes(':hover'))), 'phép bóc không thấy :hover nào — ca trên xanh vì không đọc được gì');
});

test('khoá KHÔNG tồn tại (enroll 404) không bị báo là "chưa ghi danh… bấm Thử lại"', async () => {
  const { loadLessonContentWithAutoEnroll, isCourseMissing } = await import('../../src/lib/lofi-lesson-loader.ts');
  const tl = (status, body = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const id = `khoa_thu_${Date.now()}`;
  let coKhoa = false;
  const fetcher = async (path, init) => {
    if (path.endsWith('/enroll') && init && init.method === 'POST') return coKhoa ? tl(200, { ok: true }) : tl(404, { message: 'Course not found' });
    if (path.endsWith('/content')) return coKhoa ? tl(200, { lesson: { contentJson: { x: 1 } } }) : tl(403);
    return tl(500);
  };
  const r = await loadLessonContentWithAutoEnroll(id, 1, fetcher);
  assert.equal(r.ok, false);
  assert.equal(r.kind, 'course_missing', `kind = ${r.kind}: 403 sau khi enroll 404 bị đọc là chưa ghi danh`);
  assert.equal(r.status, 404);
  assert.match(r.message, /không giúp được/);
  assert.ok(isCourseMissing(id));
  // Nạp dữ liệu xong thì hết báo sai: ghi danh thành công xoá khoá khỏi danh sách.
  coKhoa = true;
  const r2 = await loadLessonContentWithAutoEnroll(id, 1, fetcher);
  assert.equal(r2.ok, true, 'khoá đã có mà vẫn báo lỗi');
  assert.equal(isCourseMissing(id), false);
  // Một 403 thường (enroll trả 403 chứ không 404) vẫn là "chưa ghi danh".
  const r3 = await loadLessonContentWithAutoEnroll(`${id}_b`, 1, async (p) => (p.endsWith('/content') ? tl(403) : tl(403)));
  assert.equal(r3.kind, 'forbidden');
});

test('màn lỗi "khoá không tồn tại" không mời bấm Thử lại', () => {
  const src = readFileSync(join(GOC, 'LofiWorkspace.tsx'), 'utf8');
  assert.match(src, /case 'course_missing':\s*return '/, 'errorHeadingFor thiếu tiêu đề cho course_missing');
  assert.match(src, /lessonError\.kind !== 'course_missing' && \(\s*<button/, 'nút "↻ Thử lại" vẫn hiện khi khoá không tồn tại — câu báo lỗi nói Thử lại không giúp được');
});

test('điện thoại: hàng tab Hồ sơ/Xếp hạng/Diễn đàn nằm TRÊN vùng cuộn — cuộn rồi vẫn chạm được', () => {
  // Đo 30/11/2026: cuộn diễn đàn 254px thì .lf-hero-banner (relative, overflow:hidden)
  // nằm ở 48–195px dưới hàng tab 150–194px; bị cắt nên không thấy, nhưng Chrome vẫn
  // dò chạm trúng nó — chạm "Hồ sơ" không làm gì ở 390, 768 và 1180.
  const t = tim(L_SCENE, '.phone .hd').join(';');
  assert.match(t, /position\s*:\s*relative/, '`.phone .hd` không định vị: z-index không có tác dụng');
  const z = /z-index\s*:\s*(\d+)/.exec(t);
  assert.ok(z && +z[1] >= 1, '`.phone .hd` không có z-index ≥ 1 — băng diễn đàn đã cuộn lên sẽ lại nuốt cú chạm vào tab');
});

test('máy tính bảng ngang: hàng pill không thò nút "Tùy chỉnh khung cảnh" ra mép phải', () => {
  // Nút tròn 44px khi cảm ứng ⇒ hàng pill 354px trong cột 320px; #demoBtn ở x = 1157–1201
  // trên màn 1180. Pill XP bỏ khi cảm ứng (như điện thoại).
  const an = tim(L_SCENE, '#side .pills .pill.xpp', (m) => COARSE.test(m)).some((x) => /display\s*:\s*none/.test(x));
  assert.ok(an, 'khối cảm ứng không ẩn pill XP — hàng pill lại dài hơn cột phải 34px');
});
