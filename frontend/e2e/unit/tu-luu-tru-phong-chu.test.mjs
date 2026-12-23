import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const FE = join(import.meta.dirname, '..', '..');
const doc = (rel) => readFileSync(join(FE, rel), 'utf8');
const boChuThichCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const boChuThichCode = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '');

function docFontFaces(cssText) {
  const blocks = [];
  const re = /@font-face\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(cssText))) {
    const dec = {};
    for (const part of m[1].split(';')) {
      const idx = part.indexOf(':');
      if (idx < 0) continue;
      dec[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
    }
    blocks.push(dec);
  }
  return blocks;
}

const FAMILIES = [
  { family: "'Montserrat'", dir: 'montserrat', weights: ['400', '500', '600', '700', '800'] },
  { family: "'Baloo 2'", dir: 'baloo-2', weights: ['600', '700'] },
  { family: "'Patrick Hand'", dir: 'patrick-hand', weights: ['400'] },
  // Chữ thân của Tủ sách, /ide và Đài thiên văn. Hai độ đậm: 400, và tệp 600 dùng cho mọi độ đậm từ 600 trở lên.
  { family: "'Be Vietnam Pro'", dir: 'be-vietnam-pro', weights: ['400', '600 900'] },
];

test('edu-fonts.css: đủ 20 @font-face (latin + vietnamese), woff2 hợp lệ, font-display swap và có OFL.txt', () => {
  const css = boChuThichCss(doc('public/static/css/edu-fonts.css'));
  const faces = docFontFaces(css);
  assert.equal(faces.length, 20, `cần 20 khối @font-face (10 Montserrat + 4 Baloo 2 + 2 Patrick Hand + 4 Be Vietnam Pro), thấy ${faces.length}`);

  const referenced = new Set();
  for (const { family, dir, weights } of FAMILIES) {
    const licPath = join(FE, 'public/static/fonts', dir, 'OFL.txt');
    assert.ok(existsSync(licPath), `thiếu giấy phép ${dir}/OFL.txt`);
    assert.match(readFileSync(licPath, 'utf8'), /SIL OPEN FONT LICENSE/i, `${dir}/OFL.txt không phải SIL OFL`);

    for (const w of weights) {
      const matched = faces.filter((f) => f['font-family'] === family && f['font-weight'] === w);
      assert.equal(matched.length, 2, `${family} bậc ${w} phải có đúng 2 subset (vietnamese + latin)`);
      assert.ok(matched.some((f) => /U\+1EA0/.test(f['unicode-range'] ?? '')), `${family} bậc ${w} thiếu subset vietnamese`);
      assert.ok(matched.some((f) => /U\+0000-00FF/.test(f['unicode-range'] ?? '')), `${family} bậc ${w} thiếu subset latin`);
      for (const f of matched) {
        assert.equal(f['font-display'], 'swap', `${family} ${w} thiếu font-display: swap`);
        const srcMatch = /^url\('(\/static\/fonts\/[\w/-]+\.woff2)'\)\s+format\('woff2'\)$/.exec(f.src ?? '');
        assert.ok(srcMatch, `src không hợp lệ: ${f.src}`);
        const diskPath = join(FE, 'public', srcMatch[1]);
        assert.ok(existsSync(diskPath), `thiếu tệp phông ${srcMatch[1]}`);
        const magic = readFileSync(diskPath).subarray(0, 4).toString('ascii');
        assert.equal(magic, 'wOF2', `${srcMatch[1]} không phải woff2 hợp lệ`);
        referenced.add(`${dir}/${srcMatch[1].split('/').pop()}`);
      }
    }

    const diskWoff2 = readdirSync(join(FE, 'public/static/fonts', dir)).filter((f) => f.endsWith('.woff2'));
    for (const f of diskWoff2) {
      assert.ok(referenced.has(`${dir}/${f}`), `tệp thừa trong public/static/fonts/${dir}/${f}`);
    }
  }
});

test('bỏ Google Fonts khỏi edu-theme.css, layout.tsx và các trang lộ trình / dự án', () => {
  const eduTheme = boChuThichCss(doc('public/static/css/edu-theme.css'));
  assert.ok(!/@import\b/.test(eduTheme), 'edu-theme.css không được @import Google Fonts');
  assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(eduTheme), 'edu-theme.css còn nhắc Google Fonts');

  for (const rel of [
    'src/app/layout.tsx',
    'src/components/lo-trinh/TongView.tsx',
    'src/components/lo-trinh/LoTrinhView.tsx',
    'src/components/du-an/DuAnLamView.tsx',
  ]) {
    const code = boChuThichCode(doc(rel));
    assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(code), `${rel} vẫn gọi Google Fonts`);
  }
});

test('PageStyles.tsx tự nạp /static/css/edu-fonts.css ở hạng trước edu-theme.css', () => {
  const ps = doc('src/components/PageStyles.tsx');
  assert.match(ps, /const FONTS_CSS = '\/static\/css\/edu-fonts\.css';/, 'thiếu hằng FONTS_CSS đầy đủ');
  assert.match(ps, /co\(FONTS_CSS,/, 'PageStyles chưa tự thêm FONTS_CSS vào mọi trang');
  const rank = (f) => {
    const i = ps.indexOf(`'${f}':`);
    return i < 0 ? NaN : Number(/\d+/.exec(ps.slice(i + f.length + 3))?.[0]);
  };
  assert.ok(rank('edu-fonts.css') < rank('edu-theme.css'), 'edu-fonts.css phải đứng trước edu-theme.css');
});

test('phông tự lưu trữ được giữ lại trong máy, không hỏi lại ở mỗi trang', () => {
  // Mặc định của `public/` là max-age=0: 5 tới 8 tệp phông hỏi lại ở MỖI trang, và chữ nhảy phông mỗi lần.
  const m = /source: "\/static\/fonts\/:path\*",\s*headers: \[\{ key: "Cache-Control", value: "([^"]+)" \}\]/.exec(doc('next.config.ts'));
  assert.ok(m, 'next.config.ts thiếu luật Cache-Control cho /static/fonts');
  const giay = Number(/max-age=(\d+)/.exec(m[1])?.[1]);
  assert.ok(giay >= 7 * 86400, `max-age của phông chỉ ${giay} giây`);
});
