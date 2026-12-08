/**
 * Giao diện "Đài thiên văn" của Tủ sách và trang từng khoá: một tệp ghi đè biến `--bs-*`.
 *
 * Canh: (1) CỔNG — mọi luật mở bằng cổng đợt 2 VÀ chỉ khớp khi đang đứng ở Tủ sách; (2) ĐƯỜNG TỚI — tệp được
 * nạp, hai khung màn khai bề mặt, các móc `data-*` có thật trong mã; (3) không biến nào gõ sai tên (ghi đè một
 * biến không ai đọc là code chết); (4) khoá nào cũng có màu riêng và chữ đạt tương phản.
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
  assert.match(doc('src/components/bookshelf/BookPropsDisplay.tsx'), /data-do-ke=""/);
  assert.equal([...doc('src/components/bookshelf/BookSpreadStage.tsx').matchAll(/data-trang-giay=""/g)].length, 2);
  // Chữ trên tranh bìa bám cấu trúc "ảnh bìa rồi tới mặt chữ": đổi BookCoverArt là phải sửa selector.
  const bia = doc('src/components/bookshelf/BookCoverArt.tsx');
  assert.match(bia, /'\/bookshelf\/cover-python\.webp'/);
  assert.match(bia, /<img className=\{styles\.coverArt\}[^>]*\/>\s*<span className=\{styles\.coverFace\}>/);
  assert.ok(RULE.some((r) => r.sels.includes(`${CONG} [data-tu-sach] img[src^="/bookshelf/cover-"] + span`)), 'mất luật chữ trên bìa');
  assert.ok(
    RULE.some((r) => r.media?.includes('1024px') && r.sels.includes(`${CONG} [data-tu-sach] [data-trang-giay] h2`)),
    'khổ một cột: tên khoá dài sẽ chui dưới dây đánh dấu',
  );
  const anh = [...boChuThich(TEP).matchAll(/url\('(\/[^']+)'\)/g)].map((m) => m[1]);
  assert.ok(anh.length >= 3, 'thiếu ảnh nền hoặc đồ trên kệ');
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
  const goc = { ...khoi(NEN, ':root'), ...khoi(TEP, CONG) };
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
