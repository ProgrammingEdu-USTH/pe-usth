/**
 * Giao diện "Đài thiên văn" của Tủ sách và trang từng khoá, và lớp "phòng đêm" dùng chung của các trang vỏ lofi.
 *
 * Canh: (1) CỔNG — mọi luật mở bằng cổng đợt 2 VÀ chỉ khớp khi đang đứng ở màn đã thiết kế; (2) ĐƯỜNG TỚI — tệp
 * được nạp, hai khung màn khai bề mặt, các móc `data-*` có thật trong mã; (3) không biến nào gõ sai tên (ghi đè
 * một biến không ai đọc là code chết); (4) khoá nào cũng có màu riêng và chữ đạt tương phản.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');

const TEP = doc('public/static/css/bookshelf-thien-van.css');
const NEN = doc('public/static/css/bookshelf-tokens.css');
// `[data-tu-sach]` chứ không chỉ "có một bề mặt": React giữ stylesheet này trong <head> sau khi rời Tủ sách.
const CONG = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface="2"][data-tu-sach])';
const RULE = moiRule(TEP);
// Lớp dùng chung: LofiDarkPageShell nạp nó cho mọi trang vỏ lofi, nhưng chỉ màn khai `data-phong-dem` mới đổi.
const PHONG = doc('public/static/css/phong-thien-van.css');
const CONG_PHONG = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface="2"][data-phong-dem])';

const khaiBao = (than) => Object.fromEntries([...than.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
/** Gộp khai báo của mọi rule ngoài @media mang đúng selector. */
const khoi = (css, sel) =>
  Object.assign({}, ...moiRule(css).filter((r) => r.media === null && r.sels.includes(sel)).map((r) => khaiBao(r.than)));
const KHOA = [...NEN.matchAll(/^\[data-course="([\w-]+)"\] \{/gm)].map((m) => m[1]);

test('mọi luật mở bằng cổng đợt 2 và chỉ khớp khi đang đứng ở Tủ sách', () => {
  assert.ok(RULE.length >= 10, `chỉ đọc được ${RULE.length} luật`);
  const lot = RULE.flatMap((r) => r.sels).filter((s) => s !== CONG && !s.startsWith(`${CONG} `));
  assert.deepEqual(lot, [], 'luật lọt khỏi cổng: người dùng lofi hoặc màn khác sẽ đổi');
  const mang = readdirSync(`${GOC}src`, { recursive: true })
    .map((p) => String(p).replace(/\\/g, '/'))
    .filter((p) => p.endsWith('.tsx') && /\sdata-tu-sach=""/.test(doc(`src/${p}`)))
    .sort();
  assert.deepEqual(
    mang,
    ['components/bookshelf/BookshelfHubView.tsx', 'components/bookshelf/BookshelfShell.tsx'],
    'dấu data-tu-sach chỉ được đặt ở hai khung màn của Tủ sách',
  );
});

test('phòng đêm: luật sau cổng có [data-phong-dem], vỏ trang lofi nạp tệp, không biến nào khai ở hai nơi', () => {
  const rule = moiRule(PHONG);
  assert.ok(rule.length >= 3, `chỉ đọc được ${rule.length} luật`);
  const lot = rule.flatMap((r) => r.sels).filter((s) => s !== CONG_PHONG && !s.startsWith(`${CONG_PHONG} `));
  assert.deepEqual(lot, [], 'luật lọt khỏi cổng: đăng nhập, đăng ký hay phòng lofi sẽ đổi');
  assert.match(doc('src/components/ui/LofiDarkPageShell.tsx'), /const TOKENS = \[[^\]]*'\/static\/css\/phong-thien-van\.css'\];/);
  const hang = /'phong-thien-van\.css': (\d+),/.exec(doc('src/components/PageStyles.tsx'));
  assert.ok(hang && +hang[1] > 30, 'phòng đêm phải nạp sau bookshelf-tokens.css (hạng mặc định 30)');
  for (const tep of ['BookshelfShell.tsx', 'BookshelfHubView.tsx']) {
    assert.match(doc(`src/components/bookshelf/${tep}`), /data-tu-sach=""\s+data-phong-dem=""/, `${tep} không khai phòng đêm`);
  }
  // Cùng đặc hiệu, cùng hạng: một biến khai ở cả hai tệp là thứ tự nạp quyết định ai thắng.
  const chung = Object.keys(khoi(PHONG, CONG_PHONG));
  assert.ok(chung.length >= 20, `khối phòng đêm chỉ có ${chung.length} biến`);
  assert.deepEqual(chung.filter((t) => t in khoi(TEP, CONG)), []);
  const co = new Set([...NEN.matchAll(/(--bs-[\w-]+)\s*:/g)].map((m) => m[1]));
  assert.deepEqual(chung.filter((t) => t.startsWith('--bs-') && !co.has(t)), [], 'biến --bs-* không ai khai ở bảng gốc');
  const nen = rule.find((r) => r.sels.includes(`${CONG_PHONG} [data-nen-phong]`));
  assert.match(nen?.than ?? '', /url\('\/dai-thien-van\/phong-mo\.webp'\)/);
  assert.ok(existsSync(`${GOC}public/dai-thien-van/phong-mo.webp`));
});

test('đường tới: tệp được nạp sau bảng token, hai khung màn khai bề mặt, các móc data-* có thật', () => {
  for (const trang of ['src/app/bookshelf/page.tsx', 'src/app/bookshelf/[courseSlug]/page.tsx']) {
    const s = doc(trang);
    assert.match(s, /'\/static\/css\/bookshelf-thien-van\.css'/, `${trang} không nạp lớp theme`);
    assert.match(s, /<LofiDarkPageShell css=\{CSS_THIEN_VAN\}>/, `${trang} không đưa tệp cho khung trang`);
  }
  assert.match(doc('src/components/ui/LofiDarkPageShell.tsx'), /hrefs=\{\[\.\.\.TOKENS, \.\.\.css\]\}/);
  const hang = /'bookshelf-thien-van\.css': (\d+),/.exec(doc('src/components/PageStyles.tsx'));
  assert.ok(hang && +hang[1] > 30, 'lớp theme phải nạp sau bookshelf-tokens.css (hạng mặc định 30)');
  for (const tep of ['BookshelfShell.tsx', 'BookshelfHubView.tsx']) {
    const s = doc(`src/components/bookshelf/${tep}`);
    assert.match(s, /data-tv-surface="2"\s+data-tu-sach=""/, `${tep} thiếu bề mặt của Tủ sách`);
    assert.match(s, /import '@\/components\/dai-thien-van\/phong-chu\.css';/, `${tep} không nạp phông`);
  }
  assert.match(doc('src/components/ui/LofiRoomChrome.tsx'), /data-nen-phong=""/);
  // Luật của bìa bám các móc data-* và thứ tự "tên khoá rồi tới số bài": đổi BookCoverArt là phải sửa selector.
  const bia = doc('src/components/bookshelf/BookCoverArt.tsx');
  assert.match(bia, /<span className=\{styles\.cover\} data-bia=\{slug\}>/);
  assert.match(bia, /<span className=\{styles\.photo\} data-bia-anh="">/);
  assert.match(bia, /<span className=\{styles\.face\} data-bia-mat="">\s*<span className=\{styles\.faceText\} data-bia-chu="">/);
  assert.match(bia, /<strong className=\{styles\.coverName\}>[^\n]*\n\s*<span className=\{styles\.coverFacts\}>/);
  assert.match(
    doc('src/components/bookshelf/CoverDrawing.tsx').split('export function GoldPieces')[1] ?? '',
    /return \(\s*<svg /,
    'theme ẩn lớp dát vàng của lofi bằng `[data-bia] > svg`',
  );
  assert.equal([...doc('src/components/bookshelf/SceneImage.tsx').matchAll(/<(?:div|picture) [^>]*data-canh=/g)].length, 2, 'cảnh kệ và mặt bàn');
  assert.match(bia, /className=\{styles\.shadow\} data-bia-anh=""/, 'bóng của cuốn sách lofi sẽ nằm lại dưới bìa của theme');
  assert.match(doc('src/components/bookshelf/BookSpreads.tsx'), /data-mo=""/);
  // Tấm bìa đang lật dựng từ chính BookCoverArt nên theo luật [data-bia]; vẽ riêng là nó hiện tranh lofi giữa theme.
  assert.match(doc('src/components/bookshelf/BookLid.tsx'), /<BookCoverArt/);
  assert.match(doc('src/components/bookshelf/BookCoverStage.tsx'), /<span data-dat-vang="">/);
  const tu = doc('src/components/bookshelf/BookshelfCabinet.tsx');
  assert.match(tu, /className=\{styles\.bookLink\}\s+data-sach=""/);
  assert.equal([...tu.matchAll(/<span className=\{styles\.board\} data-ke="" aria-hidden="true" \/>/g)].length, 2);
  // Cuốn đang bay nằm ở layout, NGOÀI [data-tu-sach]: vì thế luật của bìa không được đòi tổ tiên đó.
  assert.match(doc('src/app/bookshelf/layout.tsx'), /<BookStage [^>]*>\{children\}<\/BookStage>/);
  const san = doc('src/components/bookshelf/BookStage.tsx');
  assert.match(san, /\{children\}\s*<\/div>\s*<div className=\{styles\.layer\}[\s\S]*?<BookCoverArt/);
  assert.doesNotMatch(san, /data-tu-sach/);
  assert.ok(
    RULE.some((r) => r.media === null && r.sels.includes(`${CONG} [data-bia-chu]`) && /color: #FFF8EA;/.test(r.than)),
    'mất luật chữ trên bìa',
  );
  // Theme không dát vàng theo chặng, nên không được hứa điều đó bên cạnh bìa.
  assert.match(than(`${CONG} [data-dat-vang]`), /display: none;/);
  const anh = [...boChuThich(TEP).matchAll(/url\('(\/[^']+)'\)/g)].map((m) => m[1]);
  assert.equal(anh.length, 4, 'bốn bìa khoá');
  for (const a of anh) assert.ok(existsSync(`${GOC}public${a}`), `${a} không có trên đĩa`);
});

test('không ghi đè biến --bs-* nào mà bảng gốc không khai', () => {
  const co = new Set([...NEN.matchAll(/(--bs-[\w-]+)\s*:/g)].map((m) => m[1]));
  const la = [...boChuThich(TEP).matchAll(/(--bs-[\w-]+)\s*:/g)].map((m) => m[1]).filter((t) => !co.has(t));
  assert.deepEqual(la, []);
});

// ── tương phản ──────────────────────────────────────────────────────────────
const tuyen = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const sang = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * tuyen((n >> 16) & 255) + 0.7152 * tuyen((n >> 8) & 255) + 0.0722 * tuyen(n & 255);
};
const tuongPhan = (a, b) => (Math.max(sang(a), sang(b)) + 0.05) / (Math.min(sang(a), sang(b)) + 0.05);
/** Lớp phủ `rgba()` đặt trên nền đặc, trả về hex để đo như một màu đặc. */
const phu = (lop, nen) => {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(lop);
  assert.ok(m, `không đọc được lớp phủ ${lop}`);
  const n = parseInt(nen.slice(1), 16);
  const kenh = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return `#${kenh.map((k, i) => Math.round(+m[i + 1] * +m[4] + k * (1 - +m[4])).toString(16).padStart(2, '0')).join('')}`;
};

test('khoá nào cũng có màu riêng, chữ trên bìa, giấy và nút đều đạt AA', () => {
  assert.ok(KHOA.length >= 4, `bảng gốc chỉ thấy ${KHOA.length} khoá`);
  const goc = { ...khoi(NEN, ':root'), ...khoi(PHONG, CONG_PHONG), ...khoi(TEP, CONG) };
  const bia = new Set();
  for (const khoa of KHOA) {
    const rieng = khoi(TEP, `${CONG} [data-course="${khoa}"]`);
    assert.ok(rieng['--bs-cover'], `khoá ${khoa} chưa có màu bìa trong theme`);
    bia.add(rieng['--bs-cover']);
    const t = { ...goc, ...khoi(NEN, `[data-course="${khoa}"]`), ...khoi(TEP, `${CONG} [data-course]`), ...rieng };
    const CAP = [
      ['--bs-ink', '--bs-cover'], ['--bs-ink', '--bs-cover-deep'],
      ['--bs-ink-soft', '--bs-cover'], ['--bs-ink-soft', '--bs-cover-deep'],
      ['--bs-primary-text', '--bs-paper'], ['--bs-primary-text', '--bs-paper-card'],
      ['--bs-cta-ink', '--bs-cta-bg'], ['--bs-cta-alt-ink', '--bs-cta-alt-bg'],
    ];
    const CHUNG = [
      ['--bs-paper-ink', '--bs-paper'], ['--bs-paper-ink', '--bs-paper-card'], ['--bs-paper-mute', '--bs-paper'],
      ['--bs-paper-mute', '--bs-paper-card'], ['--bs-paper-ink', '--bs-paper-border'], ['--bs-ok', '--bs-paper'],
      ['--bs-ok-ink', '--bs-ok'], ['--bs-sticky-ink', '--bs-sticky-bg'], ['--bs-ink', '--bs-bg'],
      // Kệ bìa quay mặt (1dc33e0a) bỏ gáy sách và ô gỗ: nhãn "Sắp ra mắt" nay nằm thẳng trên nền phòng.
      ['--bs-ink-muted', '--bs-bg'], ['--bs-wood-label', '--bs-bg'], ['--bs-tab-active-ink', '--bs-tab-active-bg'],
      ['--bs-extras-fg', '--bs-extras-bg'], ['--bs-extras-soft', '--bs-extras-bg'], ['--bs-sticky-ink', '--bs-code-amber'],
    ];
    for (const [chu, nen] of [...CAP, ...CHUNG]) {
      assert.ok(t[chu]?.startsWith('#') && t[nen]?.startsWith('#'), `${khoa}: ${chu} hoặc ${nen} không phải màu đặc`);
      const r = tuongPhan(t[chu], t[nen]);
      assert.ok(r >= 4.5, `${khoa}: ${chu} trên ${nen} = ${r.toFixed(2)}`);
    }
    // Chữ nằm trên một LỚP PHỦ: nhãn "Đã xong" trên giấy, nút "Mở sách" trên kệ.
    for (const [chu, lop, duoi] of [['--bs-ok', '--bs-ok-soft', '--bs-paper-card'], ['--bs-code-amber', '--bs-surface', '--bs-bg']]) {
      const r = tuongPhan(t[chu], phu(t[lop], t[duoi]));
      assert.ok(r >= 4.5, `${khoa}: ${chu} trên ${lop} phủ ${duoi} = ${r.toFixed(2)}`);
    }
  }
  assert.equal(bia.size, KHOA.length, 'hai khoá trùng màu bìa');
});

// ── bìa và kệ trên /bookshelf ───────────────────────────────────────────────
/** Khoá của `data-bia` → tên tệp tranh. Bốn khoá phải trùng danh sách khoá của bảng token. */
const TRANH = {
  python: 'python',
  sql: 'sql',
  'database-advanced': 'database-advanced',
  'machine-learning': 'machine-learning',
};
const than = (sel, media = null) =>
  RULE.filter((r) => r.media === media && r.sels.includes(sel)).map((r) => r.than).join('\n');

test('mỗi bìa một tranh, và luật của bìa sống cả khi cuốn sách đã ra khỏi trang', () => {
  assert.deepEqual(Object.keys(TRANH).sort(), [...KHOA].sort());
  for (const [khoa, tep] of Object.entries(TRANH)) {
    assert.match(than(`${CONG} [data-bia="${khoa}"] [data-bia-mat]`), new RegExp(`url\\('/dai-thien-van/bia/${tep}\\.svg'\\)`), khoa);
  }
  const dungBia = RULE.flatMap((r) => r.sels).filter((s) => s.startsWith(`${CONG} `) && s.includes('[data-bia'));
  assert.ok(dungBia.length >= 12, `chỉ thấy ${dungBia.length} selector của bìa`);
  // Chỉ rê chuột và tiêu điểm được đòi [data-tu-sach]: cuốn đang bay không có hai trạng thái đó.
  const nhot = dungBia.filter((s) => s.startsWith(`${CONG} [data-tu-sach] `) && !s.includes('[data-sach]'));
  assert.deepEqual(nhot, [], 'giữa chuyến bay bìa sẽ đổi lại thành tranh lofi');
  // Bìa, bóng, cảnh kệ và lớp dát vàng của lofi là ẢNH: còn sót một thứ là hai cuốn sách chồng lên nhau.
  for (const m of ['[data-bia-anh]', '[data-bia] > svg', '[data-canh]']) {
    assert.match(than(`${CONG} ${m}`), /display: none;/, `${m} của lofi còn hiện`);
  }
  assert.match(than(`${CONG} [data-mo]`), /border-image: none;/, 'sách mở của lofi còn hiện');
  // Lofi giấu ba thứ này, theme phải bật lại: mặt bìa có chữ thật, phòng mờ, ván kệ.
  assert.match(than(`${CONG} [data-bia-mat]`), /opacity: 1;/);
  assert.match(than(`${CONG} [data-nen-phong]`), /display: block;/);
  assert.match(than(`${CONG} [data-tu-sach] [data-ke]`), /display: block;/);
  // Phóng chữ 200% (đo trên trang thật): số bài cấm xuống dòng thì tràn khỏi bìa; ô tên đặt cứng từ trên xuống thì
  // đẩy số bài ra khỏi đáy bìa, còn co được thì đè lên số bài.
  const ten = than(`${CONG} [data-bia] strong`);
  assert.match(ten, /flex-shrink: 0;/);
  assert.match(ten, /margin: auto 0 calc\(20\.1cqw - 1\.3 \* max\(10\.5px, 6\.6cqw\)\);/);
  assert.doesNotMatch(than(`${CONG} [data-bia] strong + span`), /nowrap/);
  // phép trừ ở trên là chiều cao MỘT dòng số bài của kệ lofi: đổi cỡ hay giãn dòng bên đó thì sửa cả bên này
  const goc = moiRule(doc('src/components/bookshelf/cover.module.css')).find((r) => r.sels.includes('.coverFacts'));
  assert.match(goc?.than ?? '', /font-size: max\(10\.5px, 6\.6cqw\);/);
  assert.match(goc?.than ?? '', /line-height: 1\.3;/);
  const ke = than(`${CONG} [data-tu-sach] [data-ke]`);
  assert.match(ke, /background:\s*linear-gradient/);
  assert.doesNotMatch(ke, /url\(/, 'kệ chỉ dùng gradient');
});

// Trần cỡ một tranh bìa (byte). Chỉ được hạ.
const TRAN_ANH_BIA = 60 * 1024;

test('tranh bìa: nhẹ, không ảnh nhúng, không filter; tấm nhãn đúng chỗ, đúng da sâu của khoá, chữ đạt AA', () => {
  for (const [khoa, tep] of Object.entries(TRANH)) {
    const svg = doc(`public/dai-thien-van/bia/${tep}.svg`);
    assert.ok(Buffer.byteLength(svg) <= TRAN_ANH_BIA, `${tep}.svg nặng ${Buffer.byteLength(svg)} byte`);
    assert.doesNotMatch(svg, /<image|<text|<script|filter|href="(?!#)/, `${tep}.svg`);
    assert.match(svg, /viewBox="0 0 651 900"/, `${tep}.svg lệch khung bìa`);
    // CSS đặt tên khoá vào đúng dải y này; dời tấm nhãn trong tranh là chữ nằm lệch ra ngoài.
    const nhan = new RegExp(`<rect x="\\d+" y="464" width="\\d+" height="\\d+" rx="\\d+" fill="(#[0-9A-F]{6})"`).exec(svg);
    assert.ok(nhan, `${tep}.svg không có tấm nhãn ở y=464`);
    const sau = khoi(TEP, `${CONG} [data-course="${khoa}"]`)['--bs-cover-deep'];
    assert.equal(nhan[1], sau, `${khoa}: đổi --bs-cover-deep thì phải vẽ lại tranh`);
    assert.ok(tuongPhan('#FFF8EA', nhan[1]) >= 4.5, `${khoa}: chữ trên tấm nhãn ${nhan[1]}`);
  }
});

// Mặc định của `public/` là `max-age=0`: mỗi lần vào Tủ sách là bốn lượt hỏi lại.
test('tranh bìa được trình duyệt giữ lại như ảnh webp và phông của đài', () => {
  const cfg = doc('next.config.ts');
  const khoiDai = /\.\.\.\[("\/dai-thien-van\/[^\]]*)\]\.map\(\(source\) => \(\{\s*source,\s*headers: \[\{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" \}\],/.exec(cfg);
  assert.ok(khoiDai, 'không tìm thấy danh sách đường của đài trong headers()');
  assert.ok(khoiDai[1].includes('"/dai-thien-van/bia/:name.svg"'), `danh sách thiếu tranh bìa: ${khoiDai[1]}`);
});

test('rê chuột và tiêu điểm: chỉ transform, rê chuột có guard, giảm chuyển động thì đứng yên', () => {
  const re = `${CONG} [data-tu-sach] [data-sach]:hover [data-bia]`;
  const chon = `${CONG} [data-tu-sach] [data-sach]:focus-visible [data-bia]`;
  const CHUOT = '(hover: hover) and (pointer: fine)';
  const GIAM = '(prefers-reduced-motion: reduce)';
  const coHover = RULE.filter((r) => r.sels.some((s) => s.includes(':hover')));
  assert.ok(coHover.length >= 2, 'không thấy luật rê chuột nào');
  for (const r of coHover) assert.ok(r.media?.startsWith(CHUOT), `luật :hover kẹt lại sau cú chạm: ${r.sels}`);
  for (const [sel, media] of [[re, CHUOT], [chon, null]]) {
    assert.match(than(sel, media), /^\s*transform: translateY\(-10px\) rotate\(-0\.5deg\);\s*$/, sel);
  }
  assert.match(than(`${CONG} [data-bia]`), /transition: transform 200ms/);
  assert.match(than(`${CONG} [data-bia]`, GIAM), /transition: none;/);
  assert.match(than(chon, GIAM), /^\s*transform: translateY\(-10px\);\s*$/);
  assert.match(than(re, `${CHUOT} and ${GIAM}`), /^\s*transform: translateY\(-10px\);\s*$/);
  // Lofi tắt viền của cuốn đang bay ra (`outline: 0`); viết cả shorthand ở lớp này là bật nó lại.
  const vien = than(`${CONG} [data-tu-sach] [data-sach]:focus-visible`);
  assert.match(vien, /outline-color: #FFF8EA;/);
  assert.doesNotMatch(vien, /(?:^|;|\s)outline\s*:/);
});
