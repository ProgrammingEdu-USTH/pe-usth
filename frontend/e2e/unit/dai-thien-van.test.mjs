/**
 * ĐÀI THIÊN VĂN (#60) — lựa chọn giao diện tới được máy chủ. Máy chủ không đọc được localStorage, nên lựa chọn được
 * chép sang cookie `pe-giao-dien`; người dùng lofi không có cookie nào, chuỗi lạ không bao giờ thành cookie.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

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
