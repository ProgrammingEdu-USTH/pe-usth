// HAI TRỤC: đã đi qua bài và làm được là hai chuyện (src/lib/ky-nang/ky-nang.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAY_NGAY, MUC, PYTHON_NEN, coMayCham, xemKyNang } from '../../src/lib/ky-nang/ky-nang.ts';
import { DE } from '../../public/goc-hoc/may-tinh/arena/de-theo-bai.js';
import CAN_HOC from '../../src/lib/lo-trinh/can-hoc-truoc.json' with { type: 'json' };

const T0 = Date.UTC(2026, 11, 1), NGAY = BAY_NGAY / 7;
const b = (ma) => ({ khoa: 'python_advanced', ma });
const lan = (nguon, muc, ma, ngay, ketQua = 'tu-lam', them = {}) => ({ nguon, muc, bai: [b(ma)], kieu: 'chay-ma', ketQua, luc: ngay === null ? 0 : T0 + ngay * NGAY, ...them });
const xong = (...ma) => Object.fromEntries(ma.map((m) => [`python_advanced:${m}`, { xong: true, dung: 0, sai: 0, lanDau: null }]));
const DUYET = PYTHON_NEN.find((k) => k.id === 'duyet');
const xem = (bangChung, bai = {}) => xemKyNang(DUYET, { bai, bangChung });
const deLa1 = lan('dau-truong', 'viet/PY14-di-tre', 'PY14', 0);

test('đi qua hết bài mà chưa viết mã thì không thành làm được', () => {
  const r = xem([], xong('PY14', 'PY15'));
  assert.deepEqual([r.xong, r.tong, r.muc], [2, 2, 'dang-tap']);
});
test('trắc nghiệm đúng bao nhiêu câu cũng không lên mức đề lạ', () => {
  const tn = Array.from({ length: 30 }, (_, i) => ({ ...lan('dau-truong', `doan/q14-${i}`, 'PY14', i), kieu: 'tra-loi' }));
  assert.equal(xem(tn).muc, 'dang-tap');
});
test('bài tập trong bài học chưa đủ để lên mức đề lạ; đề lạ thì đủ, kể cả khi sai vài lần trước đó', () => {
  assert.equal(xem([lan('bai-hoc', 'python_advanced/PY14/s4-sandbox', 'PY14', null)]).muc, 'dang-tap');
  assert.equal(xem([{ ...deLa1, ketQua: 'sai-lan-dau' }]).muc, 'de-la');
  assert.equal(xem([{ ...deLa1, ketQua: 'can-goi-y' }]).muc, 'dang-tap');
});
test('nhớ lâu cần một đề khác, cách lần đầu đủ 7 ngày', () => {
  const sau = (ngay) => xem([deLa1, lan('dau-truong', 'viet/PY15-heo-dat', 'PY15', ngay)]);
  assert.equal(sau(6).muc, 'de-la');
  assert.equal(sau(6).henLai, T0 + BAY_NGAY);
  assert.equal(sau(7).muc, 'nho-lau');
  assert.equal(xem([{ ...deLa1, luc: T0 + 30 * NGAY, lucDau: T0 }]).muc, 'de-la', 'làm lại đúng đề cũ không tính');
  assert.equal(xem([deLa1, { ...lan('dau-truong', 'viet/PY15-heo-dat', 'PY15', 30), lucDau: T0 + NGAY }]).muc, 'de-la');
});
test('làm lại đề cũ không làm mất mức đã có, khi nguồn ghi lần đầu', () => {
  const a = { ...deLa1, luc: T0 + 9 * NGAY, lucDau: T0 }, c = lan('dau-truong', 'viet/PY15-heo-dat', 'PY15', 8);
  assert.equal(xem([a, c]).muc, 'nho-lau');
});
test('làm sai về sau không hạ mức, nhưng chỗ vướng hiện ra kèm đúng lần làm', () => {
  const sai = lan('dau-truong', 'viet/PY14-lan-tang', 'PY14', 3, 'chua-duoc');
  const r = xem([deLa1, sai]);
  assert.deepEqual([r.muc, r.vuong], ['de-la', ['dau-truong:viet/PY14-lan-tang']]);
});
test('tìm lỗi trong mã người khác là dấu riêng, không phải mức', () => {
  const r = xem([lan('dau-truong', 'bat/PY14-di-tre', 'PY14', 0)]);
  assert.deepEqual([r.muc, r.docMa.length], ['dang-tap', 1]);
});
test('tám kỹ năng: bài có thật, không bài nào ở hai kỹ năng, kỹ năng nào cũng có ít nhất hai đề lạ', () => {
  const co = new Set(CAN_HOC.python_advanced.map((x) => x[0])), ma = PYTHON_NEN.flatMap((k) => k.bai.map((x) => x.ma));
  assert.ok(ma.every((m) => co.has(m)));
  assert.equal(new Set(ma).size, ma.length);
  for (const k of PYTHON_NEN) {
    const de = DE.filter((d) => k.bai.some((x) => x.ma === d.bai));
    assert.ok(de.length >= 2, k.id);
    assert.ok(coMayCham(k, de.map((d) => ({ bai: [b(d.bai)] }))));
  }
  assert.equal(coMayCham({ id: 'sql', ten: '', bai: [{ khoa: 'database', ma: 'S07' }] }, DE.map((d) => ({ bai: [b(d.bai)] }))), false);
  assert.equal(MUC.length, 4);
});
