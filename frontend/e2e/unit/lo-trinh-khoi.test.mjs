// Bộ hình của bản vẽ hệ thống ở /lo-trinh được TÍNH ra bằng toạ độ: một số hỏng thành `NaN` trong `d` thì trình duyệt bỏ
// cả nét mà không báo lỗi gì, người học chỉ thấy một chỗ trống. Vị trí của khung bao đo bằng trình duyệt thật ở
// `e2e/lo-trinh-bang.spec.ts`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MA_BUOC } from '../../src/lib/lo-trinh/cua-ban.ts';
import { KHOI, O_BAO } from '../../src/lib/lo-trinh/khoi.ts';

const VAT = [...MA_BUOC, 'dichvu'];

test('mỗi phần của hệ thống có đúng một hình và một khung bao', () => {
  assert.deepEqual(Object.keys(KHOI).sort(), [...VAT].sort());
  assert.deepEqual(Object.keys(O_BAO).sort(), [...VAT].sort());
});

test('nét nào cũng là đường SVG hợp lệ, màu nào cũng là mã sáu số', () => {
  for (const ma of VAT) {
    const { mat, net } = KHOI[ma];
    assert.ok(mat.length >= 2, `${ma}: khối phải có ít nhất hai mặt`);
    for (const d of [...mat.map(([x]) => x), ...net]) assert.match(d, /^M-?[\d.]+[ ,-][-\d.\sA-Za-z,]*$/, `${ma}: ${d}`);
    for (const d of [...mat.map(([x]) => x), ...net]) assert.doesNotMatch(d, /NaN|undefined|Infinity|e-/, `${ma}: ${d}`);
    for (const [, mau] of mat) assert.match(mau, /^#[0-9a-f]{6}$/i, `${ma}: ${mau}`);
  }
});
