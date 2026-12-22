// HỒ SƠ NGƯỜI HỌC: một hồ sơ cho cả web, ghép từ dữ liệu của từng phần.
//
// VÌ SAO CÓ CỔNG NÀY. Lộ trình, Quán Mây, Playground và Đấu trường đều đọc hồ sơ này để gợi ý. Đọc nhầm nháp của tài khoản
// khác, tính một câu sai thành đúng, hay xếp một mục thiếu bài nền lên đầu thì cả bốn phần cùng nói sai với người học.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { docBangChung, maBai } from '../../src/lib/ho-so/bang-chung.ts';
import { dungBanChup } from '../../src/lib/ho-so/chup.ts';
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { canCuaBai, uocLuongLuat, xepHang } from '../../src/lib/ho-so/goi-y.ts';
import { HO_SO_TRONG, KET_QUA } from '../../src/lib/ho-so/kieu.ts';
import { chuTuToken, docKhaoSat, docKhaoSatLuu, ghiKhaoSat, khoaCua } from '../../src/lib/ho-so/kho.ts';
import { khoaNhap } from '../../src/lib/nhap-bai.ts';

function kho(dau = {}) {
  const m = new Map(Object.entries(dau));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
}
const token = (sub, email) => `x.${Buffer.from(JSON.stringify({ sub, email })).toString('base64url')}.y`;
const nhap = (firstTry, them = {}) => JSON.stringify({ code: '', score: { firstTry }, done: {}, ...them });
const KS = { career_target: 'du-lieu', areas: [], skill_detail: [], time: '2-4h', interest: 'music', year: '1' };
const py = (ma) => ({ khoa: 'python_advanced', ma });

test('số bài đổi ra mã bài đúng thứ tự của giáo trình đang phát hành', () => {
  const doc = (t) => JSON.parse(readFileSync(new URL(`../../src/lib/${t}.json`, import.meta.url), 'utf8'));
  const khoa = { python_advanced: doc('curricula').CURRICULA.python_advanced, ...doc('doc-courses') };
  assert.equal(Object.keys(khoa).length, 4);
  for (const [id, c] of Object.entries(khoa)) {
    const ma = c.modules.flatMap((m) => m.lessons).map((l) => (typeof l === 'string' ? l.split(' · ')[0] : l.code));
    assert.ok(ma.length > 20, id);
    ma.forEach((m, i) => assert.equal(maBai(id, i + 1), m, `${id} bài ${i + 1}`));
  }
  assert.equal(maBai('python_advanced', 999), null);
});

test('khảo sát: mã lạ bị bỏ, không làm hỏng câu trả lời còn lại; không còn gì hợp lệ thì là null', () => {
  assert.deepEqual(docKhaoSat({ ...KS, interest: 'yoga', year: 3, areas: ['ai', 'ai', 'x'], skill_detail: ['numpy', 'bay'] }), {
    ...KS, interest: null, year: null, areas: ['ai'], skill_detail: ['numpy'],
  });
  for (const rac of [null, [], 'x', {}, { skipped: true }, { career_target: 'toString' }, { skill_detail: ['constructor'] }]) assert.equal(docKhaoSat(rac), null);
});

test('"Để sau" khác với chưa hỏi, và mỗi tài khoản thật một ngăn', () => {
  const k = kho();
  const an = chuTuToken(token(7, 'an@x.vn')), binh = chuTuToken(token(8, 'binh@x.vn')), khach = chuTuToken(token(9, 'guest_1@guest.local'));
  assert.deepEqual(docKhaoSatLuu(null, k), { khaoSat: null, daHoi: false, luc: 0 });
  assert.equal(ghiKhaoSat(null, an, k, 5), true);
  assert.deepEqual(docKhaoSatLuu(an, k), { khaoSat: null, daHoi: true, luc: 5 });
  ghiKhaoSat(KS, binh, k, 6);
  assert.equal(docKhaoSatLuu(an, k).khaoSat, null);
  assert.equal(docKhaoSatLuu(khach, k).daHoi, false);
  assert.equal(khoaCua(khach), khoaCua(null), 'khách trước và sau khi có phiên khách là cùng một người trên máy');
  assert.equal(chuTuToken('hỏng'), null);
  assert.equal(ghiKhaoSat(KS, null, { setItem() { throw new Error('hết chỗ'); } }), false);
});

test('kết quả lần đầu đọc từ nháp bài, chỉ của người đang dùng máy', () => {
  const k = kho({
    [khoaNhap(7, 'python_advanced', 1)]: nhap({ 's2-mcq-0': true, 's2-mcq-1': true, 's2-mcq-2': false }, { done: { 's4-sandbox': true } }),
    [khoaNhap(7, 'python_advanced', 2)]: nhap({ 's2-mcq-0': false, 's2-mcq-1': false }, { done: { 's2-mcq-1': true, 's4-sandbox': true }, assisted: true }),
    [khoaNhap(8, 'python_advanced', 3)]: nhap({ 's2-mcq-0': true }),
    [khoaNhap(-1, 'database', 19)]: nhap({ 's2-mcq-0': false }, { submitted: true }),
    [khoaNhap(7, 'python_advanced', 4)]: '{hỏng',
    'pe-studio-lesson-v1:7:khoa_la:1': nhap({ a: true }),
  });
  const chu = { id: 7, that: true };
  const bc = docBangChung(chu, k);
  assert.ok(bc.every((b) => KET_QUA.includes(b.ketQua) && b.bai.length === 1));
  assert.deepEqual(bc.filter((b) => b.bai[0].ma === 'PY02').map((b) => b.ketQua), ['chua-duoc', 'sai-lan-dau', 'can-goi-y']);
  assert.equal(new Set(bc.map((b) => b.muc)).size, bc.length, 'mỗi mục một dòng');
  const hs = ghepHoSo({ chu, kho: k, mayChu: null });
  assert.deepEqual(Object.keys(hs.bai).sort(), ['database:S07', 'python_advanced:PY01', 'python_advanced:PY02']);
  assert.equal(hs.bai['python_advanced:PY01'].lanDau, 'dung');
  assert.equal(hs.bai['python_advanced:PY02'].lanDau, 'sai');
  assert.deepEqual(docBangChung(chu, k, [() => { throw new Error('nguồn hỏng'); }, () => [bc[0]]]), [bc[0]]);
});

test('phần ở máy chủ: đúng tài khoản mới dùng, bản khảo sát mới hơn thắng', () => {
  const chu = { id: 7, that: true };
  const mayChu = { chu: 7, xongPython: [1, 2, 999], phanVung: ['py-nen'], khaoSat: { ...KS, interest: 'game' }, daHoi: true, lucKhaoSat: 100 };
  const k = kho();
  const hs = ghepHoSo({ chu, kho: k, mayChu });
  assert.deepEqual([Object.keys(hs.bai).length, hs.phanVung, hs.khaoSat.interest], [2, ['py-nen'], 'game']);
  ghiKhaoSat(KS, chu, k, 200);
  assert.equal(ghepHoSo({ chu, kho: k, mayChu }).khaoSat.interest, 'music');
  ghiKhaoSat(KS, chu, k, 50);
  assert.equal(ghepHoSo({ chu, kho: k, mayChu }).khaoSat.interest, 'game');
  const khac = ghepHoSo({ chu: { id: 8, that: true }, kho: k, mayChu });
  assert.deepEqual(khac, HO_SO_TRONG, 'đổi tài khoản trong cùng tab không được thấy hồ sơ của người trước');
  assert.deepEqual(ghepHoSo({ chu: null, kho: null, mayChu: null }), HO_SO_TRONG);
});

test('gợi ý: thiếu bài nền thì đứng sau và nói thiếu bài nào, hồ sơ trống giữ thứ tự gốc', () => {
  const uv = (id, ma, can = canCuaBai(py(ma))) => ({ loai: 'bai', id, ten: id, can, luyen: [py(ma)] });
  const trong = xepHang(HO_SO_TRONG, [uv('a', 'PD14'), uv('b', 'PY01'), uv('c', 'PY01')]);
  assert.deepEqual(trong.map((g) => g.id), ['b', 'c', 'a']);
  assert.ok(trong[2].thieu.length > 0);
  assert.match(trong[2].lyDo, /^Nên học trước: /);
  assert.equal(trong[0].lyDo, 'Bắt đầu được ngay, không cần học bài nào trước.');
  assert.ok(trong.every((g) => g.nguon === 'luat' && g.diem >= 0 && g.diem <= 1));
});

test('gợi ý: bài từng làm sai lên trước bài đã nắm, và câu lý do nói đúng điều đó', () => {
  const bai = Object.fromEntries(['PY01', 'PY02', 'PY03'].map((m) => [`python_advanced:${m}`, { xong: true, dung: 3, sai: 0, lanDau: 'dung' }]));
  bai['python_advanced:PY02'] = { xong: true, dung: 0, sai: 3, lanDau: 'sai' };
  const hs = { ...HO_SO_TRONG, khaoSat: KS, daHoi: true, bai };
  const g = xepHang(hs, ['PY01', 'PY02', 'PY03'].map((m) => ({ loai: 'on-lai', id: m, ten: m, can: [], luyen: [py(m)] })), { tenBai: (b) => `«${b.ma}»` });
  assert.equal(g[0].id, 'PY02');
  assert.match(g[0].lyDo, /làm sai ở bài «PY02»/);
  assert.equal(xepHang(hs, [{ loai: 'bai', id: 'x', ten: 'x', can: canCuaBai(py('PY03')), luyen: [py('PY03')] }])[0].thieu.length, 0, 'đã học xong thì làm sai cũng không bị khoá');
});

test('gợi ý: tự khai chỉ là lời khai, thua bằng chứng làm sai', () => {
  const khai = { ...HO_SO_TRONG, khaoSat: { ...KS, skill_detail: ['ham-vong-lap'] }, daHoi: true };
  assert.equal(uocLuongLuat(khai).nam(py('PY10')).vi, 'tu-khai');
  const hong = { ...khai, bai: { 'python_advanced:PY10': { xong: false, dung: 0, sai: 2, lanDau: 'sai' } } };
  assert.equal(uocLuongLuat(hong).nam(py('PY10')).vi, 'lam-sai');
  assert.ok(uocLuongLuat({ ...hong, phanVung: ['py-nen'] }).nam(py('PY10')).p > 0.9);
});

test('bản chụp cho trang tĩnh mang đúng mã bài và không mang bằng chứng thô', () => {
  const hs = { ...HO_SO_TRONG, khaoSat: KS, daHoi: true, bai: { 'database:S07': { xong: true, dung: 0, sai: 1, lanDau: 'sai' } }, bangChung: [{ muc: 'x' }] };
  const c = JSON.parse(JSON.stringify(dungBanChup(hs, [], 9)));
  assert.deepEqual(c, { v: 1, luc: 9, khaoSat: KS, daHoi: true, xong: [{ khoa: 'database', ma: 'S07' }], sai: [{ khoa: 'database', ma: 'S07' }], phanVung: [], goiY: [] });
});
