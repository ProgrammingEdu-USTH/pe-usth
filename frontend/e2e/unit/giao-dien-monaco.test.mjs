/**
 * GIAO DIỆN "ĐÀI THIÊN VĂN" Ở /ide, 404 VÀ TRANG LỖI (vòng H2), và theme Monaco.
 *
 * Monaco không đọc CSS của trang: `theme={dark ? 'vs-dark' : 'light'}` cho nền
 * trắng tinh / xám #1e1e1e cạnh khung kết quả mang màu giấy kem / nâu của theme.
 * `lib/monaco-thien-van.ts` định nghĩa hai theme riêng; nền của chúng là BẢN CHÉP
 * của `--ds-card` (Monaco nhận mã màu, không nhận `var()`), nên:
 *
 *   1. NỀN KHỚP CSS — nền Monaco ngày/đêm = `--ds-card` ngày/đêm của theme. Đổi
 *      một bên là hai mặt phẳng cạnh nhau lệch màu, và không gì báo.
 *   2. TƯƠNG PHẢN — chữ, từ khoá, chuỗi, số, chú thích, số dòng trên nền và trên
 *      dòng đang đứng. Cú pháp tô màu là chỗ dễ tụt dưới AA nhất.
 *   3. ĐƯỜNG TỚI — IdeClient chọn theme theo giao diện và gọi `beforeMount`;
 *      thiếu `beforeMount` thì `theme` trỏ vào một tên Monaco chưa biết và rơi
 *      im lặng về `vs`. Ba bề mặt (/ide, 404, trang lỗi) khai `data-tv-surface`.
 *
 * Giới hạn: đọc mã TĨNH. Màu Monaco thật hiện ra là chuyện của trình duyệt (đã
 * xem bằng Chrome ở cả hai chế độ), không phải của cổng này.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { boChuThich, moiRule } from './_css-rule.mjs';

import {
  dinhNghiaThemeThienVan,
  dungTheme,
  MAU_DEM,
  MAU_NGAY,
  MONACO_THIEN_VAN_DEM,
  MONACO_THIEN_VAN_NGAY,
} from '../../src/lib/monaco-thien-van.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8');

// Sàn tương phản mọi chữ trong ô mã, trên nền VÀ trên dòng đang đứng. Chỉ được NÂNG
// (mục `san-chu-monaco-thien-van` trong scripts/nguong-mot-chieu.json).
const SAN_CHU_MONACO = 5.4;

const NGAY = 'html[data-theme="thien-van"]:has([data-tv-surface=""])';
const DEM = `${NGAY} body.dark`;

const tuyen = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const sang = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * tuyen((n >> 16) & 255) + 0.7152 * tuyen((n >> 8) & 255) + 0.0722 * tuyen(n & 255);
};
const tuongPhan = (a, b) => {
  const x = sang(a);
  const y = sang(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Giá trị của `--ds-card` trong khối NGÀY hoặc khối ĐÊM của tệp token. */
function theCuaTheme(selector) {
  const css = boChuThich(doc('public/static/css/theme-thien-van.css'));
  for (const r of moiRule(css)) {
    if (r.media !== null || !r.sels.includes(selector)) continue;
    const m = /--ds-card\s*:\s*(#[0-9a-fA-F]{6})\s*;/.exec(r.than);
    if (m) return m[1].toUpperCase();
  }
  assert.fail(`không đọc được --ds-card trong khối "${selector}" của theme-thien-van.css`);
}

test('nền Monaco = --ds-card của theme, cả ngày lẫn đêm (bản chép không được trôi)', () => {
  assert.equal(MAU_NGAY.nen.toUpperCase(), theCuaTheme(NGAY), 'nền Monaco NGÀY lệch --ds-card ngày: ô mã và khung kết quả nằm cạnh nhau, hai bảng màu');
  assert.equal(MAU_DEM.nen.toUpperCase(), theCuaTheme(DEM), 'nền Monaco ĐÊM lệch --ds-card đêm');
});

test('tương phản: chữ, từ khoá, chuỗi, số, chú thích, số dòng ≥ sàn trên nền và trên dòng đang đứng', () => {
  for (const [ten, m] of [['ngày', MAU_NGAY], ['đêm', MAU_DEM]]) {
    for (const k of ['chu', 'tuKhoa', 'chuoi', 'so', 'chuThich', 'soDong']) {
      for (const [tn, nen] of [['nền', m.nen], ['dòng đang đứng', m.dongDangDung]]) {
        const r = tuongPhan(m[k], nen);
        assert.ok(r >= SAN_CHU_MONACO, `${ten}: ${k} trên ${tn} chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_MONACO})`);
      }
    }
    // dòng đang đứng phải TÁCH được khỏi nền, nếu không nó vô hình (cùng họ lỗi "trắng trên trắng")
    assert.ok(tuongPhan(m.dongDangDung, m.nen) >= 1.08, `${ten}: dòng đang đứng gần như trùng nền`);
    assert.ok(tuongPhan(m.chu, m.vungChon) >= 7, `${ten}: chữ trên vùng bôi chọn dưới 7:1`);
  }
});

test('theme Monaco: dungTheme sinh đủ khoá, và dinhNghiaThemeThienVan đăng ký ĐÚNG hai tên', () => {
  const da = [];
  dinhNghiaThemeThienVan({ editor: { defineTheme: (ten, t) => da.push([ten, t]) } });
  assert.deepEqual(da.map((x) => x[0]), [MONACO_THIEN_VAN_NGAY, MONACO_THIEN_VAN_DEM]);
  for (const [, t] of da) {
    for (const k of ['editor.background', 'editor.foreground', 'editor.lineHighlightBackground', 'editorLineNumber.foreground', 'editorGutter.background']) {
      assert.match(t.colors[k] ?? '', /^#[0-9A-Fa-f]{6}$/, `thiếu hoặc sai màu cho ${k}`);
    }
    assert.ok(t.rules.every((r) => !String(r.foreground ?? '').startsWith('#')), 'rules của Monaco cần mã KHÔNG có dấu #');
  }
  assert.equal(dungTheme(MAU_NGAY, false).base, 'vs');
  assert.equal(dungTheme(MAU_DEM, true).base, 'vs-dark');
});

test('đường tới: IdeClient chọn theme theo giao diện và gọi beforeMount; ba bề mặt khai data-tv-surface', () => {
  const ide = doc('src/app/ide/IdeClient.tsx');
  assert.match(ide, /beforeMount=\{dinhNghiaThemeThienVan\}/, 'thiếu beforeMount: theme Monaco chưa được định nghĩa, rơi im lặng về `vs`');
  assert.match(ide, /thienVan \? \(dark \? MONACO_THIEN_VAN_DEM : MONACO_THIEN_VAN_NGAY\)/, 'prop theme không chọn theme chiêm tinh theo giao diện');
  assert.match(ide, /dangKyGiaoDien/, 'IdeClient không lắng nghe giao diện: đổi theme giữa chừng không đổi ô mã');
  assert.match(ide, /<div className=\{styles\.page\} data-tv-surface=""/, '/ide không khai data-tv-surface');
  assert.match(doc('src/app/not-found.tsx'), /<main className=\{styles\.wrap\} data-tv-surface=""/, 'trang 404 không khai data-tv-surface');
  assert.match(doc('src/app/error.tsx'), /<main className=\{styles\.wrap\} data-tv-surface=""/, 'trang lỗi không khai data-tv-surface');
});

// ── TV-26: /ide "Bàn thí nghiệm" và thanh tải Python ──────────────────────────────────────────────────────────────
// Luật mới nằm sau cổng đợt 2; GIỮ giấy ngày/đêm (nền Monaco vẫn bằng --ds-card, ca trên). Số tương phản đo bằng công
// thức WCAG trên giá trị THẬT của theme-thien-van.css, không chép số từ bản vẽ.
const CONG_2 = ':global(html[data-theme="thien-van"][data-tv-dot="2"])';
const MOC_TV26 = '/* ═══ GIAO DIỆN "ĐÀI THIÊN VĂN" (TV-26)';
function khoiTv26(tep) {
  const css = doc(tep);
  const i = css.indexOf(MOC_TV26);
  assert.ok(i > 0, `không thấy mốc TV-26 trong ${tep}`);
  return moiRule(css.slice(i));
}
const ruleCua = (rules, sel) => rules.find((r) => r.sels.includes(`${CONG_2} ${sel}`));
const thuocTinh = (r, ten) => new RegExp(String.raw`(?:^|[\s;])${ten}\s*:\s*([^;]+);`).exec(r.than)?.[1].trim();

test('TV-26: mọi rule mới của /ide và thanh tải Python nằm sau cổng đợt 2; /ide chỉ dùng token, không mã màu', () => {
  for (const tep of ['src/app/ide/ide.module.css', 'src/components/thanh-tai-python.module.css']) {
    const rules = khoiTv26(tep);
    assert.ok(rules.length >= 5, `${tep}: bóc được ${rules.length} rule`);
    for (const r of rules) for (const s of r.sels) assert.ok(s.startsWith(`${CONG_2} `), `${tep}: rule ngoài cổng: ${s}`);
  }
  const ide = khoiTv26('src/app/ide/ide.module.css');
  for (const r of ide) assert.doesNotMatch(r.than, /#[0-9a-fA-F]{3,8}\b/, `rule ${r.sels[0]} dùng mã màu thay vì token`);
});

test('TV-26: lỗi traceback lấy --ds-sanguine; ô chọn và hai nút cao 44px, ô chọn cỡ chữ 16px', () => {
  const ide = khoiTv26('src/app/ide/ide.module.css');
  const loi = ide.find((r) => r.sels.includes(`${CONG_2} .stderr`) && r.sels.includes(`${CONG_2} .fail`));
  assert.ok(loi, '.fail và .stderr phải chung một rule trong cổng');
  assert.equal(thuocTinh(loi, 'color'), 'var(--ds-sanguine)');
  assert.ok(parseFloat(thuocTinh(ruleCua(ide, '.select'), 'height')) >= 44, '.select dưới 44px');
  assert.ok(parseFloat(thuocTinh(ruleCua(ide, '.select'), 'font-size')) >= 16, '.select dưới 16px (iOS phóng trang)');
  const nut = ide.find((r) => r.sels.includes(`${CONG_2} .run`) && r.sels.includes(`${CONG_2} .stop`));
  assert.ok(nut && parseFloat(thuocTinh(nut, 'height')) >= 44, '.run và .stop dưới 44px');
  const tieuDe = ruleCua(ide, '.paneHead');
  assert.ok(parseFloat(thuocTinh(tieuDe, 'min-height')) >= 44, 'tiêu đề khung dưới 44px');
});

test('TV-26: chip "Chạy trên máy chủ" có đường tới: IdeClient gắn data-chay-o, CSS nhắm đúng thuộc tính đó', () => {
  assert.match(doc('src/app/ide/IdeClient.tsx'), /<span data-chay-o="may-chu">Chạy trên máy chủ/);
  const ide = khoiTv26('src/app/ide/ide.module.css');
  assert.ok(ruleCua(ide, '.meta [data-chay-o="may-chu"]'), 'thiếu rule của chip');
  assert.ok(ruleCua(ide, '.meta [data-chay-o="may-chu"]::before'), 'thiếu chấm đồng của chip');
});

test('TV-26: token của /ide giải ra được ở cả hai chế độ và đủ tương phản trên panel / dải giấy', () => {
  const css = boChuThich(doc('public/static/css/theme-thien-van.css'));
  const khoi = (s) => {
    const m = new Map();
    for (const r of moiRule(css)) if (r.media === null && r.sels.includes(s)) for (const x of r.than.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) m.set(x[1], x[2]);
    return m;
  };
  const ngay = khoi(NGAY);
  const dem = new Map([...ngay, ...khoi(DEM)]);
  for (const [ten, m, san] of [['ngày', ngay, { sang: 6.1, t2bg: 8.3, ochre: 5.3, brass: 4.3, t2panel: 9, t3panel: 7 }], ['đêm', dem, { sang: 6.5, t2bg: 12, ochre: 9.5, brass: 6.5, t2panel: 10, t3panel: 8 }]]) {
    for (const k of ['--ds-sanguine', '--ds-ochre', '--tv-brass', '--edu-card-line', '--edu-t2', '--edu-t3', '--edu-bg-solid', '--edu-panel-bg-solid']) assert.ok(m.has(k), `${ten}: thiếu token ${k}`);
    const t = (a, b) => tuongPhan(m.get(a), m.get(b));
    assert.ok(t('--ds-sanguine', '--edu-panel-bg-solid') >= san.sang, `${ten}: lỗi (sanguine) trên panel ${t('--ds-sanguine', '--edu-panel-bg-solid').toFixed(2)}`);
    assert.ok(t('--edu-t2', '--edu-bg-solid') >= san.t2bg, `${ten}: tiêu đề khung`);
    assert.ok(t('--ds-ochre', '--edu-bg-solid') >= san.ochre, `${ten}: biểu tượng tín hiệu`);
    assert.ok(t('--tv-brass', '--edu-panel-bg-solid') >= san.brass, `${ten}: chấm đồng`);
    assert.ok(t('--edu-t2', '--edu-panel-bg-solid') >= san.t2panel, `${ten}: chữ chip`);
    assert.ok(t('--edu-t3', '--edu-panel-bg-solid') >= san.t3panel, `${ten}: dòng meta`);
  }
});

test('TV-26: thanh tải Python là kính đêm ở cả hai chế độ: chữ ≥ 12:1, phần đầy tách khỏi rãnh ≥ 3:1', () => {
  const hop = khoiTv26('src/components/thanh-tai-python.module.css');
  const mau = (sel, ten) => thuocTinh(hop.find((r) => r.sels.includes(`${CONG_2} ${sel}`)), ten);
  const nen = mau('.hop', 'background');
  assert.ok(tuongPhan(mau('.hop', 'color'), nen) >= 12, 'chữ p');
  assert.ok(tuongPhan(mau('.hop span', 'color'), nen) >= 12, 'chữ phần trăm');
  for (const gia of ['::-webkit-progress-value', '::-moz-progress-bar']) {
    assert.ok(tuongPhan(mau(`.hop progress${gia}`, 'background'), mau('.hop progress', 'background')) >= 3, `phần đầy ${gia} chìm vào rãnh`);
  }
  assert.equal(mau('.hop progress::-webkit-progress-bar', 'background'), mau('.hop progress', 'background'), 'rãnh webkit lệch rãnh gốc');
});
