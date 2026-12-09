/**
 * GIAO DIỆN THỨ HAI — "Đài thiên văn" (`data-theme="thien-van"`).
 *
 * Thêm một giao diện là thêm MỘT TRỤC chọn, và nó hỏng theo năm cách im lặng.
 * Mỗi mục dưới đây canh một cách, kèm phép ablate đã chứng minh nó có răng:
 *
 *  1. SCRIPT TRƯỚC-PAINT chạy trên giá trị localStorage BẤT KỲ. Nó phải chỉ nhận
 *     id trong whitelist — không thì một chuỗi lạ thành thuộc tính trên <html>.
 *     Chạy trong `node:vm`, không so chuỗi regex: so chuỗi không chứng minh được
 *     hành vi (ablate "nhận chuỗi bất kỳ" chỉ lộ ra khi CHẠY).
 *  2. BA NƠI PHẢI KHỚP id: `lib/giao-dien.ts` ⇔ script ⇔ selector trong CSS. Gõ
 *     sai một chữ trong CSS thì theme không bao giờ bật mà không gì báo.
 *  3. CẤU TRÚC TỆP TOKEN: mọi selector bắt đầu `html[data-theme="thien-van"]`
 *     (nếu không, nó đè lên người dùng lofi và trang di sản); khối ngày/đêm chỉ
 *     khai biến; ngày KHÔNG chứa `var()` hay `--st-*` (bí danh trên `body` che
 *     mất nó: code chết); đêm KHÔNG chứa `--edu-scrollbar-thumb` (tính trên
 *     <html>, đặt ở `body.dark` thì không bao giờ tới).
 *  4. ĐÊM KHÔNG RÒ: token nào khối ngày đặt mà `body.dark` của lofi cũng khai
 *     (đặc hiệu cao hơn `html[…]`) thì khối đêm phải khai lại — quên là ban đêm
 *     lofi tràn vào đúng token đó.
 *  5. TƯƠNG PHẢN, cả hai chế độ, TÍNH từ chính tệp CSS (không giữ bảng giá trị
 *     thứ hai). Các sàn nằm trong `scripts/nguong-mot-chieu.json`: chỉ được NÂNG.
 *
 * Giới hạn: đọc CSS TĨNH. Nó chứng minh "token đã khai đúng", không chứng minh
 * "bề mặt nào đó đổi màu" — phần đó là ảnh chụp trình duyệt của từng vòng.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {
  COOKIE_XEM_TRUOC,
  GIAO_DIEN,
  GIAO_DIEN_MAC_DINH,
  KHOA_CHE_DO,
  KHOA_GIAO_DIEN,
  NHAN_GIAO_DIEN,
  SCRIPT_TRUOC_PAINT,
  THIEN_VAN_DOT_2,
  THUOC_TINH,
  THUOC_TINH_DOT,
  datGiaoDien,
  docDotTv,
  laGiaoDien,
  taoScriptTruocPaint,
} from '../../src/lib/giao-dien.ts';
import { moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8');
const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const TV = 'thien-van';
const NGAY = `html[data-theme="${TV}"]:has([data-tv-surface=""])`;
const DEM = `${NGAY} body.dark`;
const SCHEME = `${NGAY}:has(> body.dark)`;
// Vế thứ hai của mỗi khối: màn mới, chỉ khi cổng đợt 2 mở.
const NGAY_2 = `html[data-theme="${TV}"][data-tv-dot="2"]:has([data-tv-surface="2"])`;

// ── SÀN TƯƠNG PHẢN (chỉ được NÂNG — mỗi hằng có một mục trong nguong-mot-chieu.json) ──
const SAN_CHU_NGAY = 5.3;
const SAN_CHU_DEM = 6.2;
const SAN_CHIP_NGAY = 1.35;
const SAN_CHIP_DEM = 1.4;
const SAN_TINT_DEM = 1.12;
const SAN_THANH_CUON = 3.6;

// ── đọc CSS ────────────────────────────────────────────────────────────────
const THEME = boChuThich(doc('public/static/css/theme-thien-van.css'));

function docKhoi(css) {
  const ra = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim().replace(/\s+/g, ' ');
    const dec = {};
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i < 0) continue;
      dec[d.slice(0, i).trim()] = d.slice(i + 1).trim().replace(/\s+/g, ' ');
    }
    ra.push({ sels: sel.split(',').map((s) => s.trim()), dec });
  }
  return ra;
}
const KHOI = docKhoi(THEME);
const khoi = (sel) => KHOI.find((k) => k.sels.includes(sel));

/** Khối đầu tiên của `selector {` trong CSS của lofi (đã bỏ chú thích). */
function khoiLofi(tep, sel) {
  const css = boChuThich(doc(tep));
  const i = css.search(new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  assert.ok(i >= 0, `${tep}: không thấy khối "${sel}"`);
  const m = css.slice(i).match(/\{([^{}]*)\}/);
  return Object.fromEntries(
    m[1]
      .split(';')
      .map((d) => d.split(/:(.*)/s))
      .filter((p) => p.length > 1)
      .map((p) => [p[0].trim(), p[1].trim().replace(/\s+/g, ' ')]),
  );
}
const LOFI_NGAY = { ...khoiLofi('public/static/css/studio-tokens.css', ':root'), ...khoiLofi('public/static/css/edu-theme.css', ':root') };
const LOFI_DEM = { ...khoiLofi('public/static/css/studio-tokens.css', 'body.dark'), ...khoiLofi('public/static/css/edu-theme.css', 'body.dark') };

// ── tương phản WCAG ─────────────────────────────────────────────────────────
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

/**
 * Giá trị của một token trong MỘT chế độ, theo đúng thứ tự trình duyệt áp:
 * đêm = khối đêm của theme → `body.dark` lofi → khối ngày của theme (kế thừa từ
 * <html>) → `:root` lofi. Ngày = khối ngày → `:root` lofi.
 */
function giaTri(ten, che) {
  const ngay = khoi(NGAY).dec;
  const dem = khoi(DEM).dec;
  const nguon = che === 'dem' ? [dem, LOFI_DEM, ngay, LOFI_NGAY] : [ngay, LOFI_NGAY];
  for (const n of nguon) {
    if (n[ten] !== undefined) {
      const v = n[ten];
      const bi = v.match(/^var\((--[\w-]+)\)$/);
      return bi ? giaTri(bi[1], che) : v;
    }
  }
  return undefined;
}
const mau = (ten, che) => {
  const v = giaTri(ten, che);
  assert.match(v ?? '', /^#[0-9a-fA-F]{6}$/, `${che}: ${ten} không giải ra mã màu #rrggbb (ra ${v})`);
  return v;
};

// ═════════════════════════════════════════════════════════════════════════
test('script trước-paint: chỉ nhận id trong whitelist, kể cả khi localStorage bị bơm chuỗi lạ', () => {
  const chay = (luu, { ne = false } = {}) => {
    const thuocTinh = [];
    const lop = {};
    const ctx = {
      localStorage: {
        getItem: (k) => {
          if (ne) throw new Error('bị chặn');
          return k in luu ? luu[k] : null;
        },
      },
      document: {
        body: { classList: { toggle: (c, v) => (lop[c] = v) } },
        documentElement: { setAttribute: (k, v) => thuocTinh.push([k, v]) },
      },
    };
    vm.runInNewContext(SCRIPT_TRUOC_PAINT, ctx);
    return { thuocTinh, lop };
  };

  // đúng: giao diện hợp lệ khác mặc định → đặt thuộc tính
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: TV }).thuocTinh, [[THUOC_TINH, TV]]);

  // sai: mọi giá trị khác KHÔNG được thành thuộc tính
  const LA = [GIAO_DIEN_MAC_DINH, '', 'THIEN-VAN', 'thien-van ', '"><script>alert(1)</script>', '__proto__', 'constructor', 'thien-van,lofi', undefined, null];
  for (const v of LA) {
    assert.deepEqual(chay(v === undefined ? {} : { [KHOA_GIAO_DIEN]: v }).thuocTinh, [], `giá trị ${JSON.stringify(v)} lọt qua whitelist`);
  }

  // hành vi cũ của script không được mất: sáng/tối
  assert.deepEqual(chay({ [KHOA_CHE_DO]: 'dark' }).lop, { dark: true, light: false });
  assert.deepEqual(chay({}).lop, { dark: false, light: true });

  // localStorage ném (chế độ riêng tư) → không ném ra ngoài
  assert.doesNotThrow(() => chay({}, { ne: true }));
});

test('ba nơi khớp id: lib/giao-dien.ts ⇔ script ⇔ selector CSS ⇔ nút chọn', () => {
  assert.ok(GIAO_DIEN.includes(TV), 'danh sách giao diện phải có "thien-van"');
  assert.equal(GIAO_DIEN[0], GIAO_DIEN_MAC_DINH, 'phần tử đầu là mặc định (vắng thuộc tính = lofi)');
  assert.ok(laGiaoDien(TV) && !laGiaoDien('x') && !laGiaoDien(undefined));
  for (const g of GIAO_DIEN) assert.ok(NHAN_GIAO_DIEN[g], `giao diện ${g} thiếu nhãn`);

  // mọi giá trị `data-theme="…"` trong CSS là một id có thật
  const trongCss = [...THEME.matchAll(/data-theme="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(trongCss.length >= 3, 'CSS phải nhắc data-theme ở ít nhất ba selector');
  for (const v of trongCss) assert.ok(laGiaoDien(v) && v !== GIAO_DIEN_MAC_DINH, `CSS nhắc data-theme="${v}" mà danh sách không có`);

  // mọi giao diện KHÁC mặc định có selector riêng trong CSS (không thì chọn mà không đổi gì)
  for (const g of GIAO_DIEN.filter((x) => x !== GIAO_DIEN_MAC_DINH)) {
    assert.ok(THEME.includes(`html[data-theme="${g}"]`), `giao diện ${g} không có selector nào trong theme-thien-van.css`);
  }

  // layout dùng chuỗi script từ nguồn chung, không còn bản chép riêng
  const layout = boChuThich(doc('src/app/layout.tsx'));
  assert.match(layout, /SCRIPT_TRUOC_PAINT/, 'layout.tsx phải nhúng SCRIPT_TRUOC_PAINT');
  assert.ok(!layout.includes("getItem('theme')"), 'layout.tsx vẫn giữ bản chép script sáng/tối');

  // nút chọn liệt kê giao diện từ nguồn chung
  const nut = boChuThich(doc('src/components/ThemePicker.tsx'));
  assert.match(nut, /GIAO_DIEN\.map/, 'ThemePicker phải dựng nhóm radio từ GIAO_DIEN');
  assert.match(nut, /NHAN_GIAO_DIEN\[/, 'ThemePicker phải lấy nhãn từ NHAN_GIAO_DIEN');
});

test('đường tới: nút chọn mount ở khung bài học, bề mặt khai data-tv-surface, tệp token được nạp', () => {
  const chrome = boChuThich(doc('src/components/lesson-chrome/LessonChrome.tsx'));
  assert.match(chrome, /<ThemePicker\s*\/>/, 'LessonChrome không dựng <ThemePicker />');
  assert.match(chrome, /data-tv-surface/, 'khung bài học thiếu data-tv-surface: theme không áp lên đâu cả');

  // VĂN BẢN THÔ, không bóc chú thích: một dòng `// … pages/*.inline.css …` trong
  // PageStyles mở một khối `/*` giả và bộ bóc nuốt mất cả bảng RANK (đã đo).
  const ps = doc('src/components/PageStyles.tsx');
  assert.match(ps, /const THEME_CSS = '\/static\/css\/theme-thien-van\.css';/, 'PageStyles không khai THEME_CSS với đường dẫn đầy đủ của tệp theme');
  // KHÔNG dựng regex từ template literal: `\s` trong template là chữ `s`, regex
  // thành "…:s*(d+)" và không khớp gì (bẫy đã ghi ở AGENTS.md, ca trang 404).
  const hang = (f) => {
    const i = ps.indexOf(`'${f}':`);
    return i < 0 ? NaN : Number(/\d+/.exec(ps.slice(i + f.length + 3))?.[0]);
  };
  assert.ok(Number.isFinite(hang('theme-thien-van.css')) && Number.isFinite(hang('studio-tokens.css')), 'không đọc được hạng trong RANK của PageStyles');
  assert.ok(hang('theme-thien-van.css') > hang('studio-tokens.css'), 'theme phải nạp SAU studio-tokens (cùng đặc hiệu thì file sau thắng)');
  assert.ok(hang('theme-thien-van.css') < hang('edu-responsive.css'), 'lớp co giãn phải vẫn cuối cùng');
  assert.match(ps, /co\(THEME_CSS,/, 'PageStyles không tự thêm tệp theme vào mọi trang');

  // đường tới thứ hai: Tủ sách (có nút) và panel cài đặt của trang chủ
  const tuSach = boChuThich(doc('src/components/bookshelf/BookshelfExtras.tsx'));
  assert.match(tuSach, /<ThemePicker\s*\/>/, 'Tủ sách không dựng <ThemePicker />');
  const shell = doc('src/components/goc-hoc/shell.js');
  const engine = doc('src/components/goc-hoc/engine.js');
  assert.match(shell, /id="tTv"/, 'panel cài đặt của trang chủ thiếu công tắc giao diện (#tTv)');
  assert.match(engine, /import \{[^}]*datGiaoDien[^}]*\} from '@\/lib\/giao-dien'/, 'engine.js không lấy datGiaoDien từ lib/giao-dien');
  // id viết tay trong engine.js phải là id THẬT — gõ sai thì công tắc im lặng ghi một giá trị bị whitelist loại
  const idEngine = [...engine.matchAll(/datGiaoDien\([^)]*?'([a-z-]+)'[^)]*?'([a-z-]+)'/g)].flatMap((m) => [m[1], m[2]]);
  assert.ok(idEngine.length >= 2, 'không đọc được hai id trong lời gọi datGiaoDien của engine.js');
  for (const id of idEngine) assert.ok(laGiaoDien(id), `engine.js dùng id giao diện "${id}" không có trong danh sách`);
});

test('cấu trúc tệp token: mọi selector mở bằng html[data-theme], ngày không var()/--st-*, đêm không thanh cuộn', () => {
  assert.ok(KHOI.length >= 3, `phép đọc CSS ra ${KHOI.length} khối (< 3): bộ đọc hỏng, mọi ca dưới sẽ đạt rỗng`);
  assert.ok(!/@import/.test(THEME), 'theme-thien-van.css không được @import: nó nạp trên MỌI trang, kể cả của người dùng lofi');

  for (const sel of KHOI.flatMap((k) => k.sels)) {
    // ngoại lệ duy nhất: @font-face của phông tự lưu trữ (ca "EB Garamond" ở dưới canh nội dung)
    if (sel === '@font-face') continue;
    assert.ok(sel.startsWith(`html[data-theme="${TV}"]`), `selector "${sel}" không bắt đầu bằng html[data-theme="${TV}"] — nó sẽ đè lên người dùng lofi`);
  }
  const ngay = khoi(NGAY);
  const dem = khoi(DEM);
  const scheme = khoi(SCHEME);
  assert.ok(ngay && dem && scheme, 'thiếu khối ngày / đêm / color-scheme');
  // màn mới (đợt 2) nhận ĐÚNG bộ token đó: cùng khối khai báo, thêm một selector sau cổng
  for (const [ten, k, sel2] of [['ngày', ngay, NGAY_2], ['đêm', dem, `${NGAY_2} body.dark`], ['color-scheme', scheme, `${NGAY_2}:has(> body.dark)`]]) {
    assert.ok(k.sels.includes(sel2), `khối ${ten} thiếu vế đợt 2 "${sel2}": màn mới sẽ không có token`);
  }

  for (const [ten, k] of [['ngày', ngay], ['đêm', dem]]) {
    for (const [d, v] of Object.entries(k.dec)) {
      assert.ok(d.startsWith('--'), `khối ${ten} khai "${d}" — chỉ được khai biến CSS (--*), không áp quy tắc lên phần tử`);
      assert.ok(!/var\(/.test(v), `khối ${ten}: ${d} chứa var() — token dẫn xuất phải khai trên body (resolve tại phần tử khai), không ở html`);
      assert.ok(!d.startsWith('--st-'), `khối ${ten}: ${d} — bí danh --st-* được khai lại trên body nên khai ở đây là code chết; đổi --ds-* là chúng tự đi theo`);
    }
  }
  assert.ok(!('--edu-scrollbar-thumb' in dem.dec), '--edu-scrollbar-thumb không được ở khối đêm: scrollbar-color tính trên <html>, giá trị ở body.dark không bao giờ tới');
  assert.ok('--edu-scrollbar-thumb' in ngay.dec, 'thiếu --edu-scrollbar-thumb (một giá trị cho cả hai chế độ)');
  assert.equal(scheme.dec['color-scheme'], 'dark');
});

test('đêm KHÔNG RÒ: token ngày đặt mà body.dark của lofi cũng khai thì đêm phải khai lại', () => {
  assert.ok(Object.keys(LOFI_DEM).length > 30, `phép đọc body.dark của lofi chỉ ra ${Object.keys(LOFI_DEM).length} token — bộ đọc hỏng`);
  const ngay = khoi(NGAY).dec;
  const dem = khoi(DEM).dec;
  const thieu = Object.keys(ngay).filter((t) => !t.startsWith('--tv-') && t in LOFI_DEM && !(t in dem));
  assert.deepEqual(thieu, [], `đặt ở ngày, lofi-đêm cũng khai, mà đêm của theme quên khai lại: ${thieu.join(', ')} — ban đêm sẽ lấy giá trị của LOFI`);
});

test('tương phản NGÀY: thang chữ, tint, chip code, thanh cuộn', () => {
  const nen = ['--ds-card', '--edu-panel-bg-solid', '--edu-bg-solid', '--edu-card-bg'].map((t) => [t, mau(t, 'ngay')]);
  for (const b of ['t1', 't2', 't3', 't4', 't5', 't6']) {
    for (const [tn, nm] of nen) {
      const r = tuongPhan(mau(`--edu-${b}`, 'ngay'), nm);
      assert.ok(r >= SAN_CHU_NGAY, `ngày: --edu-${b} trên ${tn} chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_NGAY})`);
    }
  }
  // mực và nền phụ mà TRANG KHOÁ HỌC / SiteHeader dùng (--ds-*, không phải --edu-t*)
  for (const m of ['--ds-ink', '--ds-soft']) {
    for (const n of ['--ds-card', '--ds-paper', '--ds-page', '--ds-tint']) {
      const r = tuongPhan(mau(m, 'ngay'), mau(n, 'ngay'));
      assert.ok(r >= SAN_CHU_NGAY, `ngày: ${m} trên ${n} chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_NGAY})`);
    }
  }
  const trang = mau('--ds-card', 'ngay');
  for (const [fg, bg] of [['--ds-ochre', '--ds-ochre-tint'], ['--ds-sanguine', '--ds-sanguine-tint'], ['--ds-violet-deep', '--ds-violet-tint'], ['--ds-violet', '--ds-violet-tint']]) {
    const r = tuongPhan(mau(fg, 'ngay'), mau(bg, 'ngay'));
    assert.ok(r >= 4.5, `ngày: ${fg} trên ${bg} chỉ ${r.toFixed(2)}:1 (AA 4,5)`);
  }
  const chip = mau('--edu-code-inline-bg', 'ngay');
  assert.ok(tuongPhan(chip, trang) >= SAN_CHIP_NGAY, `ngày: chip code tách khỏi thẻ chỉ ${tuongPhan(chip, trang).toFixed(2)}:1 (sàn ${SAN_CHIP_NGAY})`);
  assert.ok(tuongPhan(mau('--edu-t1', 'ngay'), chip) >= 4.5, 'ngày: chữ t1 trên chip code dưới AA');
  const thumb = tuongPhan(mau('--edu-scrollbar-thumb', 'ngay'), mau('--edu-bg-solid', 'ngay'));
  assert.ok(thumb >= SAN_THANH_CUON, `ngày: thanh cuộn trên nền trang chỉ ${thumb.toFixed(2)}:1 (WCAG 1.4.11 đòi 3:1; sàn ${SAN_THANH_CUON})`);
  // một mặt phẳng "đang chọn" mà trùng thẻ thì viền là thứ duy nhất báo — không được mất cả hai
  assert.ok(tuongPhan(mau('--ds-violet-tint', 'ngay'), trang) >= 1.1, 'ngày: tint đang-chọn gần như trùng thẻ');
});

test('tương phản ĐÊM: thang chữ, tint (lofi-đêm vô hình trên thẻ nâu), chip code, thanh cuộn', () => {
  const nen = ['--ds-card', '--edu-panel-bg-solid', '--edu-bg-solid', '--edu-card-bg'].map((t) => [t, mau(t, 'dem')]);
  for (const b of ['t1', 't2', 't3', 't4', 't5', 't6']) {
    for (const [tn, nm] of nen) {
      const r = tuongPhan(mau(`--edu-${b}`, 'dem'), nm);
      assert.ok(r >= SAN_CHU_DEM, `đêm: --edu-${b} trên ${tn} chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_DEM})`);
    }
  }
  // mực và nền phụ mà TRANG KHOÁ HỌC / SiteHeader dùng (--ds-*, không phải --edu-t*)
  for (const m of ['--ds-ink', '--ds-soft']) {
    for (const n of ['--ds-card', '--ds-paper', '--ds-page', '--ds-tint']) {
      const r = tuongPhan(mau(m, 'dem'), mau(n, 'dem'));
      assert.ok(r >= SAN_CHU_DEM, `đêm: ${m} trên ${n} chỉ ${r.toFixed(2)}:1 (sàn ${SAN_CHU_DEM})`);
    }
  }
  const the = mau('--ds-card', 'dem');
  for (const [fg, bg] of [['--ds-ochre', '--ds-ochre-tint'], ['--ds-sanguine', '--ds-sanguine-tint'], ['--ds-violet-deep', '--ds-violet-tint'], ['--ds-violet', '--ds-violet-tint']]) {
    const r = tuongPhan(mau(fg, 'dem'), mau(bg, 'dem'));
    assert.ok(r >= 4.5, `đêm: ${fg} trên ${bg} chỉ ${r.toFixed(2)}:1 (AA 4,5)`);
  }
  // tint của lofi-đêm trên thẻ #2A2416 là 1,00–1,01:1 (vô hình) — theme phải tách được
  for (const t of ['--ds-ochre-tint', '--ds-sanguine-tint', '--ds-violet-tint']) {
    const r = tuongPhan(mau(t, 'dem'), the);
    assert.ok(r >= SAN_TINT_DEM, `đêm: ${t} tách khỏi thẻ chỉ ${r.toFixed(2)}:1 (sàn ${SAN_TINT_DEM})`);
  }
  const chip = mau('--edu-code-inline-bg', 'dem');
  assert.ok(tuongPhan(chip, the) >= SAN_CHIP_DEM, `đêm: chip code tách khỏi thẻ chỉ ${tuongPhan(chip, the).toFixed(2)}:1 (sàn ${SAN_CHIP_DEM})`);
  assert.ok(tuongPhan(mau('--edu-t1', 'dem'), chip) >= 4.5, 'đêm: chữ t1 trên chip code dưới AA');
  const thumb = tuongPhan(mau('--edu-scrollbar-thumb', 'dem'), mau('--edu-bg-solid', 'dem'));
  assert.ok(thumb >= SAN_THANH_CUON, `đêm: thanh cuộn trên nền đêm chỉ ${thumb.toFixed(2)}:1 (sàn ${SAN_THANH_CUON})`);
});

// ═══ CỔNG ĐỢT 2 (#60) ═══════════════════════════════════════════════════════
// Thứ giữ cho người học không thấy một giao diện nửa vời trong lúc nó lên `main`
// từng lát. Năm luật viết: docs/giao-dien-thien-van.md.

/** Chạy script trước-paint trong một trang giả có hũ cookie ghi/xoá được thật. */
function chayCong(script, { giaoDien, cookie = '', search = '', luuNem = false, pathname = '/', hash = '', chanCookie = false } = {}) {
  const hu = new Map(cookie.split('; ').filter(Boolean).map((c) => c.split('=')));
  const daGhi = [];
  const diToi = [];
  const thuocTinh = {};
  const document = {
    body: { classList: { toggle() {} } },
    documentElement: { setAttribute: (k, v) => (thuocTinh[k] = v) },
    get cookie() {
      return [...hu].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(s) {
      daGhi.push(s);
      if (chanCookie) return; // trình duyệt chặn cookie: lời ghi không có tác dụng
      const [cap, ...co] = s.split(';');
      const [k, v] = cap.split('=');
      if (co.includes('max-age=0')) hu.delete(k);
      else hu.set(k, v);
    },
  };
  const localStorage = {
    getItem: (k) => {
      if (luuNem) throw new Error('bị chặn');
      return k === KHOA_GIAO_DIEN ? (giaoDien ?? null) : null;
    },
  };
  const location = { search, pathname, hash, replace: (url) => diToi.push(url) };
  vm.runInNewContext(script, { document, localStorage, location, URLSearchParams });
  // Chỉ nói về cookie XEM TRƯỚC. Cookie lựa chọn `pe-giao-dien` có ca riêng ở dai-thien-van.test.mjs.
  const khac = (c) => !c.startsWith(`${KHOA_GIAO_DIEN}=`);
  return { thuocTinh, diToi, daGhi: daGhi.filter(khac), cookie: document.cookie.split('; ').filter(khac).join('; ') };
}
const XEM_TRUOC = `${COOKIE_XEM_TRUOC}=1`;

test('cổng đợt 2: data-tv-dot chỉ có khi đã chọn thien-van VÀ (hằng số bật HOẶC có cookie xem trước)', () => {
  assert.equal(THIEN_VAN_DOT_2, false, 'cổng đợt 2 phải TẮT trên main cho tới PR bật (TV-91)');
  const BAT = taoScriptTruocPaint(true);
  // [giao diện, hằng số, cookie, data-tv-dot mong đợi]. Hằng số "tắt" chạy đúng script ĐANG SHIP.
  for (const [giaoDien, hang, coCookie, mong] of [
    [undefined, false, false, undefined],
    [undefined, false, true, undefined],
    [undefined, true, false, undefined],
    [undefined, true, true, undefined],
    [TV, false, false, undefined],
    [TV, false, true, '2'],
    [TV, true, false, '2'],
    [TV, true, true, '2'],
  ]) {
    const r = chayCong(hang ? BAT : SCRIPT_TRUOC_PAINT, { giaoDien, cookie: coCookie ? XEM_TRUOC : '' });
    const ca = `giao diện=${giaoDien ?? 'lofi'} hằng số=${hang} cookie=${coCookie}`;
    assert.equal(r.thuocTinh[THUOC_TINH_DOT], mong, ca);
    assert.equal(r.thuocTinh[THUOC_TINH], giaoDien, `${ca}: data-theme không được đổi theo cổng`);
    assert.deepEqual(r.daGhi, [], `${ca}: không có ?tv-thu thì không được ghi cookie`);
  }
});

test('cổng đợt 2: ?tv-thu=1/0 ghi và xoá cookie xem trước; chuỗi lạ không thành cookie hay thuộc tính', () => {
  const mo = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, search: '?tv-thu=1' });
  assert.deepEqual(mo.daGhi, [`${XEM_TRUOC};max-age=31536000;path=/;samesite=lax`]);
  assert.equal(mo.thuocTinh[THUOC_TINH_DOT], '2', 'mở cổng ngay lượt tải mang tham số');

  const dong = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, cookie: `a=1; ${XEM_TRUOC}`, search: '?x=2&tv-thu=0' });
  assert.equal(dong.cookie, 'a=1', '?tv-thu=0 phải xoá đúng cookie xem trước');
  assert.equal(dong.thuocTinh[THUOC_TINH_DOT], undefined);

  // người dùng lofi mở đường xem trước: có cookie, chưa đổi gì trên trang
  const lofi = chayCong(SCRIPT_TRUOC_PAINT, { search: '?tv-thu=1' });
  assert.equal(lofi.cookie, XEM_TRUOC);
  assert.deepEqual(lofi.thuocTinh, {});

  // localStorage bị chặn vẫn gỡ được cookie (máy kẹt ở bản xem trước)
  assert.equal(chayCong(SCRIPT_TRUOC_PAINT, { luuNem: true, cookie: XEM_TRUOC, search: '?tv-thu=0' }).cookie, '');

  for (const search of ['?tv-thu', '?tv-thu=', '?tv-thu=2', '?tv-thu=10', '?tv-thu=1x', '?xtv-thu=1', '?TV-THU=1']) {
    const r = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, search });
    assert.deepEqual([r.daGhi, r.thuocTinh[THUOC_TINH_DOT]], [[], undefined], `search ${search}`);
  }
  for (const cookie of ['pe-tv-thu=0', 'pe-tv-thu=10', 'xpe-tv-thu=1', 'pe-tv-thu=true']) {
    assert.equal(chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, cookie }).thuocTinh[THUOC_TINH_DOT], undefined, `cookie ${cookie}`);
  }
  for (const giaoDien of [GIAO_DIEN_MAC_DINH, 'THIEN-VAN', 'thien-van ', '"><script>', '__proto__']) {
    assert.deepEqual(chayCong(taoScriptTruocPaint(true), { giaoDien, cookie: XEM_TRUOC }).thuocTinh, {}, `giao diện lạ ${giaoDien}`);
  }
});

test('cổng đợt 2: tham số vừa đổi cookie xem trước ở "/" thì chuyển một lần sang "/" không tham số để máy chủ chọn lại phòng', () => {
  const mo = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, search: '?tv-thu=1' });
  assert.deepEqual(mo.diToi, ['/'], 'đã chọn đài từ trước, vừa mở cổng: Góc học đang hiện là bản chọn theo cookie cũ');
  const dong = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, cookie: XEM_TRUOC, search: '?x=2&tv-thu=0', hash: '#y' });
  assert.deepEqual(dong.diToi, ['/?x=2#y'], 'đóng cổng khi đang ở đài; tham số khác và neo được giữ');

  // Không lặp được kể cả khi cookie ghi được trong trang mà không giữ sang lượt tải sau: đích không còn tham số.
  const luotSau = chayCong(SCRIPT_TRUOC_PAINT, { giaoDien: TV, search: new URL(mo.diToi[0], 'http://x').search });
  assert.deepEqual(luotSau.diToi, []);

  for (const [ten, tuyChon] of [
    ['mở khi cookie đã có sẵn', { giaoDien: TV, cookie: XEM_TRUOC, search: '?tv-thu=1' }],
    ['đóng khi vốn không có cookie', { giaoDien: TV, search: '?tv-thu=0' }],
    ['không có tham số', { giaoDien: TV, cookie: XEM_TRUOC }],
    ['người dùng lofi mở', { search: '?tv-thu=1' }],
    ['người dùng lofi đóng', { cookie: XEM_TRUOC, search: '?tv-thu=0' }],
    ['không phải trang chủ', { giaoDien: TV, search: '?tv-thu=1', pathname: '/ide' }],
    ['cookie bị chặn, mở', { giaoDien: TV, search: '?tv-thu=1', chanCookie: true }],
    ['cookie bị chặn, đóng', { giaoDien: TV, search: '?tv-thu=0', chanCookie: true }],
  ]) {
    assert.deepEqual(chayCong(SCRIPT_TRUOC_PAINT, tuyChon).diToi, [], ten);
  }
  // Hằng số bật: máy chủ không còn xét cookie xem trước, tải lại là thừa.
  assert.deepEqual(chayCong(taoScriptTruocPaint(true), { giaoDien: TV, search: '?tv-thu=1' }).diToi, []);
});

test('cổng đợt 2: đổi giao diện đặt/gỡ data-tv-dot cùng lúc với data-theme; docDotTv đọc đúng thuộc tính', () => {
  const attr = new Map();
  const trang = {
    cookie: '',
    documentElement: {
      setAttribute: (k, v) => attr.set(k, v),
      removeAttribute: (k) => attr.delete(k),
      getAttribute: (k) => attr.get(k) ?? null,
    },
  };
  const cu = ['document', 'localStorage'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  Object.defineProperty(globalThis, 'document', { value: trang, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { setItem() {}, removeItem() {} }, configurable: true });
  try {
    datGiaoDien(TV);
    assert.deepEqual([attr.get(THUOC_TINH), docDotTv()], [TV, false], 'cổng tắt, không cookie');
    trang.cookie = XEM_TRUOC;
    datGiaoDien(TV);
    assert.deepEqual([attr.get(THUOC_TINH_DOT), docDotTv()], ['2', true]);
    datGiaoDien(GIAO_DIEN_MAC_DINH);
    assert.deepEqual([[...attr.keys()], docDotTv()], [[], false], 'về lofi phải gỡ cả hai thuộc tính');
  } finally {
    for (const [k, mota] of cu) {
      if (mota) Object.defineProperty(globalThis, k, mota);
      else delete globalThis[k];
    }
  }
});

// ── SỔ ĐỢT 1 ────────────────────────────────────────────────────────────────
// 29 selector và 5 màn người học đang thấy. Mọi thứ NGOÀI sổ phải đứng sau cổng.
const moiTep = (thuMuc, duoi) =>
  readdirSync(`${GOC}${thuMuc}`, { recursive: true })
    .map((p) => `${thuMuc}/${p.replaceAll('\\', '/')}`)
    // `app/pe-config.js/` là một THƯ MỤC mang đuôi tệp
    .filter((p) => duoi.test(p) && !/^public\/(monaco|pyodide)\//.test(p) && statSync(`${GOC}${p}`).isFile());
/** Đếm số lần `re` (cờ g) khớp trong từng tệp. */
function demTheoTep(tep, bien, re) {
  const ra = {};
  for (const t of tep) {
    const n = (bien(doc(t)).match(re) ?? []).length;
    if (n) ra[t] = n;
  }
  return ra;
}
// Bỏ chú thích `//` TRƯỚC `/* */`: một dòng `// … pages/*.inline.css` mở một khối giả (đã đo ở PageStyles).
const boGhiChuMa = (s) => s.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

test('sổ đợt 1: đúng 29 selector của theme đứng ngoài cổng, không cái nào khớp theo sự có mặt', (t) => {
  // `html:not([data-theme="thien-van"])` là luật của LOFI, không phải của theme.
  const boNot = (s) => s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
  const so = {};
  const coMat = [];
  const cssTep = [...moiTep('src', /\.css$/), ...moiTep('public', /\.css$/)];
  assert.ok(cssTep.length >= 40, `chỉ quét được ${cssTep.length} tệp CSS: phép liệt kê hỏng`);
  for (const tep of cssTep) {
    for (const sel of moiRule(doc(tep)).flatMap((r) => r.sels)) {
      const s = boNot(sel);
      if (!/data-theme\s*=\s*["']?thien-van|data-tv-surface/.test(s)) continue;
      if (/\[data-tv-dot=["']?2["']?\]/.test(s)) continue;
      const ten = tep.split('/').pop();
      so[ten] = (so[ten] ?? 0) + 1;
      if (/\[\s*data-tv-surface\s*\]/.test(sel)) coMat.push(`${ten}: ${sel}`);
    }
  }
  const tong = Object.values(so).reduce((a, b) => a + b, 0);
  t.diagnostic(`selector của theme không mang [data-tv-dot="2"]: ${tong} ${JSON.stringify(so)}`);
  assert.ok(tong > 0, 'đếm ra 0 selector: phép đếm hỏng');
  assert.deepEqual(
    so,
    { 'theme-thien-van.css': 3, 'scene-thien-van.css': 17, 'LessonChrome.module.css': 9 },
    'luật CSS mới của theme phải mở bằng html[data-theme="thien-van"][data-tv-dot="2"] (docs/giao-dien-thien-van.md)',
  );
  assert.deepEqual(coMat, [], 'đợt 1 phải khớp `[data-tv-surface=""]`, không khớp theo sự có mặt: nó sẽ chạm màn mới lúc cổng tắt');
});

test('sổ đợt 1: năm màn giữ data-tv-surface="", màn khác khai "2"; JS và máy chủ không lách cổng', () => {
  const ma = moiTep('src', /\.(tsx?|jsx?)$/);
  // thuộc tính JSX, không phải bộ chọn `[data-tv-surface…]` trong chuỗi
  const THUOC = /(?<![[\w-])data-tv-surface(?![\w-])/;
  const dot1 = demTheoTep(ma, boGhiChuMa, new RegExp(`${THUOC.source}=""`, 'g'));
  assert.deepEqual(dot1, {
    'src/app/error.tsx': 1,
    'src/app/ide/IdeClient.tsx': 1,
    'src/app/not-found.tsx': 1,
    'src/components/goc-hoc/StudyRoom.tsx': 1,
    'src/components/lesson-chrome/LessonChrome.tsx': 1,
  });
  // viết trần `data-tv-surface` thì React dựng ra "true": theme tắt im lặng trên màn đó
  const la = demTheoTep(ma, boGhiChuMa, new RegExp(`${THUOC.source}(?!="(2)?")`, 'g'));
  assert.deepEqual(la, {}, 'chỉ được viết data-tv-surface="" (đợt 1) hoặc data-tv-surface="2" (màn mới)');

  // hành vi MỚI hỏi docDotTv(); hai chỗ so thẳng này là của đợt 1 (theme Monaco, công tắc Góc học)
  assert.deepEqual(demTheoTep(ma, boGhiChuMa, /docGiaoDien\(\)\s*[!=]==?\s*['"]thien-van['"]/g), {
    'src/app/ide/IdeClient.tsx': 1,
    'src/components/goc-hoc/engine.js': 1,
  });

  // đường của đài và rewrite `/` chỉ được tồn tại cùng cổng ở máy chủ
  const thieuCong = ({ coDuong, cauHinh }) =>
    coDuong || cauHinh.includes('/dai-thien-van')
      ? [/THIEN_VAN_DOT_2/, /pe-tv-thu|COOKIE_XEM_TRUOC/].filter((re) => !re.test(cauHinh)).map(String)
      : [];
  assert.equal(thieuCong({ coDuong: true, cauHinh: '' }).length, 2, 'phép kiểm cổng máy chủ không có răng');
  assert.equal(thieuCong({ coDuong: false, cauHinh: "destination: '/dai-thien-van'" }).length, 2);
  const cauHinh = ['next.config.ts', 'src/proxy.ts'].filter((p) => existsSync(`${GOC}${p}`)).map((p) => boGhiChuMa(doc(p))).join('\n');
  assert.ok(cauHinh.length > 0, 'không đọc được next.config.ts');
  assert.deepEqual(thieuCong({ coDuong: existsSync(`${GOC}src/app/dai-thien-van`), cauHinh }), [], 'đường /dai-thien-van chưa đứng sau cổng ở máy chủ');
});

// ── PHÔNG TỰ LƯU TRỮ và token đợt 2 (TV-04, #60) ────────────────────────────
const FACES = KHOI.filter((k) => k.sels.includes('@font-face'));
const TRAN_BYTE_FONT = 32 * 1000;

test('EB Garamond: @font-face chỉ same-origin /static/fonts/, một bậc 600, subset ≤ 32 KB, size-adjust', () => {
  assert.equal(FACES.length, 2, 'phải có đúng hai @font-face (latin + vietnamese) — một bậc 600');
  let tong = 0;
  for (const f of FACES) {
    assert.equal(f.dec['font-family'], "'EB Garamond'");
    assert.equal(f.dec['font-weight'], '600', 'chỉ chở bậc 600: bậc khác là byte thừa cho mọi người dùng');
    assert.equal(f.dec['font-display'], 'swap');
    assert.match(f.dec['size-adjust'] ?? '', /^\d+%$/, 'thiếu size-adjust: chữ nhảy cỡ khi font thật thay font dự phòng');
    const urls = [...f.dec.src.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]);
    assert.ok(urls.length >= 1, '@font-face không có src url()');
    for (const u of urls) {
      assert.match(u, /^\/static\/fonts\/[\w./-]+\.woff2$/, `src "${u}" không phải /static/fonts/*.woff2 cùng origin (CSP font-src, và không gửi IP cho bên thứ ba)`);
      assert.ok(!/\.\./.test(u));
      tong += readFileSync(`${GOC}public${u}`).length;
    }
    assert.ok(f.dec['unicode-range'], 'thiếu unicode-range: không có nó thì trình duyệt tải CẢ hai tệp cho mọi trang');
  }
  assert.ok(tong <= TRAN_BYTE_FONT, `font nặng ${tong} B > ${TRAN_BYTE_FONT}`);
  assert.ok(FACES.some((f) => /U\+1EA0/.test(f.dec['unicode-range'])), 'thiếu subset tiếng Việt (U+1EA0-1EF9)');
  assert.ok(existsSync(`${GOC}public/static/fonts/eb-garamond/OFL.txt`), 'thiếu giấy phép OFL.txt cạnh font');
});

test('EB Garamond: lười — không preload ở layout, và không luật nào của lofi dùng họ chữ này', () => {
  assert.ok(!/eb-garamond/i.test(doc('src/app/layout.tsx')), 'layout.tsx preload EB Garamond: mọi người dùng lofi tải font không dùng');
  const cssTep = [...moiTep('src', /\.css$/), ...moiTep('public', /\.css$/)];
  assert.ok(cssTep.length >= 40, `chỉ quét được ${cssTep.length} tệp CSS: phép liệt kê hỏng`);
  const ngoai = [];
  for (const tep of cssTep) {
    for (const r of moiRule(doc(tep))) {
      if (!/EB Garamond/i.test(r.than)) continue;
      for (const s of r.sels) {
        if (s === '@font-face' && tep.endsWith('/theme-thien-van.css')) continue;
        if (!s.includes(`html[data-theme="${TV}"]`)) ngoai.push(`${tep}: ${s}`);
      }
    }
  }
  assert.deepEqual(ngoai, [], 'luật ngoài theme nhắc EB Garamond: lofi sẽ tải font');
});

test('phông của đài: mỗi tệp woff2 có đúng một @font-face trỏ tới, có giấy phép OFL, không chép trùng /static/fonts', () => {
  const css = boChuThich(doc('src/components/dai-thien-van/phong-chu.css'));
  const tro = [...css.matchAll(/url\('\/dai-thien-van\/phong-chu\/([\w-]+\.woff2)'\)/g)].map((m) => m[1]);
  const co = readdirSync(`${GOC}public/dai-thien-van/phong-chu`);
  const woff = co.filter((f) => f.endsWith('.woff2'));
  assert.ok(woff.length > 0, 'thư mục phông rỗng: các phép so dưới sẽ đạt rỗng');
  assert.deepEqual([...tro].sort(), woff.sort(), 'tệp không ai trỏ tới là byte chết trong public/; đường trỏ vào hư không là chữ rơi về phông dự phòng');
  const tinh = moiTep('public/static/fonts', /\.woff2$/).map((p) => readFileSync(`${GOC}${p}`));
  for (const f of woff) {
    const ho = f.replace(/-(latin|vietnamese)-.*$/, '');
    assert.ok(co.includes(`OFL-${ho}.txt`), `${f}: thiếu giấy phép OFL-${ho}.txt (repo công khai)`);
    const b = readFileSync(`${GOC}public/dai-thien-van/phong-chu/${f}`);
    assert.ok(!tinh.some((t) => t.equals(b)), `${f} trùng từng byte với một tệp ở /static/fonts: người dùng theme tải hai lần`);
  }
});

test("'QT Viet' chỉ có hai bậc 400 và 600–900: tệp 700 dán chấm \"i\" vào thân ở cỡ nhãn", () => {
  // Quét MỌI tệp CSS: khai lại mặt 700 ở đâu thì nhãn 14px đậm cũng dính, không riêng phong-chu.css.
  const mat = [...moiTep('src', /\.css$/), ...moiTep('public', /\.css$/)].flatMap((tep) =>
    docKhoi(boChuThich(doc(tep))).filter((k) => k.sels.some((s) => s.endsWith('@font-face')) && /QT Viet/.test(k.dec['font-family'] ?? '')),
  );
  // đúng hai bộ mã (latin + tiếng Việt) cho mỗi bậc; dải 600 900 để xin 700/800 không bị tô đậm giả
  assert.deepEqual(mat.map((m) => m.dec['font-weight']).sort(), ['400', '400', '600 900', '600 900']);
  const tep700 = readdirSync(`${GOC}public/dai-thien-van/phong-chu`).filter((f) => /^be-vietnam-pro-.*-700-/.test(f));
  assert.deepEqual(tep700, [], 'tệp 700 còn trong public/');
});

const DOT_2 = `html[data-theme="${TV}"][data-tv-dot="2"]:has([data-tv-surface])`;

test('token đợt 2: chỉ sau cổng, đêm khai lại đủ, --ds-sketch ấm và đủ tương phản, chữ eyebrow ≥ 4,5:1', () => {
  const ngay = khoi(DOT_2)?.dec;
  const dem = khoi(`${DOT_2} body.dark`)?.dec;
  assert.ok(ngay && dem, 'thiếu khối token đợt 2 (ngày / đêm)');
  assert.deepEqual(Object.keys(dem).sort(), Object.keys(ngay).sort(), 'đêm phải khai lại đúng bộ token của ngày: body.dark của lofi cũng khai --ds-sketch');
  for (const t of ['--ds-sketch', '--tv-eyebrow-bg', '--tv-eyebrow-ink']) {
    for (const k of KHOI.filter((x) => t in x.dec)) {
      assert.ok(k.sels.every((s) => s.includes('[data-tv-dot="2"]')), `${t} khai ở khối đứng ngoài cổng: người đã chọn theme thấy đổi khi cổng tắt`);
    }
  }
  const R = (hex) => parseInt(hex.slice(1, 3), 16);
  const Bl = (hex) => parseInt(hex.slice(5, 7), 16);
  for (const [che, d, san] of [['ngay', ngay, 4.5], ['dem', dem, 5]]) {
    const vien = d['--ds-sketch'];
    assert.ok(R(vien) >= Bl(vien), `${che}: --ds-sketch ${vien} xanh hơn đỏ — lạnh trên giấy kem / nền nâu`);
    for (const n of ['--ds-paper', '--ds-card', '--ds-page']) {
      const r = tuongPhan(vien, mau(n, che));
      assert.ok(r >= san, `${che}: --ds-sketch trên ${n} chỉ ${r.toFixed(2)}:1 (sàn ${san})`);
    }
    const chu = tuongPhan(d['--tv-eyebrow-ink'], d['--tv-eyebrow-bg']);
    assert.ok(chu >= 4.5, `${che}: chữ eyebrow ${chu.toFixed(2)}:1 < 4,5`);
  }
});

// ── SẮC KHOÁ của vỏ bài học và viền thứ bấm được (TV-39, #60) ───────────────
const KHUNG_BAI = 'src/components/lesson-chrome/LessonChrome.module.css';
const ON_GIAN_CACH = 'src/components/python-studio/studio-chrome.module.css';
const DE_ON = 'src/components/python-studio/review-quiz.module.css';
const DONG_Y = 'src/components/python-studio/consent-banner.module.css';
/** Slug đọc từ kiểu của Tủ sách: thêm khoá thứ năm mà quên khai màu thì ca dưới đỏ. */
const KHOA = [...doc('src/components/bookshelf/bookshelf-catalog.ts').match(/export type BookshelfSlug = ([^;]+);/)[1].matchAll(/'([\w-]+)'/g)].map((m) => m[1]);
/** Khoảng cách màu trong OKLab (×100). */
const oklab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => tuyen(parseInt(hex.slice(i, i + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const cachMau = (a, b) => 100 * Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]));
const sacKhoa = (khoa, che) => khoi(`${DOT_2}${che === 'dem' ? ' body.dark' : ''} [data-khoa="${khoa}"]`)?.dec;

test('sắc khoá: đủ mọi khoá × ngày/đêm, mỗi khối đúng hai biến, đọc được trên mọi nền; Database Advanced không trùng Python', () => {
  assert.equal(KHOA.length, 4, `đọc ra ${KHOA.length} khoá từ BookshelfSlug`);
  for (const khoa of KHOA) {
    for (const che of ['ngay', 'dem']) {
      const d = sacKhoa(khoa, che);
      assert.ok(d, `${che}: thiếu khối màu của khoá ${khoa}`);
      assert.deepEqual(Object.keys(d).sort(), ['--tv-khoa', '--tv-khoa-gay'], `${che} ${khoa}: khối chỉ được khai hai biến`);
      // --tv-khoa ban ngày >= 4,5 trên cả bốn nền (dùng được làm chữ); dải gáy là hình khối nên >= 3 trên thanh đầu.
      const nen = che === 'ngay' ? ['--edu-panel-bg-solid', '--ds-card', '--edu-card-bg', '--ds-page'] : ['--edu-panel-bg-solid', '--edu-card-bg'];
      for (const n of nen) {
        const r = tuongPhan(d['--tv-khoa'], mau(n, che));
        assert.ok(r >= 4.5, `${che} ${khoa}: --tv-khoa trên ${n} chỉ ${r.toFixed(2)}:1`);
      }
      for (const n of che === 'ngay' ? ['--edu-panel-bg-solid'] : nen) {
        const r = tuongPhan(d['--tv-khoa-gay'], mau(n, che));
        const san = che === 'ngay' ? 3 : 4.5;
        assert.ok(r >= san, `${che} ${khoa}: --tv-khoa-gay trên ${n} chỉ ${r.toFixed(2)}:1 (sàn ${san})`);
      }
    }
  }
  const e = cachMau(sacKhoa('python', 'ngay')['--tv-khoa'], sacKhoa('database-advanced', 'ngay')['--tv-khoa']);
  assert.ok(e >= 6, `ban ngày sao của Python và Database Advanced cách nhau ΔE ${e.toFixed(1)} (< 6): nhìn như một màu`);
});

test('sắc khoá có đường tới: vỏ bài học mang data-khoa của đúng cuốn sách; ba dấu màu đứng sau cổng, hộp đồng ý không mang màu', () => {
  assert.match(doc('src/components/lesson-chrome/LessonChrome.tsx'), /<div className=\{styles\.chrome\} data-tv-surface="" [^>]*data-khoa=\{khoa\}>/);
  const bai = doc('src/components/python-studio/StudioLesson.tsx');
  assert.match(bai, /<LessonChrome\s+khoa=\{book \?\? undefined\}/);
  assert.equal(bai.match(/const book =/g)?.length, 1, 'đường về và sắc khoá phải dùng CHUNG một phép đối chiếu khoá → cuốn sách');
  assert.match(than(KHUNG_BAI, ' .topBar'), /box-shadow:\s*inset 0 3px 0 var\(--tv-khoa-gay, var\(--tv-brass\)\)/);
  assert.match(than(KHUNG_BAI, ' .lessonContext::before'), /background:\s*var\(--tv-khoa, var\(--tv-brass\)\)/);
  for (const [tep, lop] of [[ON_GIAN_CACH, ' .onGianCach'], [DE_ON, ' .hop']]) {
    assert.match(than(tep, lop), /box-shadow:\s*inset 3px 0 0 var\(--tv-khoa, var\(--tv-brass\)\)/, `${tep}: thiếu gờ khoá`);
  }
  assert.ok(!boChuThich(doc(DONG_Y)).includes('--tv-khoa'), 'hộp xin đồng ý nói về nền tảng, không mang màu khoá');
  for (const tep of [KHUNG_BAI, ON_GIAN_CACH, DE_ON]) {
    const ngoai = moiRule(doc(tep)).filter((r) => r.than.includes('--tv-khoa')).flatMap((r) => r.sels).filter((s) => !s.includes(CUA_2));
    assert.deepEqual(ngoai, [], `${tep}: luật dùng màu khoá đứng ngoài cổng đợt 2`);
  }
});

test('viền thứ bấm được dùng --ds-sketch ≥ 3:1, và không đè viền đúng / sai / đang chọn', () => {
  // [tệp, lớp, lớp trạng thái cùng đứng trên phần tử đó]
  const DICH = [
    [ON_GIAN_CACH, 'onGianCachNut', ['onGianCachDung', 'onGianCachSai']],
    [DE_ON, 'phuongAn', ['daChon', 'laDung', 'laSai']],
    [DE_ON, 'nutPhu', []],
    [DONG_Y, 'chon', []],
  ];
  for (const [tep, lop, trangThai] of DICH) {
    const luat = moiRule(doc(tep))
      .filter((r) => /(^|;|\s)border(-color)?\s*:/.test(r.than))
      .flatMap((r) => r.sels.map((s) => ({ s, than: r.than, media: r.media })))
      .filter((x) => x.s.includes(CUA_2) && new RegExp(`\\.${lop}(?![\\w-])`).test(x.s));
    const nghi = luat.filter((x) => x.media === null);
    assert.equal(nghi.length, 1, `.${lop}: phải có đúng một luật viền lúc nghỉ sau cổng`);
    assert.match(nghi[0].than, /border-color:\s*var\(--ds-sketch\)/, `.${lop}: viền lúc nghỉ không phải --ds-sketch`);
    // luật theme đặc hiệu hơn hover của lofi nên phải khai lại hover, trong guard con trỏ thật
    assert.ok(luat.some((x) => /hover: hover/.test(x.media ?? '') && x.s.includes(':hover') && /var\(--edu-t1\)/.test(x.than)), `.${lop}: mất phản hồi khi trỏ vào`);
    for (const x of luat) {
      for (const t of trangThai) assert.ok(x.s.includes(`:not(.${t})`), `${x.s}: thiếu :not(.${t}) — xoá viền trạng thái của lofi`);
    }
  }
  const tsx = `${doc('src/components/python-studio/OnGianCach.tsx')}\n${doc('src/components/python-studio/ReviewQuiz.tsx')}`;
  for (const t of DICH.flatMap((d) => d[2])) assert.ok(tsx.includes(`.${t}`), `lớp trạng thái ${t} không còn được gắn: danh sách trong ca này đã cũ`);
  // --ds-sketch chỉ khai trong khối đợt 2, không phải trong bộ token chung nên đọc thẳng từ khối đó
  for (const che of ['ngay', 'dem']) {
    const vien = khoi(`${DOT_2}${che === 'dem' ? ' body.dark' : ''}`).dec['--ds-sketch'];
    for (const n of ['--edu-panel-bg-solid', '--edu-card-bg']) {
      const r = tuongPhan(vien, mau(n, che));
      assert.ok(r >= 3, `${che}: viền --ds-sketch trên ${n} chỉ ${r.toFixed(2)}:1 (WCAG 1.4.11)`);
    }
  }
});

// ── VỎ BÀI HỌC của đợt 2 (TV-09, #60): thẻ vellum, eyebrow, tiêu đề, thước đồng ──
const CUA_2 = `html[data-theme="${TV}"][data-tv-dot="2"]`;
const SHELL = 'src/components/lesson-chrome/ShellB.module.css';
const KHUNG = 'src/components/lesson-chrome/LessonChrome.module.css';
/** Rule ngoài @media, đứng sau cổng đợt 2, selector kết thúc bằng `cuoi`. */
const ruleDot2 = (tep, cuoi) => moiRule(doc(tep)).filter((r) => r.media === null && r.sels.some((s) => s.includes(CUA_2) && s.endsWith(cuoi)));
const than = (tep, cuoi) => ruleDot2(tep, cuoi).map((r) => r.than).join(';');
// Cạnh thẻ vellum so với chính thẻ (đo: ngày 1,43, đêm 1,56). Chỉ được NÂNG.
const SAN_KHOI_CODE_VELLUM = 1.4;

test('vỏ bài học: thẻ vellum nền --ds-card đục, cạnh --tv-rule ≥ 1,4:1, bỏ backdrop-filter; chip code cùng cạnh đó', () => {
  const the = than(SHELL, ' .card');
  assert.match(the, /background:\s*var\(--ds-card\)/, 'thẻ rơi về --edu-panel-bg (rgba .97, ngả sang màu thanh)');
  assert.match(the, /border-color:\s*var\(--tv-rule\)/);
  assert.match(the, /[^-]backdrop-filter:\s*none/);
  // chip `code nội tuyến` viền bằng --edu-sidebar-border: dưới theme token đó PHẢI là --tv-rule
  assert.match(doc('src/lib/inline-code.module.css'), /border:\s*1px solid var\(--edu-sidebar-border\)/);
  for (const che of ['ngay', 'dem']) {
    const r = tuongPhan(mau('--tv-rule', che), mau('--ds-card', che));
    assert.ok(r >= SAN_KHOI_CODE_VELLUM, `${che}: cạnh thẻ ${r.toFixed(2)}:1 < ${SAN_KHOI_CODE_VELLUM}`);
    assert.equal(giaTri('--edu-sidebar-border', che), giaTri('--tv-rule', che), `${che}: viền chip code lệch khỏi --tv-rule`);
  }
});

test('vỏ bài học: eyebrow dùng mực ấm --tv-eyebrow-*, tiêu đề EB Garamond đúng bậc 600', () => {
  const eb = than(SHELL, ' .eyebrow');
  assert.match(eb, /background:\s*var\(--tv-eyebrow-bg\)/);
  assert.match(eb, /[^-]color:\s*var\(--tv-eyebrow-ink\)/);
  const tit = than(SHELL, ' .title');
  assert.match(tit, /font-family:\s*'EB Garamond'/);
  assert.match(tit, /font-weight:\s*600/, 'chỉ chở bậc 600: bậc khác là trình duyệt tự làm đậm giả');
  assert.match(tit, /letter-spacing:\s*0;/);
  assert.match(tit, /font-variant-numeric:\s*lining-nums/);
});

test('thước đồng: vạch và con trượt bằng --tv-brass ≥ 3:1 (ngày + đêm), đoạn bằng nhau, vùng chạm của đoạn không đổi', () => {
  const vach = than(KHUNG, ' .segment::before');
  assert.match(vach, /background:\s*var\(--tv-brass\)/, 'vạch phải dùng --tv-brass');
  const truot = ruleDot2(KHUNG, ' .track::after').filter((r) => /background:\s*var\(--tv-brass\)/.test(r.than));
  assert.equal(truot.length, 1, 'con trượt phải là .track::after tô --tv-brass');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(vach + truot[0].than), 'thước không được ghi mã màu');
  // đoạn BẰNG nhau thì con trượt (đi theo phần trăm đều) mới đứng giữa đúng khoảng
  assert.match(than(KHUNG, ' .segment'), /margin-left:\s*0;/, 'còn khe giữa các phần: con trượt lệch khỏi giữa khoảng');
  assert.match(doc(KHUNG), /button\.segment::after\s*\{[^}]*inset:\s*-9px 0/, 'vùng chạm dọc của đoạn bị đổi');
  for (const che of ['ngay', 'dem']) {
    for (const nen of ['--ds-desk', '--edu-panel-bg-solid']) {
      const r = tuongPhan(mau('--tv-brass', che), mau(nen, che));
      assert.ok(r >= 3, `${che}: đồng trên ${nen} ${r.toFixed(2)}:1 < 3 (WCAG 1.4.11)`);
    }
  }
});

// ── BÀI TẬP của đợt 2 (TV-10, #60): đĩa A/B/C, cạnh khối code, ô đang gõ ──
const BAI_TAP = 'src/components/lesson-chrome/exercises/exercises.module.css';
const SAN_VANH_DONG = 3; // vành báo "đang gõ": thành phần giao diện (WCAG 1.4.11)

test('đĩa phương án: đủ bốn trạng thái (composes không đưa luật xuống đĩa), chữ ≥ 4,5:1, viền ≥ 3:1, lofi không đổi', () => {
  const dia = than(BAI_TAP, ' .optionLetter');
  assert.match(dia, /border:[^;]*var\(--tv-brass\)/);
  assert.match(dia, /background:\s*var\(--ds-card\)/);
  assert.match(dia, /[^-]color:\s*var\(--edu-t2\)/);
  for (const [lop, nen] of [['optionSelected', '--ds-violet'], ['optionCorrect', '--st-ok-text'], ['optionWrong', '--st-err-text']]) {
    const t = than(BAI_TAP, ` .${lop} .optionLetter`);
    assert.ok(t.includes(`background: var(${nen})`), `.${lop}: đĩa không đổi sang nền ${nen}`);
    assert.match(t, /[^-]color:\s*var\(--edu-panel-bg-solid\)/, `.${lop}: chữ trên đĩa đặc`);
  }
  // --st-ok-text / --st-err-text là bí danh trên body: phép đo dưới đo token gốc
  const st = doc('public/static/css/studio-tokens.css');
  assert.match(st, /--st-ok-text:\s*var\(--ds-ochre\)/);
  assert.match(st, /--st-err-text:\s*var\(--ds-sanguine\)/);
  for (const che of ['ngay', 'dem']) {
    assert.ok(tuongPhan(mau('--edu-t2', che), mau('--ds-card', che)) >= 4.5, `${che}: chữ đĩa < 4,5:1`);
    assert.ok(tuongPhan(mau('--tv-brass', che), mau('--edu-panel-bg-solid', che)) >= 3, `${che}: viền đĩa < 3:1 trên thẻ phương án`);
    for (const nen of ['--ds-violet', '--ds-ochre', '--ds-sanguine']) {
      const r = tuongPhan(mau('--edu-panel-bg-solid', che), mau(nen, che));
      assert.ok(r >= 4.5, `${che}: chữ trong đĩa trên ${nen} ${r.toFixed(2)}:1 < 4,5`);
    }
  }
  // lofi: dấu chấm còn nguyên trong DOM, và không luật nào NGOÀI cổng chạm hai lớp này
  assert.match(than(BAI_TAP, ' .optionDot'), /display:\s*none/);
  const tsx = doc('src/components/lesson-chrome/exercises/Mcq.tsx');
  assert.match(tsx, /<code className=\{styles\.optionLetter\}>\s*\{opt\.key\}\s*<span className=\{styles\.optionDot\}>\.<\/span>/);
  const ngoai = moiRule(doc(BAI_TAP)).flatMap((r) => r.sels).filter((s) => /\.option(Letter|Dot)\b/.test(s) && !s.includes(CUA_2));
  assert.deepEqual(ngoai, [], 'luật cho đĩa đứng ngoài cổng đợt 2 là đổi lofi');
});

test('khối code/console của bài tập có cạnh --tv-rule; khung đang gõ sáng viền đồng 2px, vành trong textarea còn', () => {
  for (const s of ['.codeCard', '.consoleBlock', '.consolePanel']) {
    assert.ok(ruleDot2(BAI_TAP, ` ${s}`).some((r) => /box-shadow:\s*0 0 0 1px var\(--tv-rule\)/.test(r.than)), `${s}: thiếu cạnh --tv-rule`);
  }
  assert.match(than(BAI_TAP, ' .codeCard:has(textarea:focus)'), /box-shadow:\s*0 0 0 2px var\(--tv-brass\)/);
  const css = boChuThich(doc(BAI_TAP));
  assert.match(css, /\.codeCard\s*\{[^}]*background:\s*var\(--st-code-bg\)/, 'ô soạn mã phải GIỮ nền khối code, không đổi sang giấy');
  assert.match(css, /textarea\.codeBody:focus-visible\s*\{[^}]*outline:\s*3px solid/, 'vành focus 3px trong textarea bị gỡ');
  let canCanh = 0;
  for (const che of ['ngay', 'dem']) {
    assert.ok(tuongPhan(mau('--tv-brass', che), mau('--ds-card', che)) >= SAN_VANH_DONG, `${che}: vành đồng chìm vào thẻ`);
    // đêm nâu trên nâu (1,11:1): đây là chế độ mà cạnh làm việc
    if (tuongPhan(mau('--ds-code-bg', che), mau('--ds-card', che)) >= SAN_KHOI_CODE_VELLUM) continue;
    canCanh += 1;
    for (const mat of ['--ds-card', '--ds-code-bg']) {
      const r = tuongPhan(mau('--tv-rule', che), mau(mat, che));
      assert.ok(r >= SAN_KHOI_CODE_VELLUM, `${che}: cạnh --tv-rule so với ${mat} chỉ ${r.toFixed(2)}:1`);
    }
  }
  assert.ok(canCanh >= 1, 'không chế độ nào cần cạnh: số đo đã đổi, kiểm lại thay vì để ca đạt rỗng');
});

// ── MÀN ĐỌC của đợt 2 (TV-11, #60): bảng, hình, phiếu đoán, sơ đồ, pháo giấy ──
const STUDIO = 'src/components/python-studio/studio-chrome.module.css';
const SAN_DONG_TREN_TINT = 3; // vạch đồng dưới hàng tiêu đề: thành phần giao diện (WCAG 1.4.11)

test('bảng đọc và bảng từng bước: kẻ --tv-rule, tiêu đề --ds-tint + vạch đồng, hàng chẵn --ds-paper, giữ cột "Sau đó"', () => {
  for (const s of ['.readTable th', '.readTable td', '.traceTable th', '.traceTable td']) {
    assert.ok(ruleDot2(STUDIO, ` ${s}`).some((r) => /border-color:\s*var\(--tv-rule\)/.test(r.than)), `${s}: thiếu border-color --tv-rule`);
  }
  for (const s of ['.readTable th', '.traceTable thead th']) {
    assert.ok(ruleDot2(STUDIO, ` ${s}`).some((r) => /background:\s*var\(--ds-tint\)/.test(r.than) && /border-bottom:\s*2px solid var\(--tv-brass\)/.test(r.than)), `${s}: thiếu nền --ds-tint + vạch đồng`);
  }
  for (const s of ['.readTable tbody tr:nth-child(even) td', '.traceTable tbody tr:nth-child(even) td', '.traceTable tbody tr:nth-child(even) th']) {
    assert.ok(ruleDot2(STUDIO, ` ${s}`).some((r) => /background:\s*var\(--ds-paper\)/.test(r.than)), `${s}: thiếu nền hàng chẵn`);
  }
  assert.match(boChuThich(doc(STUDIO)), /\.traceSau\s*\{\s*min-width:\s*12em/, '.traceSau mất min-width 12em');
  for (const che of ['ngay', 'dem']) {
    const tint = mau('--ds-tint', che);
    const paper = mau('--ds-paper', che);
    assert.ok(tuongPhan(mau('--edu-t1', che), tint) >= 4.5, `${che}: chữ tiêu đề bảng dưới AA`);
    assert.ok(tuongPhan(mau('--edu-t2', che), paper) >= 4.5, `${che}: chữ ô hàng chẵn dưới AA`);
    assert.ok(tuongPhan(mau('--edu-t3', che), paper) >= 4.5, `${che}: chữ nhãn hàng, dòng lược dưới AA`);
    assert.ok(tuongPhan(mau('--tv-brass', che), tint) >= SAN_DONG_TREN_TINT, `${che}: vạch đồng trên --ds-tint chìm`);
    assert.ok(tuongPhan(paper, mau('--ds-card', che)) >= 1.01, `${che}: hàng chẵn trùng hẳn thẻ — xen kẽ vô hình`);
  }
});

test('hình nền trắng nằm trong "tờ" (lề + border-box + viền), ban đêm hạ sáng; ô Kết quả có cạnh', () => {
  for (const s of ['.readFigure img', '.theoryFigure img']) {
    const ngay = moiRule(doc(STUDIO)).find((r) => r.sels.some((x) => x.includes(CUA_2) && x.endsWith(` ${s}`)));
    assert.ok(ngay, `${s}: thiếu rule sau cổng đợt 2`);
    assert.match(ngay.than, /box-sizing:\s*border-box/, `${s}: lề cộng max-width 100% là tràn ngang ở màn hẹp`);
    assert.match(ngay.than, /padding:\s*8px/);
    assert.match(ngay.than, /background:\s*var\(--ds-paper\)/);
    assert.match(ngay.than, /border-color:\s*var\(--tv-rule\)/);
    const dem = moiRule(doc(STUDIO)).find((r) => r.sels.some((x) => x.includes('[data-tv-dot="2"] body.dark') && x.endsWith(` ${s}`)));
    assert.ok(dem && /filter:\s*brightness\(0\.8\d*\)/.test(dem.than), `${s}: ban đêm là một mảng trắng giữa thẻ nâu`);
  }
  assert.match(than(STUDIO, ' .readExpected'), /box-shadow:\s*0 0 0 1px var\(--tv-rule\)/);
});

test('phiếu đoán: nền --ds-sanguine-tint viền nét đứt, chữ ≥ 4,5:1 và viền ≥ 3:1 (ngày + đêm)', () => {
  const t = than(STUDIO, ' .tracePredict');
  assert.match(t, /background:\s*var\(--ds-sanguine-tint\)/);
  assert.match(t, /border:\s*1px dashed var\(--ds-sanguine\)/);
  for (const che of ['ngay', 'dem']) {
    const nen = mau('--ds-sanguine-tint', che);
    for (const chu of ['--edu-t1', '--edu-t3']) assert.ok(tuongPhan(mau(chu, che), nen) >= 4.5, `${che}: ${chu} trên phiếu < 4,5:1`);
    assert.ok(tuongPhan(mau('--ds-sanguine', che), nen) >= 3, `${che}: viền phiếu < 3:1`);
  }
});

test('sơ đồ và pháo giấy: nhấn bằng đồng, không mã màu, không thêm chuyển động, pháo vẫn aria-hidden', () => {
  assert.match(than(STUDIO, ' .readDiagramLane'), /border-left-color:\s*var\(--tv-brass\)/);
  assert.match(than(STUDIO, ' .readDiagramSteps li + li::before'), /[^-]color:\s*var\(--tv-brass\)/);
  assert.match(than(STUDIO, ' .burst span'), /font-size:\s*0\b/);
  const sao = than(STUDIO, ' .burst span::before');
  assert.match(sao, /background:\s*var\(--tv-brass\)/);
  // `rotate` riêng, KHÔNG `transform`: pe-fly đang giữ transform của chính span đó
  assert.ok(!/(?:^|[;\s])transform\s*:/.test(sao), 'sao đặt transform là đè quỹ đạo pe-fly');
  const cuaTheme = moiRule(doc(STUDIO)).filter((r) => r.sels.some((x) => x.includes(CUA_2) && /\.(burst|readDiagram\w*)\b/.test(x)));
  assert.ok(cuaTheme.length >= 4, `chỉ đọc được ${cuaTheme.length} rule: bộ đọc hỏng`);
  for (const r of cuaTheme) {
    assert.ok(!/(?:^|[;\s])(animation|transition)\s*:/.test(r.than), `${r.sels.join(', ')}: không thêm chuyển động`);
  }
  assert.match(doc('src/components/python-studio/LessonOverlays.tsx'), /className=\{c\.burst\}\s+aria-hidden="true"/);
});
