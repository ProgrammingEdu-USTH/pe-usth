// Cổng "món nào cũng gắn bài" (check-gan-bai.mjs): chạy trên dữ liệu thật, rồi gieo từng loại lỗi vào hàm `xet`.
import assert from 'node:assert/strict';
import test from 'node:test';

import { CHUA_CO_BAI, giaoTrinh, moiMon, xet } from './check-gan-bai.mjs';

const giao = giaoTrinh();
const that = await moiMon();
const mon = (id, ...ma) => ({ id, bai: ma.map((m) => ({ khoa: 'python_advanced', ma: m })) });

test('dữ liệu thật: 0 lỗi, và đọc đủ cả bảy nhóm', () => {
  const { bang, loi } = xet(that, giao, CHUA_CO_BAI);
  assert.deepEqual(loi, []);
  assert.equal(bang.length, 7);
  // Đếm từ đúng tệp nguồn: cổng đọc sót một kiểu khai đề (`challenge('id'`) từng cho ra 5 đề thay vì đủ.
  const viet = that.find((n) => n.nhom.includes('đề viết mã') && n.nhom.includes('người thật'));
  assert.ok(viet.mon.length >= 11, `chỉ đọc thấy ${viet.mon.length} đề`);
  assert.equal(new Set(that.flatMap((n) => n.mon.map((m) => m.id))).size, bang.reduce((s, b) => s + b.tong, 0), 'mã món trùng nhau');
});

test('món không có mã bài là lỗi, và "chưa có bài" không được tính là đã gắn', () => {
  const a = xet([{ nhom: 'x', mon: [mon('a', 'PY01'), mon('b')] }], giao, {});
  assert.equal(a.loi.length, 1);
  assert.match(a.loi[0], /^b: không có mã bài/);
  const b = xet([{ nhom: 'x', mon: [mon('a', 'PY01'), mon('b')] }], giao, { b: 'chưa soạn' });
  assert.deepEqual(b.loi, []);
  assert.deepEqual([b.bang[0].gan, b.bang[0].tong, b.bang[0].chuaCoBai], [1, 2, 1]);
});

test('mã bài lạ là lỗi, kể cả khi món còn mã khác đúng', () => {
  assert.match(xet([{ nhom: 'x', mon: [mon('a', 'PY01', 'PY99')] }], giao, {}).loi[0], /PY99/);
  // Mã đúng nhưng khai nhầm khoá cũng dẫn người học tới bài không có thật.
  assert.equal(xet([{ nhom: 'x', mon: [{ id: 'a', bai: [{ khoa: 'database', ma: 'PY01' }] }] }], giao, {}).loi.length, 1);
});

test('danh sách ngoại lệ chỉ được ngắn lại', () => {
  assert.match(xet([{ nhom: 'x', mon: [mon('a', 'PY01')] }], giao, { a: 'cũ' }).loi[0], /gỡ khỏi/);
  assert.match(xet([{ nhom: 'x', mon: [mon('a', 'PY01')] }], giao, { z: 'món đã xoá' }).loi[0], /không còn món này/);
});

test('nhóm đọc ra 0 món là lỗi', () => {
  assert.match(xet([{ nhom: 'x', mon: [] }], giao, {}).loi[0], /0 món/);
});
