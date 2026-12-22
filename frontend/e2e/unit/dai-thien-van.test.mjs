/**
 * ĐÀI THIÊN VĂN (#60). Hai nhóm ca:
 *  · lựa chọn giao diện tới được máy chủ: máy chủ không đọc được localStorage, nên lựa chọn được chép sang cookie
 *    `pe-giao-dien`; người dùng lofi không có cookie nào, chuỗi lạ không bao giờ thành cookie;
 *  · số liệu của phòng quan trắc: số ca chấm và số màn là số THẬT của bản dựng, chưa biết tiến độ thì không bịa;
 *  · bản thân phòng: đứng sau cổng ở máy chủ, không gọi API khi chưa có phiên, đích ≥ 44px, CSS không rò ra ngoài.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import { demBai, docNguon, ghiChuoi } from '../../../scripts/dai-thien-van/dem-bai.mjs';
import {
  SO_BAI_MO_ON,
  baiKeTiep,
  chuyenNeoCu,
  moTaBai,
  neoPhongCu,
  thoiGianDay,
  trangThaiOn,
} from '../../src/lib/dai-thien-van/quan-trac.ts';
import { GIAO_DIEN_KHI_CHUA_CHON, KHOA_GIAO_DIEN, SCRIPT_TRUOC_PAINT, datGiaoDien } from '../../src/lib/giao-dien.ts';
import { boChuThich, moiRule } from './_css-rule.mjs';

const KHI = GIAO_DIEN_KHI_CHUA_CHON;
const KHAC = KHI === 'lofi' ? 'thien-van' : 'lofi';
const DAT = `pe-giao-dien=${KHAC};path=/;samesite=lax;max-age=31536000`;
const XOA = 'pe-giao-dien=;path=/;samesite=lax;max-age=0';

/** Chạy `goi` với document + localStorage giả; trả mọi lần ghi cookie. */
function voiTrinhDuyet(kho, cookie, goi) {
  const ghiCookie = [];
  const document = {
    body: { classList: { toggle() {} } },
    documentElement: { setAttribute() {}, removeAttribute() {} },
    get cookie() {
      return cookie;
    },
    set cookie(v) {
      ghiCookie.push(v);
    },
  };
  const localStorage = {
    getItem: (k) => (k in kho ? kho[k] : null),
    setItem: (k, v) => (kho[k] = String(v)),
    removeItem: (k) => delete kho[k],
  };
  goi(document, localStorage);
  return ghiCookie;
}

test('chọn giao diện thì máy chủ cũng biết: chọn khác lúc chưa chọn thì ghi cookie, chọn lại thì xoá', () => {
  const kho = {};
  const ghi = voiTrinhDuyet(kho, '', (document, localStorage) => {
    Object.assign(globalThis, { document, localStorage });
    try {
      datGiaoDien(KHAC);
      assert.equal(kho[KHOA_GIAO_DIEN], KHAC);
      datGiaoDien(KHI);
      assert.ok(!(KHOA_GIAO_DIEN in kho));
    } finally {
      delete globalThis.document;
      delete globalThis.localStorage;
    }
  });
  assert.deepEqual(ghi, [DAT, XOA]);

  // Nút chọn chỉ làm mới trang khi cổng đợt 2 mở (trước HOẶC sau khi đổi): đợt 1 và lofi không đổi hành vi.
  const nut = readFileSync(new URL('../../src/components/ThemePicker.tsx', import.meta.url), 'utf8');
  assert.match(
    nut,
    /const truoc = docDotTv\(\);\s*datGiaoDien\(g\);\s*if \(onDoi\) onDoi\(g\);\s*else if \(truoc \|\| docDotTv\(\)\) router\.refresh\(\);/,
  );
  assert.equal(nut.split('router.refresh(').length, 2, 'chỉ một chỗ được làm mới trang, và nó đứng sau cổng');
});

test('script trước-paint giữ cookie khớp lựa chọn đã nhớ, và không ghi cookie cho giá trị lạ', () => {
  const chay = (kho, cookie) =>
    voiTrinhDuyet(kho, cookie, (document, localStorage) =>
      vm.runInNewContext(SCRIPT_TRUOC_PAINT, { document, localStorage, location: { search: '' } }),
    );
  // chọn từ trước khi có cookie
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: KHAC }, ''), [DAT]);
  // đã bỏ lựa chọn mà cookie còn
  assert.deepEqual(chay({}, `a=1; pe-giao-dien=${KHAC}`), [XOA]);
  // người chưa chọn gì: không một cookie nào
  assert.deepEqual(chay({}, 'xpe-giao-dien=1'), []);
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: KHI }, ''), []);
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: 'x;domain=evil' }, ''), []);
});

/* ── số liệu của phòng quan trắc ── */

test('số ca chấm và số màn là số thật: so-bai.json khớp buildScreens() trên bản dựng 179 bài', () => {
  const moi = demBai(docNguon());
  const tep = readFileSync(new URL('../../src/lib/dai-thien-van/so-bai.json', import.meta.url), 'utf8');
  assert.equal(tep.replace(/\r\n/g, '\n'), ghiChuoi(moi), 'so-bai.json cũ — chạy: node scripts/dai-thien-van/dem-bai.mjs');
  const so = Object.values(moi);
  assert.equal(so.length, 179);
  assert.equal(so.filter(([ca]) => ca > 0).length, 143);
  assert.equal(so.reduce((s, [ca]) => s + ca, 0), 480);
  assert.deepEqual(moi.PD14, [4, 11]);
});

test('bài gợi ý: chưa biết tiến độ thì "Bài đầu tiên"; có tiến độ thì bài đầu tiên chưa xong; xong hết thì nói xong', () => {
  const ds = ['A', 'B', 'C'].map((code) => ({ code, title: code, ca: 1, man: 2 }));
  assert.deepEqual(baiKeTiep(ds, null), { loai: 'dau', no: 1, bai: ds[0] });
  assert.deepEqual(baiKeTiep(ds, new Set()), { loai: 'dau', no: 1, bai: ds[0] });
  assert.deepEqual(baiKeTiep(ds, new Set([1, 3])), { loai: 'ke', no: 2, bai: ds[1] });
  assert.deepEqual(baiKeTiep(ds, new Set([2])), { loai: 'ke', no: 1, bai: ds[0] });
  assert.deepEqual(baiKeTiep(ds, new Set([1, 2, 3])), { loai: 'xong' });
});

test('chữ mô tả bài và ôn tập không bịa số', () => {
  assert.equal(moTaBai({ code: 'x', title: 'x', ca: 4, man: 11 }), '4 ca chấm · 11 màn');
  assert.equal(moTaBai({ code: 'x', title: 'x', ca: 0, man: 9 }), 'không có bài chấm · 9 màn');
  assert.equal(moTaBai({ code: 'x', title: 'x', ca: null, man: null }), '');
  assert.equal(trangThaiOn(null), `Mở khi xong ${SO_BAI_MO_ON} bài`);
  assert.equal(trangThaiOn(new Set([1])), `Mở khi xong ${SO_BAI_MO_ON} bài`);
  assert.equal(trangThaiOn(new Set([1, 2, 7])), 'Rút từ 3 bài đã xong');
});

test('đường tới phòng cũ: neo kiểu cũ trên đài chỉ chuyển khi phòng cũ ở đường khác; cú đẩy lần sau ngắn hơn', () => {
  assert.equal(neoPhongCu('/', 'practice'), '/#practice');
  assert.equal(neoPhongCu('/goc-hoc', 'achievements'), '/goc-hoc#achievements');
  assert.equal(chuyenNeoCu('#practice', '/', '/dai-thien-van'), '/#practice');
  assert.equal(chuyenNeoCu('#phone', '/goc-hoc', '/'), '/goc-hoc#phone');
  assert.equal(chuyenNeoCu('#practice', '/', '/'), null, 'phòng cũ chính là trang này: chuyển là lặp vô tận');
  assert.equal(chuyenNeoCu('#lung-tung', '/goc-hoc', '/'), null);
  assert.match(TSX, /addEventListener\('hashchange', chuyen\)/, 'đổi neo khi đang ở đài phải chuyển được sang phòng cũ');
  assert.equal(thoiGianDay(false), 1000);
  assert.equal(thoiGianDay(true), 600);
});

/* ── phòng quan trắc: chữ, cổng, đích bấm ── */

const nguon = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const TSX = nguon('src/components/dai-thien-van/PhongQuanTrac.tsx');
const CSS = boChuThich(nguon('src/components/dai-thien-van/phong-quan-trac.module.css'));

/** Mọi selector của tệp (trừ bước khung hình), tách ở dấu phẩy NGOÀI ngoặc. */
function moiSelector(css) {
  const ra = [];
  const khung = [];
  let dau = '';
  for (const ch of css) {
    if (ch === '{') {
      const s = dau.slice(dau.lastIndexOf(';') + 1).trim();
      if (!khung.includes(true) && !s.startsWith('@')) {
        let sau = 0;
        let muc = '';
        for (const c of `${s},`) {
          if (c === ',' && sau === 0) {
            ra.push(muc.trim());
            muc = '';
            continue;
          }
          if (c === '(') sau++;
          if (c === ')') sau--;
          muc += c;
        }
      }
      khung.push(/^@(-\w+-)?keyframes\b/.test(s));
      dau = '';
    } else if (ch === '}') {
      khung.pop();
      dau = '';
    } else dau += ch;
  }
  return ra;
}

/* ── trang chủ đi theo giao diện đã chọn ── */

test('đường đi của nút: `/` theo cookie và đứng sau cổng, công tắc ở Góc học chỉ chuyển trang khi cổng mở, đài không quay vòng', () => {
  const cfg = nguon('next.config.ts');
  assert.match(cfg, /const chonDai = \{ type: "cookie" as const, key: KHOA_GIAO_DIEN, value: "thien-van" \};/);
  assert.match(cfg, /const xemTruoc = \{ type: "cookie" as const, key: COOKIE_XEM_TRUOC, value: "1" \};/);
  assert.match(cfg, /: \{ source: "\/", has: \[chonDai, \.\.\.\(THIEN_VAN_DOT_2 \? \[\] : \[xemTruoc\]\)\], destination: "\/dai-thien-van" \},/);
  // Đài là trang chủ của người CHƯA chọn thì chỉ khi đợt 2 đã mở.
  assert.match(cfg, /THIEN_VAN_DOT_2 && DAI_LA_TRANG_CHU\s*\? \{ source: "\/", missing: \[\{ \.\.\.chonDai, value: "lofi" \}\]/);
  assert.match(nguon('src/components/goc-hoc/engine.js'), /datGiaoDien\(v\?'thien-van':'lofi'\); if \(v && docDotTv\(\)\) location\.assign\('\/'\);/);
  assert.match(TSX, /<ThemePicker\s+cheDo=\{false\}\s+nhan="Cài đặt"\s+lopNut=\{css\.nutDau\}\s+lopBang=\{css\.bangGiaoDien\}\s+onDoi=\{\(\) => window\.location\.assign\('\/'\)\}\s+\/>/);
  assert.match(nguon('src/app/goc-hoc/page.tsx'), /export \{ default \} from '\.\.\/page';/);
  for (const trang of ['page.tsx', 'phong/page.tsx']) assert.match(nguon(`src/app/dai-thien-van/${trang}`), /phongCu=\{PHONG_LOFI\}/, trang);
  const co = nguon('src/lib/dai-thien-van/cau-hinh.ts');
  assert.match(co, /export const DAI_LA_TRANG_CHU: boolean = GIAO_DIEN_KHI_CHUA_CHON === 'thien-van';/);
  assert.match(co, /export const PHONG_LOFI = '\/goc-hoc';/);
});

test('CSS của phòng chỉ chạm được chính phòng: mọi selector mở đầu bằng một lớp cục bộ', () => {
  const ds = moiSelector(CSS);
  assert.ok(ds.length > 40, `chỉ bóc được ${ds.length} selector: bộ bóc hỏng thì ca này xanh vì rỗng`);
  // Phòng không đứng sau cổng bằng selector (máy chủ giữ cổng), nên đây là thứ giữ nó khỏi rò sang màn khác.
  assert.deepEqual(ds.filter((s) => !/^\.[A-Za-z_]/.test(s)), []);
});

test('đợt 2 còn khoá: đường của đài chỉ có với máy mang cookie xem trước, và rewrite đứng ở beforeFiles', () => {
  const cfg = nguon('next.config.ts');
  assert.match(
    cfg,
    /beforeFiles: \[\s*\.\.\.\(THIEN_VAN_DOT_2\s*\? \[\]\s*: \[\s*\{\s*source: "\/dai-thien-van\/:duong\*",\s*missing: \[xemTruoc\],\s*destination: "\/__khong-co-trang-nay",/,
  );
  assert.match(TSX, /<main className=\{css\.dai\} data-tv-surface="2"/);
});

test('chưa có phiên thì KHÔNG một lời gọi API: apiFetch chỉ nằm trong nhánh đã kiểm hasStoredSession', () => {
  const goi = [...TSX.matchAll(/apiFetch\(/g)];
  assert.equal(goi.length, 1, 'thêm lời gọi mới thì phải đặt nó sau phép chặn phiên và sửa ca này');
  const chan = TSX.indexOf('if (coPhien) {');
  assert.ok(chan > 0 && chan < goi[0].index, 'apiFetch đứng trước phép chặn phiên: khách vãng lai sẽ tự thành tài khoản khách');
  assert.match(TSX, /const coPhien = hasStoredSession\(/);
});

test('đích bấm của chữ và nút ≥ 44px, bảng Cài đặt có nền đặc', () => {
  const rules = moiRule(CSS).filter((r) => r.media === null);
  for (const sel of ['.nutDau', '.moBai', '.hang', '.o', '.chiDan button']) {
    const r = rules.find((x) => x.sels.includes(sel) && /min-height/.test(x.than));
    assert.ok(r, `${sel} không khai min-height`);
    assert.match(r.than, /min-height\s*:\s*(?:44px|max\(44px|4[4-9]px|5\dpx)/, `${sel}: sàn 44px`);
  }
  // Đài không nạp bộ token của trang khoá: thiếu dòng này thì bảng "Cài đặt" trong suốt.
  const bang = rules.find((r) => r.sels.includes('.dau .bangGiaoDien'));
  assert.match(bang?.than ?? '', /--edu-panel-bg-solid: #[0-9A-F]{6}/);
});

/* ── phòng quan trắc: cảnh và chuyển động ── */

test('sổ quan trắc (chữ) đứng trước cảnh trong DOM, mọi vật bấm được là liên kết có tên', () => {
  const so = TSX.indexOf('aria-label="Sổ quan trắc"');
  const canh = TSX.indexOf('<div className={css.canh}>');
  assert.ok(so > 0 && canh > so, 'cảnh đứng trước sổ: thứ tự Tab đi qua tranh trước chữ');
  for (const lop of ['css.sach', 'css.keDo', 'css.thai', 'css.soHoc', 'css.lo']) {
    const i = TSX.indexOf(lop, canh);
    assert.ok(i > 0, `thiếu vật ${lop}`);
    const mo = TSX.lastIndexOf('<Link', i);
    const dong = TSX.indexOf('</Link>', i);
    assert.ok(mo > canh && dong > i, `${lop} không phải liên kết`);
    assert.ok(TSX.slice(mo, dong).includes('css.nhan'), `${lop} không mang nhãn tên`);
  }
});

test('ngân sách chuyển động: 6 hoạt ảnh vô hạn trên máy tính, ≤ 2 ở bố cục danh sách, giảm chuyển động thì đứng', () => {
  const vh = moiRule(CSS).filter((r) => r.media === null && /\binfinite\b/.test(r.than)).flatMap((r) => r.sels);
  assert.deepEqual(vh.sort(), ['.bui b', '.den', '.lap b'], 'thêm hoạt ảnh vô hạn mới thì tính lại ngân sách');
  const dem = (lop) => {
    const i = TSX.indexOf(`css.${lop}`);
    const j = TSX.indexOf('</span>', i);
    return (TSX.slice(i, j).match(/<b style/g) ?? []).length;
  };
  assert.equal(dem('lap') + dem('bui') + 1, 6, '3 lớp sao + 2 lớp bụi + 1 đèn');
  // bố cục danh sách: chỉ giữ tranh, lối ra, lớp sao (2 lớp)
  assert.match(CSS, /\.canh > :not\(\.tranh\):not\(\.lo\):not\(\.lap\):not\(\.troi\) \{ display: none; \}/);
  assert.match(CSS, /\.lap b:nth-child\(3\) \{ display: none; \}/);
  const rm = CSS.slice(CSS.indexOf('@media (prefers-reduced-motion: reduce)'));
  for (const s of ['.lap b', '.bui b', '.den', '.vong']) assert.ok(rm.includes(`${s} {`), `giảm chuyển động chưa tắt ${s}`);
  assert.match(CSS, /\.dai\[data-tinh\] \.lap b, \.dai\[data-tinh\] \.bui b, \.dai\[data-tinh\] \.den \{ animation-play-state: paused; \}/);
});

test('tài sản: mọi ảnh và phông trang trỏ tới đều có; mỗi ảnh ≤ 400 KB, tổng ảnh ≤ 420 KB, phông ≤ 260 KB', () => {
  const chu = `${TSX}\n${CSS}\n${nguon('src/components/dai-thien-van/phong-chu.css')}`;
  const duong = [...chu.matchAll(/['(`](\/dai-thien-van\/[\w./-]+\.(?:webp|woff2))/g)].map((m) => m[1]);
  const anhTsx = [...TSX.matchAll(/\$\{A\}\/([\w-]+\.webp)/g)].map((m) => `/dai-thien-van/${m[1]}`);
  const tat = [...new Set([...duong, ...anhTsx])];
  assert.equal(tat.filter((d) => d.endsWith('.webp')).length, 8, 'phòng dùng đúng 8 ảnh');
  // 8 ảnh + 8 phông. Từng là 18: hai tệp 'QT Viet' 700 đã gỡ (hinting dán chấm "i" vào thân). Đây là sàn
  // chống bộ đọc hỏng, không phải ngưỡng chất lượng.
  assert.ok(tat.length >= 16, `chỉ bóc được ${tat.length} đường: bộ đọc hỏng`);
  let anh = 0;
  let phong = 0;
  for (const d of tat) {
    const tep = new URL(`../../public${d}`, import.meta.url);
    assert.ok(existsSync(tep), `thiếu tệp public${d}`);
    const n = statSync(tep).size;
    if (d.endsWith('.webp')) {
      assert.ok(n <= 400 * 1024, `${d}: ${n} byte`);
      anh += n;
    } else phong += n;
  }
  assert.ok(anh <= 420 * 1024, `ảnh ${anh} byte`);
  assert.ok(phong <= 260 * 1024, `phông ${phong} byte`);
});

test('đài đánh thức máy chủ như Góc học; liên kết về trang chủ gọi đúng tên phòng nó dẫn tới', () => {
  for (const trang of ['page.tsx', 'phong/page.tsx']) assert.match(nguon(`src/app/dai-thien-van/${trang}`), /<DanhThucMayChu \/>/, trang);
  const ten = nguon('src/components/dai-thien-van/TenNoiVe.tsx');
  assert.match(ten, /<span className=\{css\.chiLofi\}>Góc học<\/span>/);
  assert.match(ten, /<span className=\{css\.chiDai\}>Đài thiên văn<\/span>/);
  // Mặc định (lofi, hoặc theme khi cổng đợt 2 đóng) chỉ thấy "Góc học"; mọi luật đổi đứng sau cổng.
  const rules = moiRule(boChuThich(nguon('src/components/dai-thien-van/ten-noi-ve.module.css')));
  const CONG = ':global(html[data-theme="thien-van"][data-tv-dot="2"])';
  assert.deepEqual(
    rules.map((r) => [r.sels.join(), /display:\s*([\w-]+)/.exec(r.than)?.[1]]),
    [['.chiDai', 'none'], [`${CONG} .chiLofi`, 'none'], [`${CONG} .chiDai`, 'inline']],
  );
  for (const tep of ['src/components/ui/LofiRoomChrome.tsx', 'src/app/may-tinh/ComputerFrame.tsx']) {
    const s = nguon(tep);
    assert.match(s, /<TenNoiVe \/>/, tep);
    assert.doesNotMatch(s, />\s*(?:← )?Góc học\s*</, `${tep} còn chữ ghi cứng`);
  }
});

test('404 của đài không bị giữ một ngày: header cache của ảnh và phông chỉ gửi cho máy được vào', () => {
  const cfg = nguon('next.config.ts');
  const khoi = /\.\.\.\["\/dai-thien-van\/[^\]]*\]\.map\(\(source\) => \(\{[\s\S]*?\}\)\),/.exec(cfg)?.[0] ?? '';
  assert.match(khoi, /max-age=86400/);
  assert.match(khoi, /\.\.\.\(THIEN_VAN_DOT_2 \? \{\} : \{ has: \[xemTruoc\] \}\),/);
  // Cùng một điều kiện với rewrite trả 404: hai bản chép là hai thứ trôi lệch được.
  assert.equal(cfg.match(/const xemTruoc = /g)?.length, 1);
  assert.match(cfg, /source: "\/dai-thien-van\/:duong\*",\s*missing: \[xemTruoc\],/);
});
