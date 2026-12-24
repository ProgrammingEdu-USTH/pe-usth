import { strict as assert } from 'node:assert';
import test from 'node:test';

function dungDocumentGia() {
  const daGhi = [];
  globalThis.document = {
    set cookie(v) { daGhi.push(String(v)); },
    get cookie() { return ''; },
  };
  return daGhi;
}

const { danhDauPhien, HAN_DU_PHONG_GIAY } = await (async () => {
  dungDocumentGia();
  return import('../../src/lib/api.ts');
})();

function maxAge(dong) {
  const m = /max-age=(-?\d+)/.exec(dong);
  return m ? Number(m[1]) : null;
}

test('dùng ĐÚNG con số máy chủ nói, không phải 28800 — ca bắt lỗi', () => {
  const ghi = dungDocumentGia();
  danhDauPhien(86_400);
  assert.equal(ghi.length, 1);
  assert.equal(maxAge(ghi[0]), 86_400);
  assert.match(ghi[0], /^pe_has_session=1;/);
  assert.match(ghi[0], /path=\/;/);
  assert.match(ghi[0], /SameSite=Lax/);
});

test('máy chủ không nói thì về hạn dự phòng', () => {
  for (const xau of [undefined, null, '86400', NaN, Infinity, 0, -5, {}]) {
    const ghi = dungDocumentGia();
    danhDauPhien(xau);
    assert.equal(maxAge(ghi[0]), HAN_DU_PHONG_GIAY, `với ${String(xau)}`);
  }
});

test('hạn dự phòng phải NGẮN, không được dài hơn mặc định 8h của máy chủ', () => {
  assert.equal(HAN_DU_PHONG_GIAY, 8 * 3600);
});

test('số lẻ bị làm tròn xuống, cookie không nhận số thực', () => {
  const ghi = dungDocumentGia();
  danhDauPhien(86_400.9);
  assert.equal(maxAge(ghi[0]), 86_400);
});

test('document ném thì không làm sập cả lần refresh', () => {
  globalThis.document = {
    set cookie(_v) { throw new Error('SecurityError'); },
    get cookie() { return ''; },
  };
  assert.doesNotThrow(() => danhDauPhien(86_400));
});
