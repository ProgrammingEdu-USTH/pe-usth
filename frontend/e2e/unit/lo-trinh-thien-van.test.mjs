/**
 * Giao diện "Đài thiên văn" của bản đồ lộ trình: chỉ đổi giá trị biến --lt-* mà CSS module vốn đã đọc.
 *
 * Canh: (1) CỔNG và ĐƯỜNG TỚI; (2) giao diện lofi không đổi: biến mới luôn mang giá trị cũ làm dự phòng;
 * (3) không biến nào của giấy ngày còn sót lại trên nền đêm; (4) chữ đạt 4,5:1 trên mọi nền mang chữ.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');

const TEP = doc('public/static/css/lo-trinh-thien-van.css');
const GOC_TOKEN = doc('public/static/css/lo-trinh-tokens.css');
const MODULE = [
  'src/components/lo-trinh/lo-trinh.module.css',
  'src/components/du-an/du-an.module.css',
  'src/components/du-an/du-an-nho.module.css',
  'src/components/lo-trinh/cua-ban.module.css',
].map(doc);
const CONG = 'html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface="2"][data-lo-trinh])';

const khaiBao = (css) =>
  Object.fromEntries([...boChuThich(css).matchAll(/(--lt-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const MAU = khaiBao(TEP);
const NGAY = khaiBao(GOC_TOKEN);

/** Biến chỉ theme mới khai; module đọc chúng kèm giá trị cũ làm dự phòng. */
const DU_PHONG = {
  '--lt-giay': "url('/lo-trinh/giay.webp') top center / 100% 100% no-repeat",
  '--lt-chu-tay': "'Patrick Hand', var(--f-hand, cursive)",
  '--lt-khung': 'rgba(255, 248, 228, 0.72)',
  '--lt-khung-nhe': 'rgba(255, 248, 228, 0.62)',
  '--lt-khung-mo': 'rgba(255, 248, 228, 0.3)',
  '--lt-co-ten-vat': '18px',
};

/** Các tệp .tsx mang dấu `data-lo-trinh` (đánh dấu màn đã thiết kế). */
const mangDau = () =>
  readdirSync(`${GOC}src`, { recursive: true })
    .map((p) => String(p).replace(/\\/g, '/'))
    .filter((p) => p.endsWith('.tsx') && /\sdata-lo-trinh=""/.test(doc(`src/${p}`)))
    .sort();

test('cổng và đường tới: mọi luật sau cổng, trang nạp tệp, màn khai đủ ba dấu, đài có lối sang lộ trình', () => {
  const sels = moiRule(TEP).flatMap((r) => r.sels);
  assert.ok(sels.length >= 1);
  const lot = sels.filter((s) => s !== CONG && !s.startsWith(`${CONG} `));
  assert.deepEqual(lot, [], 'luật lọt khỏi cổng: người dùng lofi hoặc trang khác sẽ đổi');
  const MAN = ['components/du-an/DuAnLamView.tsx', 'components/du-an/DuAnNhoView.tsx', 'components/lo-trinh/LoTrinhView.tsx', 'components/lo-trinh/TongView.tsx'];
  assert.deepEqual(mangDau(), MAN);
  for (const trang of ['src/app/lo-trinh/page.tsx', 'src/app/lo-trinh/backend/page.tsx', 'src/app/du-an/[id]/page.tsx']) {
    assert.match(doc(trang), /<PageStyles hrefs=\{\[[^\]]*'\/static\/css\/lo-trinh-thien-van\.css'[^\]]*\]\}/, trang);
  }
  for (const tep of MAN) {
    const view = doc(`src/${tep}`);
    assert.match(view, /<div className=\{styles\.khung\} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">/, tep);
    assert.match(view, /import '@\/components\/dai-thien-van\/phong-chu\.css';/, tep);
  }
  assert.match(doc('src/components/PageStyles.tsx'), /'lo-trinh-thien-van\.css': 57,/);
  // Lộ trình là NƠI HỌC: một lối duy nhất, ô đầu của sổ, hiện ở mọi cỡ màn. Góp ý là tiện ích: đầu trang khi rộng,
  // cuối sổ khi hẹp. Sổ máy tính đúng sáu ô (ô thứ bảy từng tràn ở 1100 × 600).
  const dai = doc('src/components/dai-thien-van/PhongQuanTrac.tsx');
  const dauTrang = /<header className=\{css\.dau\}>([\s\S]*?)<\/header>/.exec(dai)?.[1] ?? '';
  const soBan = /<ul className=\{css\.soBan\}>([\s\S]*?)<\/ul>/.exec(dai)?.[1] ?? '';
  assert.equal(dai.split('href="/lo-trinh"').length - 1, 1, 'đúng một lối sang lộ trình');
  assert.match(soBan, /^\s*<li>\s*<Link className=\{css\.o\} href="\/lo-trinh">\s*Lộ trình/);
  assert.equal(soBan.split('<li>').length - 1, 6);
  assert.equal(dai.split(/>\s*Góp ý\s*</).length - 1, 2);
  assert.match(dauTrang, /<a className=\{`\$\{css\.nutDau\} \$\{css\.chiRong\}`\} href=\{props\.feedbackUrl\}[^>]*>\s*Góp ý/);
  assert.match(soBan, /<li className=\{css\.chiHep\}>\s*<a className=\{css\.o\} href=\{props\.feedbackUrl\}[^>]*>\s*Góp ý/);
});

test('lofi không đổi: biến mới không có ở bảng gốc, và mọi chỗ đọc đều mang đúng giá trị cũ làm dự phòng', () => {
  for (const [bien, cu] of Object.entries(DU_PHONG)) {
    assert.ok(!(bien in NGAY), `${bien} khai ở bảng gốc thì dự phòng không bao giờ chạy`);
    let so = 0;
    for (const css of MODULE) {
      const doc_ = boChuThich(css).split(`var(${bien},`).length - 1;
      const dung = boChuThich(css).split(`var(${bien}, ${cu})`).length - 1;
      assert.equal(dung, doc_, `${bien}: có chỗ đọc với giá trị dự phòng khác bản cũ`);
      so += dung;
    }
    assert.ok(so > 0, `không module nào đọc ${bien}`);
  }
  // Riêng tờ giấy của mini project: lofi giữ khai báo cũ nguyên văn (var() trong đó làm lệch ảnh đối chứng), theme đè
  // bằng một luật đứng sau cổng.
  const giayCu = "background: url('/lo-trinh/giay.webp') top center / 100% 100% no-repeat;";
  assert.equal(MODULE[1].split(giayCu).length - 1, 1);
  assert.match(
    MODULE[1],
    /\n:global\(html\[data-theme="thien-van"\]\[data-tv-dot="2"\]\) \.giay \{\n {2}background: var\(--lt-giay, url\('\/lo-trinh\/giay\.webp'\) top center \/ 100% 100% no-repeat\);\n\}/,
  );
  // Chỗ còn ghi cứng thì nền đêm không phủ tới.
  for (const css of MODULE) {
    const con = boChuThich(css.split(giayCu).join(''))
      .split('\n')
      .filter((d) => /'Patrick Hand'|giay\.webp|rgba\(255, 248, 228/.test(d) && !d.includes('var(--lt-'));
    assert.deepEqual(con, []);
  }
});

test('bảng màu đêm phủ HẾT bảng gốc, không khai biến thừa', () => {
  const goc = Object.keys(NGAY);
  assert.ok(goc.length >= 30, `chỉ đọc được ${goc.length} biến gốc`);
  assert.deepEqual(goc.filter((b) => !(b in MAU)), [], 'biến của giấy ngày còn sót trên nền đêm');
  assert.deepEqual(Object.keys(MAU).filter((b) => !(b in NGAY) && !(b in DU_PHONG)), [], 'biến không ai đọc');
});

// ───────────────────────── tương phản ─────────────────────────

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const sang = (c) =>
  c
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const tiSo = (a, b) => (Math.max(sang(a), sang(b)) + 0.05) / (Math.min(sang(a), sang(b)) + 0.05);

const GIAY = rgb(/#[0-9A-F]{6}(?=\s*$)/i.exec(MAU['--lt-giay'])[0]);
const KHUNG = (() => {
  const [r, g, b, a] = /rgba\(([^)]+)\)/.exec(MAU['--lt-khung'])[1].split(',').map(Number);
  return [r, g, b].map((v, i) => v * a + GIAY[i] * (1 - a));
})();
const mau = (ten) => {
  if (ten === 'giay') return GIAY;
  if (ten === 'khung') return KHUNG;
  assert.match(MAU[`--lt-${ten}`] ?? '', /^#[0-9A-F]{6}$/i, `--lt-${ten}`);
  return rgb(MAU[`--lt-${ten}`]);
};
const dat = (chu, nen, nguong = 4.5) => {
  const t = tiSo(mau(chu), mau(nen));
  assert.ok(t >= nguong, `--lt-${chu} trên --lt-${nen}: ${t.toFixed(2)}:1 < ${nguong}`);
  return t;
};

test('chữ đạt 4,5:1 trên mọi nền mang chữ', () => {
  const NEN_CHUNG = ['giay', 'khung', 'paper', 'paper-hi', 'sheet', 'card'];
  for (const nen of [...NEN_CHUNG, 'stop', 'stop-soft', 'done', 'learn', 'skip', 'project']) {
    dat('ink', nen);
    dat('ink-soft', nen);
  }
  for (const nen of NEN_CHUNG) for (const chu of ['accent-ink', 'skip-ink', 'done-ink', 'doc']) dat(chu, nen);
  // chữ sẫm trên nền sáng: nhãn nút bản đồ, mốc, nút đang chọn
  for (const nen of ['nhan-vao', 'nhan-du-an', 'nhan-sap', 'doc']) dat('mark-tick', nen);
  dat('on-dark', 'ink-line');
  // dấu tròn và nét: không phải chữ, ngưỡng 3:1
  for (const nen of ['mark-do', 'mark-alt', 'mark-any']) dat('mark-tick', nen, 3);
  for (const net of ['ink-line', 'walked', 'branch', 'open']) dat(net, 'giay', 3);
});

test('mọi luật tự đặt cả chữ lẫn nền bằng biến --lt-* đều đạt 4,5:1', () => {
  let so = 0;
  for (const css of MODULE) {
    for (const r of moiRule(css)) {
      const chu = /(?:^|;)\s*color\s*:\s*var\(--lt-([\w-]+)\)/.exec(r.than);
      const nen = /(?:^|;)\s*background(?:-color)?\s*:\s*var\(--lt-([\w-]+)\)\s*(?:;|$)/.exec(r.than);
      if (!chu || !nen) continue;
      so += 1;
      dat(chu[1], nen[1]);
    }
  }
  assert.ok(so >= 15, `chỉ bóc được ${so} cặp: bộ bóc hỏng thì ca này xanh vì rỗng`);
});

// ───────────────────────── bài kiểm cuối chặng ─────────────────────────

test('bài kiểm: đáp án đúng và lựa chọn sai nói bằng CHỮ, không chỉ bằng màu; dấu "đã vững" có chữ', () => {
  const kt = doc('src/components/lo-trinh/KiemTraPhan.tsx') + doc('src/components/lo-trinh/CacCauHoi.tsx');
  assert.match(kt, /data-kt=\{ketQua \? \(dung === j \? 'dung' : daChon \? 'sai' : undefined\) : undefined\}/);
  const rule = moiRule(TEP);
  const noiDung = (loai) =>
    /content:\s*'([^']+)'/.exec(rule.find((r) => r.sels.includes(`${CONG} [data-kt="${loai}"]::after`))?.than ?? '')?.[1] ?? '';
  assert.match(noiDung('dung'), /^✓ \p{L}/u);
  assert.match(noiDung('sai'), /^✗ \p{L}/u);
  // "đang chọn" đã có nút radio được tích; "đã vững" có chữ ngay trên nút bản đồ và trong ngăn.
  assert.match(kt, /type="radio"[\s\S]{0,200}checked=\{daChon\}/);
  assert.match(kt, /✓ Bạn đã vững phần này/);
  assert.match(doc('src/components/lo-trinh/TongView.tsx'), /<i className=\{styles\.dauVung\} aria-hidden="true">Vững<\/i>/);
  for (const [chu, nen] of [['done-ink', 'done'], ['accent-ink', 'skip'], ['ink', 'learn'], ['ink', 'done'], ['ink', 'skip']]) dat(chu, nen);
});

// ───────────────────────── mini project ─────────────────────────

test('mini project: kết quả chấm nói bằng dấu và số, chữ đạt 4,5:1; ô soạn mã 16px ở màn hẹp', () => {
  const css = MODULE[1];
  const view = doc('src/components/du-an/DuAnLamView.tsx');
  assert.match(view, /\{t\.passed \? '✓' : '✗'\}/);
  assert.match(view, /\{datCa\}\/\{kq\.tests\.length\} ca đạt/);
  const mauCua = (sel, thuocTinh) => {
    const r = moiRule(css).find((x) => x.media === null && x.sels.includes(sel) && new RegExp(`(?:^|;)\\s*${thuocTinh}:`).test(x.than));
    return new RegExp(`(?:^|;)\\s*${thuocTinh}:\\s*var\\(--lt-([\\w-]+)\\)`).exec(r?.than ?? '')?.[1];
  };
  const khung = mauCua('.ketQua', 'background');
  const khoiIn = mauCua('.ketQua pre', 'background');
  assert.ok(khung && khoiIn, 'không đọc được nền của khung kết quả');
  for (const sel of ['.dung', '.sai', '.loi']) {
    const chu = mauCua(sel, 'color');
    assert.ok(chu, `${sel} không đặt màu chữ`);
    dat(chu, khung);
    dat(chu, khoiIn);
  }
  dat(mauCua('textarea.codeSoan', 'color'), mauCua('textarea.codeSoan', 'background'));
  assert.ok(
    moiRule(css).some((r) => r.media?.includes('max-width: 899.98px') && r.sels.includes('textarea.codeSoan') && /font-size:\s*16px/.test(r.than)),
    'iOS phóng trang khi ô gõ dưới 16px',
  );
});
