/**
 * Giao diện "Đài thiên văn" của đăng nhập / đăng ký / đặt lại mật khẩu / nhận phiên.
 *
 * Canh ba việc: (1) ĐƯỜNG TỚI — ba màn khai `data-tv-surface` và nối tệp theme, thiếu một trong hai là
 * chọn theme mà màn không đổi; (2) CỔNG — mọi luật mở bằng cổng theme, thiếu là người dùng lofi bị đổi
 * theo; (3) SÀN — tương phản của những cặp màu tệp này dùng, ở cả ngày lẫn đêm.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');

const THU_MUC = 'src/components/auth/';
const TEP = doc(`${THU_MUC}auth-thien-van.module.css`);
// Cổng đợt 2 (docs/giao-dien-thien-van.md, luật 1): theme đã chọn VÀ cổng mở.
const CONG = ':global(html[data-theme="thien-van"][data-tv-dot="2"]) ';
const RULE = moiRule(TEP);

test('mọi luật mở bằng cổng theme + đợt 2, trừ đúng một luật ẩn chữ của theme', () => {
  assert.ok(RULE.length >= 25, `chỉ đọc được ${RULE.length} luật: phép bóc đang rỗng`);
  const ngoai = RULE.flatMap((r) => r.sels.filter((s) => !s.startsWith(CONG)).map((s) => [s, r.than.trim()]));
  assert.deepEqual(ngoai, [['.chiDai', 'display: none;']], 'một luật lọt khỏi cổng: người dùng lofi hoặc cổng tắt sẽ đổi');
});

test('đường tới: mỗi màn đăng nhập khai data-tv-surface="2", gắn lớp theme ở gốc và tờ giấy, nạp phông', () => {
  for (const tep of ['AuthView.tsx', 'DatLaiMatKhau.tsx', 'NhanPhien.tsx']) {
    const s = doc(THU_MUC + tep);
    assert.match(s, /import tv from '\.\/auth-thien-van\.module\.css';/, `${tep} không nạp lớp theme`);
    assert.match(s, /import '@\/components\/dai-thien-van\/phong-chu\.css';/, `${tep} không nạp phông của theme`);
    const mains = [...s.matchAll(/<main\b[^>]*>/g)].map((m) => m[0]);
    assert.equal(mains.length, 1, `${tep}: số thẻ main khác 1`);
    assert.match(mains[0], /\$\{tv\.cua\}/, `${tep}: gốc thiếu lớp cảnh`);
    // "2" chứ không rỗng: token của theme chỉ tới màn mới qua vế đợt 2 trong theme-thien-van.css
    assert.match(mains[0], /data-tv-surface="2"/, `${tep}: gốc thiếu data-tv-surface="2"`);
    assert.match(s, /\$\{styles\.the\} \$\{tv\.the\}/, `${tep}: tờ giấy thiếu lớp theme`);
  }
});

test('ảnh nền có thật và không phải ảnh phòng cỡ gốc', () => {
  const m = /url\((\/dai-thien-van\/[\w.-]+)\)/.exec(boChuThich(TEP));
  assert.ok(m, 'không thấy ảnh nền');
  const duong = `${GOC}public${m[1]}`;
  assert.ok(existsSync(duong), `${m[1]} không có trên đĩa`);
  assert.ok(readFileSync(duong).length < 60_000, 'ảnh nền đã làm mờ không cần quá 60 KB');
});

test('không luật nào hạ sàn ô nhập 16px hay đích bấm 44px của auth.module.css', () => {
  for (const r of RULE) {
    if (r.sels.some((s) => /\binput\b(?!\[type='checkbox'\])/.test(s) && !s.includes('::placeholder'))) {
      assert.doesNotMatch(r.than, /font-size|(?:^|[;\s])height\s*:/, `${r.sels[0]} đổi cỡ ô nhập`);
    }
    for (const m of r.than.matchAll(/min-height\s*:\s*([\d.]+)px/g)) assert.ok(+m[1] >= 44, `${r.sels[0]}: min-height ${m[1]}px`);
  }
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

/** Khai báo `--x: #rrggbb` của đúng một selector (ngoài @media). */
function token(css, sel) {
  const ra = {};
  for (const r of moiRule(css)) {
    if (r.media !== null || !r.sels.includes(sel)) continue;
    for (const m of r.than.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) ra[m[1]] = m[2];
  }
  return ra;
}

test('chữ và viền của màn đăng nhập đạt tương phản ở cả ngày lẫn đêm', () => {
  const theme = doc('public/static/css/theme-thien-van.css');
  const nen = doc('public/static/css/studio-tokens.css');
  // đúng hai khối một màn mới nhận: bộ token chung (vế `data-tv-surface="2"`) và token riêng của đợt 2
  const CHUNG = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface="2"])';
  const DOT_2 = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface])';
  const ngay = { ...token(nen, ':root'), ...token(theme, CHUNG), ...token(theme, DOT_2) };
  const dem = {
    ...ngay, ...token(nen, 'body.dark'), ...token(theme, `${CHUNG} body.dark`), ...token(theme, `${DOT_2} body.dark`),
  };
  // [chữ, nền, sàn] — đúng những cặp auth-thien-van.module.css ghép
  const CAP = [
    ['--edu-t1', '--ds-card', 4.5], ['--edu-t2', '--ds-card', 4.5], ['--edu-t3', '--ds-card', 4.5],
    ['--edu-t2', '--ds-tint', 4.5], ['--edu-t1', '--ds-paper', 4.5], ['--edu-t5', '--ds-paper', 4.5],
    ['--edu-t1', '--ds-sanguine-tint', 4.5], ['--edu-t1', '--ds-ochre-tint', 4.5],
    ['--ds-on-action', '--ds-action', 4.5],
    ['--tv-brass', '--ds-card', 3], ['--ds-sketch', '--ds-card', 3],
  ];
  for (const [ten, bo] of [['ngày', ngay], ['đêm', dem]]) {
    for (const [chu, matNen, san] of CAP) {
      assert.ok(bo[chu] && bo[matNen], `${ten}: thiếu token ${chu} hoặc ${matNen}`);
      const t = tuongPhan(bo[chu], bo[matNen]);
      assert.ok(t >= san, `${ten}: ${chu} trên ${matNen} = ${t.toFixed(2)}, dưới ${san}`);
    }
  }
  assert.notEqual(ngay['--ds-card'], dem['--ds-card'], 'không đọc được khối đêm');
});
