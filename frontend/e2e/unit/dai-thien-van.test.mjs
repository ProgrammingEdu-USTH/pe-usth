/**
 * ĐÀI THIÊN VĂN (#60). Hai nhóm ca:
 *  · lựa chọn giao diện tới được máy chủ: máy chủ không đọc được localStorage, nên lựa chọn được chép sang cookie
 *    `pe-giao-dien`; người dùng lofi không có cookie nào, chuỗi lạ không bao giờ thành cookie;
 *  · số liệu của phòng quan trắc: số ca chấm và số màn là số THẬT của bản dựng, chưa biết tiến độ thì không bịa.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  assert.equal(thoiGianDay(false), 1000);
  assert.equal(thoiGianDay(true), 600);
});
