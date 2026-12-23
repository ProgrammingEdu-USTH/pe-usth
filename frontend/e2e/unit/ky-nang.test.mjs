// HAI TRỤC: đã đi qua bài và làm được là hai chuyện (src/lib/ky-nang/ky-nang.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { docBangChung } from '../../src/lib/ho-so/bang-chung.ts';
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { DU_AN_NHO } from '../../src/lib/du-an/nho.ts';
import { TIEN_TO_NHAP } from '../../src/lib/nhap-bai.ts';
import { LOCAL_LEARNER } from '../../src/lib/static-courses.ts';
import { BAY_NGAY, PYTHON_NEN, chonDe, xemKyNang } from '../../src/lib/ky-nang/ky-nang.ts';
import { chuMuc, chuNgay, chuTiep, dongSo, tomTatSo } from '../../src/lib/ky-nang/so-tay.ts';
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
  for (const k of PYTHON_NEN) assert.ok(DE.filter((d) => k.bai.some((x) => x.ma === d.bai)).length >= 2, k.id);
});

/* Sổ thật của Đấu trường: chạy đúng nhat-ky.js trên một localStorage giả, rồi đọc lại bằng hồ sơ chung. */
const kho = new Map();
globalThis.localStorage = { getItem: (k) => kho.get(k) ?? null, setItem: (k, v) => kho.set(k, String(v)), removeItem: (k) => kho.delete(k), key: (i) => [...kho.keys()][i] ?? null, get length() { return kho.size; } };
const N = await import('../../public/goc-hoc/may-tinh/arena/nhat-ky.js');
const doc = (bai = {}) => ({ bai, bangChung: docBangChung(null, globalThis.localStorage) });

test('Đấu trường ghi lần đầu tự làm được một lần rồi giữ, và hồ sơ chung đọc được', () => {
  kho.clear();
  const A = 'viet/PY14-di-tre', B = 'viet/PY15-heo-dat';
  N.ghi(A, 'chua-duoc', T0);
  assert.equal(N.docSo().muc[A].dau, undefined, 'chưa làm được thì chưa có ngày');
  N.ghi(A, 'can-goi-y', T0 + NGAY / 2);
  assert.equal(N.docSo().muc[A].dau, undefined, 'xem gợi ý không phải tự làm');
  N.ghi(A, 'tu-lam', T0 + NGAY);
  N.ghi(A, 'tu-lam', T0 + 9 * NGAY);
  assert.deepEqual([N.docSo().muc[A].dau, N.docSo().muc[A].luc], [T0 + NGAY, T0 + 9 * NGAY], '`luc` vẫn là lần gần nhất');
  N.ghi(B, 'tu-lam', T0 + 10 * NGAY);
  assert.equal(xemKyNang(DUYET, doc()).muc, 'nho-lau', 'hai đề khác nhau, cách 9 ngày, dù đề đầu vừa làm lại hôm trước');
  N.ghi(A, 'chua-duoc', T0 + 11 * NGAY);
  const t = xemKyNang(DUYET, doc());
  assert.equal(t.muc, 'nho-lau', 'làm lại mà bỏ dở thì không mất mức đã có');
  assert.deepEqual(t.vuong, [`dau-truong:${A}`]);
});
test('sổ cũ chưa có `dau`: lấy lần làm được còn biết, không bịa ra ngày sớm hơn', () => {
  kho.clear();
  kho.set('pe-dau-truong-v1', JSON.stringify({ v: 1, luot: {}, muc: { 'viet/PY14-di-tre': { k: 'tu-lam', luc: T0, lan: 1, xong: 1 }, 'viet/PY14-lan-tang': { k: 'can-goi-y', luc: T0, lan: 1, xong: 1 } } }));
  N.ghi('viet/PY14-di-tre', 'tu-lam', T0 + 9 * NGAY);
  N.ghi('viet/PY14-lan-tang', 'tu-lam', T0 + 3 * NGAY);
  assert.deepEqual(Object.values(N.docSo().muc).map((x) => x.dau), [T0, T0 + 3 * NGAY]);
});

test('mời thử: đề còn dở trước, đủ bài mới mời, thiếu bài thì nói chờ bài nào, hết đề thì thôi', () => {
  const de = DE.map(({ ma, bai, can, ten }) => ({ ma, bai, can, ten })), het = xong(...CAN_HOC.python_advanced.map((x) => x[0]));
  const moi = (bangChung, bai) => chonDe(DUYET, xem(bangChung, bai), { bai }, de);
  const trong = moi([], {});
  assert.equal(trong.loai, 'cho-bai');
  const thu = moi([], het);
  assert.equal(thu.loai, 'thu');
  const cuaDuyet = de.filter((d) => ['PY14', 'PY15'].includes(d.bai)), sau = cuaDuyet.at(-1);
  assert.notEqual(sau.ma, thu.de.ma);
  assert.deepEqual(moi([lan('dau-truong', `viet/${sau.ma}`, sau.bai, 1, 'chua-duoc')], het), { loai: 'lam-tiep', de: sau });
  assert.equal(moi(cuaDuyet.map((d) => lan('dau-truong', `viet/${d.ma}`, d.bai, 1)), het), null);
  /* Đi từng bài một theo thứ tự khoá: không lúc nào mời đề đòi bài chưa học. */
  for (let n = 0; n <= 18; n++) {
    const bai = xong(...CAN_HOC.python_advanced.slice(0, n).map((x) => x[0]));
    for (const k of PYTHON_NEN) {
      const v = chonDe(k, xemKyNang(k, { bai, bangChung: [] }), { bai }, de);
      if (v.loai === 'thu') assert.ok(v.de.can.every((m) => bai[`python_advanced:${m}`]), `${k.id} sau ${n} bài`);
      else assert.ok(!bai[`python_advanced:${v.ma}`]);
    }
  }
});

test('chữ của sổ: chỉ đúng lần làm, không in ngày khi không biết ngày, không câu nào chê hay giục', () => {
  const TEN = { 'dau-truong:viet/PY14-di-tre': { ten: 'Đếm người đi trễ', href: '/x' } };
  const h = { bai: {}, bangChung: [deLa1, lan('dau-truong', 'viet/PY15-heo-dat', 'PY15', 11, 'sai-lan-dau'), lan('bai-hoc', 'python_advanced/PY14/s4-sandbox', 'PY14', null), lan('dau-truong', 'viet/PY14-la', 'PY14', 12, 'chua-duoc')] };
  const t = xemKyNang(DUYET, h), dong = dongSo(t, h, TEN);
  assert.equal(chuMuc(t, h), 'Còn nhớ sau 11 ngày');
  assert.deepEqual(dong.map((d) => d.chu), ['Tự giải đề “Đếm người đi trễ” ngày 1/12.', 'Tự giải đề ở bài 15 ngày 12/12, sau vài lần sửa.', 'Làm đúng bài tập viết mã trong bài học 14.', 'Còn dở đề ở bài 14.']);
  assert.deepEqual(dong.map((d) => d.vi), h.bangChung.map((b) => `${b.nguon}:${b.muc}`));
  assert.equal(dong[0].href, '/x');
  assert.equal(chuNgay(0), '');
  const cu = { bai: {}, bangChung: [{ ...deLa1, luc: 0 }] };
  assert.equal(dongSo(xemKyNang(DUYET, cu), cu, TEN)[0].chu, 'Tự giải đề “Đếm người đi trễ”.');
  assert.match(chuTiep(xem([deLa1]), T0 + NGAY), /^Từ ngày 8\/12/);
  assert.doesNotMatch(chuTiep(xem([deLa1]), T0 + 8 * NGAY), /Từ ngày/);
  assert.deepEqual([tomTatSo(h).duoc, tomTatSo(h).viec.length], [1, 8]);
  const nguon = ['../../src/lib/ky-nang/so-tay.ts', '../../src/components/so-tay/SoTayView.tsx'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(nguon.replace(/\/\*[\s\S]*?\*\//g, ''), /thành thạo|đã vững|cố lên|còn thiếu|\d+%/i);
});

test('mọi mã trong bảng tên của trang là mã mà nguồn thật sinh ra', () => {
  const trang = readFileSync(new URL('../../src/app/so-tay/page.tsx', import.meta.url), 'utf8');
  for (const khuon of ['dau-truong:${loai}/${d.ma}', 'playground:${d.id}/${h.ten}', 'bai-hoc:python_advanced/${b.ma}/s4-sandbox']) assert.ok(trang.includes(khuon), khuon);
  kho.clear();
  const d = DU_AN_NHO[0];
  kho.set(`pe-du-an:${d.id}`, JSON.stringify({ v: d.phienBan, ham: [{ truot: 0, giup: false, xong: true, luc: T0 }, {}] }));
  kho.set(`${TIEN_TO_NHAP}:${LOCAL_LEARNER}:python_advanced:14`, JSON.stringify({ done: { 's4-sandbox': true } }));
  const muc = docBangChung(null, globalThis.localStorage).map((x) => `${x.nguon}:${x.muc}`);
  assert.deepEqual(muc, ['bai-hoc:python_advanced/PY14/s4-sandbox', `playground:${d.id}/${d.ham[0].ten}`]);
});

test('không đọc được bài đã xong ở máy chủ thì khác với chưa học bài nào', () => {
  const hook = readFileSync(new URL('../../src/components/ho-so/useHoSo.ts', import.meta.url), 'utf8');
  assert.match(hook, /mc\?\.coTienDo \|\| !hasStoredSession/);
  const mc = { chu: null, xongPython: [1], phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0, coKhaoSat: false, coTienDo: true };
  assert.equal(ghepHoSo({ chu: null, kho: null, mayChu: mc }).bai['python_advanced:PY01'].xong, true);
});
