import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8');

const TIEN_TO = 'html[data-theme="thien-van"]:has([data-tv-surface=""])';
const TIEN_TO_NHE = 'html[data-theme="thien-van"]:where(:has([data-tv-surface=""]))';

const SAN_CHU_HUD = 7.5;

const LOP_KHOAC = doc('src/components/goc-hoc/scene-thien-van.css');
const SCENE = boChuThich(doc('src/components/goc-hoc/scene.css'));
const STUDY = doc('src/components/goc-hoc/StudyRoom.tsx');
const SHELL = doc('src/components/goc-hoc/shell.js');

function tokenCuaLopKhoac() {
  const ra = {};
  for (const r of moiRule(LOP_KHOAC)) {
    if (r.media !== null) continue;
    if (!r.sels.includes(TIEN_TO)) continue;
    for (const m of r.than.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) ra[m[1]] = m[2].trim();
  }
  return ra;
}
const TOKEN = tokenCuaLopKhoac();

const tuyen = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const sangRgb = ([r, g, b]) => 0.2126 * tuyen(r) + 0.7152 * tuyen(g) + 0.0722 * tuyen(b);
const tuongPhan = (a, b) => {
  const x = sangRgb(a);
  const y = sangRgb(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
function mauCua(v) {
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], a: 1 };
  }
  const m = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/.exec(v);
  assert.ok(m, `không đọc được màu "${v}"`);
  return { rgb: [+m[1], +m[2], +m[3]], a: +m[4] };
}
const hopThanh = (fg, bg) => fg.rgb.map((c, i) => c * fg.a + bg[i] * (1 - fg.a));

test('đường tới: StudyRoom import lớp khoác và host khai data-tv-surface; panel không còn nói "giữ nguyên"', () => {
  assert.match(STUDY, /import '\.\/scene-thien-van\.css';/, 'StudyRoom.tsx không import scene-thien-van.css: theme đã dựng mà trang chủ y nguyên');
  assert.ok(STUDY.indexOf("import './scene-thien-van.css'") > STUDY.indexOf("import './scene.css'"), 'lớp khoác phải nạp SAU scene.css');
  assert.match(STUDY, /<div ref=\{hostRef\}[^>]*data-tv-surface=""/, 'host của cảnh không khai data-tv-surface: `:has([data-tv-surface])` không bao giờ khớp ở trang chủ');
  assert.ok(!/Trang chủ này giữ nguyên/.test(SHELL), 'panel trang chủ còn nói "giữ nguyên" trong khi trang chủ đã nhận theme: tài liệu nói ngược sản phẩm');
});

test('cấu trúc: mọi selector mở bằng tiền tố theme, không animation, không :hover, không cursor', () => {
  const css = boChuThich(LOP_KHOAC);
  assert.ok(!/@keyframes|animation\s*:|animation-[a-z-]+\s*:|:hover|cursor\s*:|transition\s*:/.test(css), 'lớp khoác chỉ khai MÀU: animation / :hover / cursor / transition thuộc cổng khác');
  const rules = moiRule(LOP_KHOAC);
  assert.ok(rules.length >= 8, `phép bóc chỉ thấy ${rules.length} rule: bộ đọc hỏng`);
  for (const r of rules) {
    for (const s of r.sels) {
      assert.ok(s.startsWith(TIEN_TO) || s.startsWith(TIEN_TO_NHE), `selector "${s}" không mở bằng ${TIEN_TO}: người dùng lofi sẽ đổi`);
    }
  }
});

test('token có thật: mọi --x lớp khoác ghi đè đều được scene.css khai ở :root', () => {
  const ten = Object.keys(TOKEN);
  assert.ok(ten.length >= 10, `lớp khoác chỉ khai ${ten.length} token: bộ đọc hỏng`);
  const root = /:root\s*\{([^}]*)\}/.exec(SCENE);
  assert.ok(root, 'scene.css không còn :root');
  for (const t of ten) {
    assert.ok(new RegExp(`${t.replace(/[-]/g, '\\-')}\\s*:`).test(root[1]), `${t}: lớp khoác ghi đè một token scene.css KHÔNG khai ở :root (đổi tên rồi? lớp khoác thành code chết)`);
  }
});

function dacHieu(sel) {
  let s = sel.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ' ');
  const dem = (re) => {
    const n = (s.match(re) || []).length;
    s = s.replace(re, ' ');
    return n;
  };
  const id = dem(/#[\w-]+/g);
  const tt = dem(/\[[^\]]*\]/g);
  const lop = dem(/\.[\w-]+|:(?!:)[\w-]+/g);
  dem(/::[\w-]+/g);
  const pt = (s.match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
  return id * 10000 + (tt + lop) * 100 + pt;
}

test('nút có màu riêng không bị lớp khoác đè: luật màu .btn của theme yếu hơn mọi luật .btn có ngữ cảnh', () => {
  const cua = (css) => moiRule(css).filter((r) => r.media === null && /(^|[;{\s])color\s*:/.test(r.than));
  const theme = cua(boChuThich(LOP_KHOAC)).flatMap((r) => r.sels.filter((s) => /\.btn\b/.test(s)));
  assert.ok(theme.length >= 1, 'lớp khoác không còn luật màu cho .btn: ca này không canh gì');
  const rieng = cua(SCENE).flatMap((r) => r.sels.filter((s) => /\.btn\b/.test(s) && dacHieu(s) > 100));
  for (const ten of ['.namebox .btn', '.btn.ghost']) {
    assert.ok(rieng.includes(ten), `phép đọc scene.css không thấy "${ten}" trong ${JSON.stringify(rieng)}: bộ đọc hỏng, hoặc nút đó đã đổi tên`);
  }
  for (const t of theme) {
    for (const r of rieng) {
      assert.ok(dacHieu(t) < dacHieu(r), `"${t}" (${dacHieu(t)}) đè màu của "${r}" (${dacHieu(r)}): chữ nút đó thành nâu đậm trên nền riêng của nó`);
    }
  }
  for (const t of theme) assert.ok(dacHieu(t) > 100, `"${t}" không thắng nổi .btn gốc của scene.css`);
});

test('tương phản: chữ HUD và các màu icon trên kính hợp thành lên tường tối ≥ sàn', () => {
  const tuong = [0x1f, 0x11, 0x10];
  const ground = mauCua(TOKEN['--ground']).rgb;
  const kinh = mauCua(TOKEN['--glass']);
  for (const [ten, nen] of [['tường tranh', tuong], ['--ground', ground]]) {
    const dayKinh = hopThanh(kinh, nen);
    for (const t of ['--ink', '--mute', '--faint', '--amber', '--sky', '--ok', '--sakura', '--lilac']) {
      const m = mauCua(TOKEN[t]);
      const chu = hopThanh(m, dayKinh);
      const r = tuongPhan(chu, dayKinh);
      assert.ok(r >= SAN_CHU_HUD, `${t} trên kính (nền ${ten}) chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_HUD})`);
    }
  }
  const dong = mauCua(TOKEN['--amber']).rgb;
  const chuTrenDong = mauCua('#2A1D0A').rgb;
  assert.ok(tuongPhan(chuTrenDong, dong) >= 7, `chữ nâu #2A1D0A trên nền đồng --amber chỉ ${tuongPhan(chuTrenDong, dong).toFixed(2)}:1`);
});
