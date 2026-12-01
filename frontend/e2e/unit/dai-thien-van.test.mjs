/**
 * ĐÀI THIÊN VĂN — phòng quan trắc (`/dai-thien-van`). Mỗi ca là một lời hứa của trang đã từng đo trên trình duyệt:
 * số thật (ca/màn sinh bằng chính buildScreens), không chạm API khi chưa có phiên, sổ chữ đứng trước cảnh, đích ≥ 44px,
 * ngân sách chuyển động (6 vô hạn trên máy tính, 2 ở bố cục danh sách), tài sản đủ và nhẹ.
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

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const TSX = doc('src/components/dai-thien-van/PhongQuanTrac.tsx');
const CSS = boChuThich(doc('src/components/dai-thien-van/phong-quan-trac.module.css'));

test('số ca chấm và số màn là số thật: so-bai.json khớp buildScreens() trên bản dựng 179 bài', () => {
  const moi = demBai(docNguon());
  assert.equal(doc('src/lib/dai-thien-van/so-bai.json'), ghiChuoi(moi), 'so-bai.json cũ — chạy: node scripts/dai-thien-van/dem-bai.mjs');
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

test('đường tới phòng cũ: neo kiểu cũ trên đài chỉ chuyển khi phòng cũ ở đường khác', () => {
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

test('chưa có phiên thì KHÔNG một lời gọi API: apiFetch chỉ nằm trong nhánh đã kiểm hasStoredSession', () => {
  const goi = [...TSX.matchAll(/apiFetch\(/g)];
  assert.equal(goi.length, 1, 'thêm lời gọi mới thì phải đặt nó sau phép chặn phiên và sửa ca này');
  const chan = TSX.indexOf('if (coPhien) {');
  assert.ok(chan > 0 && chan < goi[0].index, 'apiFetch đứng trước phép chặn phiên: khách vãng lai sẽ tự thành tài khoản khách');
  assert.match(TSX, /const coPhien = hasStoredSession\(/);
});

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

test('đích bấm của chữ và nút ≥ 44px', () => {
  const rules = moiRule(CSS).filter((r) => r.media === null);
  for (const sel of ['.nutDau', '.moBai', '.hang', '.o', '.chiDan button']) {
    const r = rules.find((x) => x.sels.includes(sel) && /min-height/.test(x.than));
    assert.ok(r, `${sel} không khai min-height`);
    assert.match(r.than, /min-height\s*:\s*(?:44px|max\(44px|4[4-9]px|5\dpx)/, `${sel}: sàn 44px`);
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

test('tài sản: mọi ảnh và phông trang trỏ tới đều có, ảnh ≤ 400 KB, phông ≤ 260 KB', () => {
  const duong = [...`${TSX}\n${CSS}\n${doc('src/components/dai-thien-van/phong-chu.css')}`.matchAll(/['(`](\/dai-thien-van\/[\w./-]+\.(?:webp|woff2))/g)].map((m) => m[1]);
  const anhTsx = [...TSX.matchAll(/\$\{A\}\/([\w-]+\.webp)/g)].map((m) => `/dai-thien-van/${m[1]}`);
  const tat = [...new Set([...duong, ...anhTsx])];
  assert.ok(tat.length >= 15, `chỉ bóc được ${tat.length} đường: bộ đọc hỏng`);
  let anh = 0;
  let phong = 0;
  for (const d of tat) {
    assert.ok(existsSync(`${GOC}public${d}`), `thiếu tệp public${d}`);
    const n = statSync(`${GOC}public${d}`).size;
    if (d.endsWith('.webp')) anh += n;
    else phong += n;
  }
  assert.ok(anh <= 400 * 1024, `ảnh ${anh} byte`);
  assert.ok(phong <= 260 * 1024, `phông ${phong} byte`);
});

test('một cờ đổi trang chủ: rewrite ở beforeFiles theo DAI_LA_TRANG_CHU, /goc-hoc dùng lại trang phòng lofi', () => {
  const cfg = doc('next.config.ts');
  const co = doc('src/lib/dai-thien-van/cau-hinh.ts');
  assert.match(cfg, /import \{ DAI_LA_TRANG_CHU \} from "\.\/src\/lib\/dai-thien-van\/cau-hinh";/);
  assert.match(cfg, /DAI_LA_TRANG_CHU\s*\? \{\s*source: "\/",\s*missing: \[\{ type: "cookie" as const, key: KHOA_GIAO_DIEN, value: "lofi" \}\],\s*destination: "\/dai-thien-van",/);
  assert.match(co, /export const DAI_LA_TRANG_CHU: boolean = GIAO_DIEN_KHI_CHUA_CHON === 'thien-van';/);
  assert.match(doc('src/app/goc-hoc/page.tsx'), /export \{ default \} from '\.\.\/page';/);
  assert.match(co, /export const PHONG_CU: string = DAI_LA_TRANG_CHU \? '\/goc-hoc' : '\/';/);
});

/* ── nút đổi giao diện (yêu cầu chủ dự án 01/12: người học tự đổi trong cài đặt) ── */

/** Chạy `goi` với document + localStorage giả; trả mọi lần ghi cookie và trạng thái kho. */
function voiTrinhDuyet(kho, cookie, goi) {
  const ghiCookie = [];
  const doc_ = {
    body: { classList: { toggle() {} } },
    documentElement: { setAttribute() {}, removeAttribute() {} },
    get cookie() {
      return cookie;
    },
    set cookie(v) {
      ghiCookie.push(v);
    },
  };
  const ls = {
    getItem: (k) => (k in kho ? kho[k] : null),
    setItem: (k, v) => (kho[k] = String(v)),
    removeItem: (k) => delete kho[k],
  };
  goi(doc_, ls);
  return ghiCookie;
}

const KHI = GIAO_DIEN_KHI_CHUA_CHON;
const KHAC = KHI === 'lofi' ? 'thien-van' : 'lofi';
const DAT = `pe-giao-dien=${KHAC};path=/;samesite=lax;max-age=31536000`;
const XOA = 'pe-giao-dien=;path=/;samesite=lax;max-age=0';

test('chọn giao diện thì máy chủ cũng biết: chọn khác lúc chưa chọn thì ghi cookie, chọn lại thì xoá', () => {
  const kho = {};
  const ghi = voiTrinhDuyet(kho, '', (d, ls) => {
    const cu = { d: globalThis.document, ls: globalThis.localStorage };
    Object.assign(globalThis, { document: d, localStorage: ls });
    try {
      datGiaoDien(KHAC);
      assert.equal(kho[KHOA_GIAO_DIEN], KHAC);
      datGiaoDien(KHI);
      assert.ok(!(KHOA_GIAO_DIEN in kho));
    } finally {
      Object.assign(globalThis, { document: cu.d, localStorage: cu.ls });
    }
  });
  assert.deepEqual(ghi, [DAT, XOA]);
});

test('script trước-paint giữ cookie khớp lựa chọn đã nhớ, và không ghi cookie cho giá trị lạ', () => {
  const chay = (kho, cookie) =>
    voiTrinhDuyet(kho, cookie, (d, ls) => vm.runInNewContext(SCRIPT_TRUOC_PAINT, { document: d, localStorage: ls }));
  // chọn từ trước khi có cookie
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: KHAC }, ''), [DAT]);
  // đã bỏ lựa chọn mà cookie còn
  assert.deepEqual(chay({}, `a=1; pe-giao-dien=${KHAC}`), [XOA]);
  // người chưa chọn gì: không một cookie nào
  assert.deepEqual(chay({}, 'xpe-giao-dien=1'), []);
  assert.deepEqual(chay({ [KHOA_GIAO_DIEN]: 'x;domain=evil' }, ''), []);
});

test('đường đi của nút: `/` theo cookie, đài có mục Cài đặt, công tắc ở Góc học sang đài ngay, đài không quay vòng', () => {
  const cfg = doc('next.config.ts');
  assert.match(cfg, /import \{ KHOA_GIAO_DIEN \} from "\.\/src\/lib\/giao-dien";/);
  assert.match(cfg, /has: \[\{ type: "cookie" as const, key: KHOA_GIAO_DIEN, value: "thien-van" \}\],\s*destination: "\/dai-thien-van",/);
  assert.equal(GIAO_DIEN_KHI_CHUA_CHON === 'lofi' || GIAO_DIEN_KHI_CHUA_CHON === 'thien-van', true);
  assert.match(TSX, /<ThemePicker\s+cheDo=\{false\}\s+nhan="Cài đặt"\s+lopNut=\{css\.nutDau\}\s+lopBang=\{css\.bangGiaoDien\}\s+onDoi=\{\(\) => window\.location\.assign\('\/'\)\}\s+\/>/);
  const bang = moiRule(CSS).find((r) => r.sels.includes('.dau .bangGiaoDien'));
  assert.match(bang?.than ?? '', /--edu-panel-bg-solid: #[0-9A-F]{6}/, 'bảng cài đặt phải có nền đặc');
  assert.match(doc('src/components/goc-hoc/engine.js'), /datGiaoDien\(v\?'thien-van':'lofi'\); if\(v\) location\.assign\('\/'\);/);
  assert.match(doc('src/components/ThemePicker.tsx'), /if \(onDoi\) onDoi\(g\);\s*else router\.refresh\(\);/);
  assert.match(doc('src/app/dai-thien-van/page.tsx'), /phongCu=\{PHONG_LOFI\}/);
  assert.match(doc('src/lib/dai-thien-van/cau-hinh.ts'), /export const PHONG_LOFI = '\/goc-hoc';/);
  assert.equal(chuyenNeoCu('#practice', '/goc-hoc', '/dai-thien-van'), '/goc-hoc#practice');
});

