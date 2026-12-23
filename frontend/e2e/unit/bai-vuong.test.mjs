/**
 * Đem đoạn mã đang vướng ở bài học sang "Thử cho hỏng" (23/12/2026). Đề và lời giải mẫu đọc từ bản dựng THẬT của giáo trình, bộ
 * thử `pe_thu.py` chạy bằng Pyodide THẬT.
 *
 * Canh hai điều: mã đúng của bài thì máy không chê câu nào, và chỉ đúng đoạn mã của người đang ngồi máy được đem ra.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { docBangChung } from '../../src/lib/ho-so/bang-chung.ts';
import { HO_SO_TRONG } from '../../src/lib/ho-so/kieu.ts';
import { khoaNhap } from '../../src/lib/nhap-bai.ts';
import { bocMa, dongDau, lanVuong, maDangVuong } from '../../src/lib/thu-hong/bai-vuong.ts';
import BANG from '../../src/lib/thu-hong/bai-thu.json' with { type: 'json' };

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const { lessons } = JSON.parse(readFileSync(new URL('../../../scripts/pe-da/out/lessons.json', import.meta.url), 'utf8'));
const BAI = Object.fromEntries(lessons.map((l) => [l.lesson_code, l]));
const mau = (ma) => bocMa(BANG[ma], BAI[ma].content_json.step_4.solutionCode);

let py;
let thu;
before(async () => {
  const goc = `${PUBLIC}pyodide/v314.0.7/`;
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  py = await loadPyodide({ indexURL: goc, stdout() {}, stderr() {} });
  await py.loadPackage('numpy', { messageCallback() {} });
  const rieng = py.toPy({});
  py.runPython(readFileSync(`${PUBLIC}static/py/pe_thu.py`, 'utf8'), { globals: rieng });
  rieng.set('__bao', () => {});
  thu = (ma, tuy = {}) => {
    rieng.set('__ma', ma);
    rieng.set('__tuy', JSON.stringify(tuy));
    return JSON.parse(py.runPython('_pe_thu(__ma, __tuy)', { globals: rieng }));
  };
});

test('bảng bài khớp bản dựng, và lời giải mẫu của bài nào cũng qua bộ thử mà không bị chê', () => {
  for (const [ma, b] of Object.entries(BANG)) {
    const l = BAI[ma];
    const s = l.content_json.step_4;
    assert.deepEqual([b.no, l.title.endsWith(` · ${b.ten}`), b.de], [l.sort_order, true, s.task.body], `${ma}: chạy lại scripts/thu-hong/bai-thu.py`);
    assert.deepEqual([b.bien, b.ra], [s.contract.inputVariable, s.contract.resultVariable], ma);
    assert.deepEqual(JSON.parse(py.runPython(`import json; json.dumps(${b.vd})`)), s.tests[0].input, ma);
    const r = thu(mau(ma));
    assert.equal(r.loai, 'xong', `${ma}: ${r.loai}`);
    assert.deepEqual(r.thay.map((t) => t.goi), [], `${ma}: mã đúng mà bị chê`);
    assert.ok(r.hoi.length > 0, `${ma}: không có câu nào để hỏi`);
  }
  // Người mới đứng ở phần này lâu nhất: bài nào có bài tập viết mã thì cũng phải đem ra thử được.
  const thieu = lessons.filter((l) => l.lesson_code.startsWith('PY') && l.content_json.step_4?.tests?.length && !BANG[l.lesson_code]);
  assert.deepEqual(thieu.map((l) => l.lesson_code), []);
});

test('mã nộp sai thường gặp: ba câu hỏi đầu phải chạm chỗ sai', () => {
  const SAI = {
    PY05: 'total = (quantity + 3) * 12',
    PY08: 'price = float(raw)\nmessage = str(round(price, 2))',
    PY12: '# tra kho\namount = stock["P02"]',
    PY14: 'total = 0\nfor weight in weights:\n    if weight > 3:\n        total += weight',
    PY17: 'def solve(data):\n    def add_one():\n        return data\n    callback = add_one\n    return callback() + data',
  };
  for (const [ma, sai] of Object.entries(SAI)) {
    const r = thu(bocMa(BANG[ma], sai));
    const cho = [...r.thay, ...r.hoi];
    const lech = cho.filter((h) => {
      const doi = { ten: BANG[ma].bien ? 'tinh' : 'solve', vao: h.args, ra: '' };
      const dung = thu(mau(ma), { doi }).ra;
      return dung.loai === 'ra' && (h.ra.loai !== 'ra' || h.ra.gt !== dung.gt);
    });
    assert.ok(lech.length > 0, `${ma}: ${cho.map((h) => h.goi).join(' · ')}`);
  }
});

test('chưa viết gì để thử thì không đem ra; đã viết thì giữ nguyên từng chữ', () => {
  const b = BANG.PY14;
  for (const nhap of ['', BAI.PY14.content_json.step_4.starterCode, '# total = 5\n', 'x = 1', 'if total == 3:\n    x = 1', 'total = """a\nb"""'])
    assert.equal(bocMa(b, nhap), null, JSON.stringify(nhap));
  for (const nhap of [BAI.PY17.content_json.step_4.starterCode, 'def solve(data):\n    pass', 'x = 1', 'def khac(a):\n    return a'])
    assert.equal(bocMa(BANG.PY17, nhap), null, JSON.stringify(nhap));
  const ma = bocMa(b, '\n# đếm\ntotal = 0\r\n\nfor w in weights:\n\ttotal += w\n\n');
  assert.ok(ma.startsWith(dongDau(14)));
  assert.ok(ma.endsWith('def tinh(weights):\n    # đếm\n    total = 0\n\n    for w in weights:\n    \ttotal += w\n    return total\n\n\nprint(tinh([2, 3, 4]))\n'), ma);
  assert.ok(bocMa(BANG.PY17, 'def solve(data): return data').includes('\ndef solve(data): return data\n\n\nprint(solve(6))\n'));
});

const khoGia = (o) => ({
  getItem: (k) => o[k] ?? null,
  setItem: () => assert.fail('chỉ được đọc'),
  removeItem: () => assert.fail('chỉ được đọc'),
  key: (i) => Object.keys(o)[i] ?? null,
  get length() { return Object.keys(o).length; },
});
const TOI = { id: 7, that: true };
const nhap = (code, them = {}) => JSON.stringify({ code, submitted: true, done: {}, score: { firstTry: {} }, ...them });
const hoSoTu = (kho, them = {}) => ({ ...HO_SO_TRONG, bangChung: docBangChung(TOI, kho), ...them });
const tim = (o, them) => { const kho = khoGia(o); return maDangVuong(hoSoTu(kho, them), BANG, TOI, kho); };
const K = (no, ai = 7, khoa = 'python_advanced') => khoaNhap(ai, khoa, no);
const TONG = 'total = 0\nfor w in weights:\n    total = w';

test('đem đúng đoạn mã đang vướng của đúng người, kèm mã của lần làm đó', () => {
  const m = tim({ [K(5)]: nhap('total = quantity'), [K(14)]: nhap(TONG), [K(1, -1, 'machine_learning')]: nhap('x = 1') });
  assert.equal(m.ma, 'PY14');
  assert.equal(m.vi, 'bai-hoc:python_advanced/PY14/s4-sandbox');
  assert.equal(m.href, '/lesson/python_advanced?lesson=13');
  assert.ok(m.code.includes('    total = w\n'));
  assert.ok(m.de.includes('từ 3 kg trở lên'));
  // Bài xa nhất chưa có gì để thử, hoặc không nằm trong bảng, thì lùi về bài trước còn thử được.
  assert.equal(tim({ [K(5)]: nhap('total = quantity'), [K(14)]: nhap('x = 1'), [K(60)]: nhap('def solve(d):\n    return d') }).ma, 'PY05');
});

test('không có gì đang vướng thì không mời', () => {
  assert.equal(tim({}), null);
  assert.equal(tim({ [K(14, 8)]: nhap(TONG) }), null, 'nháp của tài khoản khác');
  assert.equal(tim({ [K(14)]: nhap(TONG, { submitted: false }) }), null, 'chưa nộp lần nào');
  assert.equal(tim({ [K(14)]: nhap(TONG, { done: { 's4-sandbox': true } }) }), null, 'đã làm được');
  assert.equal(tim({ [K(14)]: nhap(TONG, { submitted: false, score: { firstTry: { 's2-mcq-0': false } } }) }), null, 'chỉ sai trắc nghiệm');
  assert.equal(tim({ [K(14)]: nhap(TONG) }, { tatGoiY: true }), null, 'đã tắt gợi ý');
  assert.equal(tim({ [K(14)]: '{hỏng' }), null);
  // Đã viết được một bài mã khác của cùng bài học, ở Đấu trường chẳng hạn: hết vướng.
  const kho = khoGia({ [K(14)]: nhap(TONG) });
  const hs = hoSoTu(kho);
  assert.equal(lanVuong(hs).length, 1);
  hs.bangChung.push({ nguon: 'dau-truong', muc: 'viet/PY14-a', bai: [{ khoa: 'python_advanced', ma: 'PY14' }], kieu: 'chay-ma', ketQua: 'tu-lam', luc: 5 });
  assert.equal(maDangVuong(hs, BANG, TOI, kho), null);
  // Hỏng một đề ở Đấu trường không phải là hỏng ở bài học: đừng nói "lần nộp ở bài 14 chưa chạy đúng".
  const xong = khoGia({ [K(14)]: nhap(TONG, { done: { 's4-sandbox': true } }) });
  const hs2 = hoSoTu(xong);
  hs2.bangChung.push({ nguon: 'dau-truong', muc: 'viet/PY14-a', bai: [{ khoa: 'python_advanced', ma: 'PY14' }], kieu: 'chay-ma', ketQua: 'chua-duoc', luc: 5 });
  assert.equal(maDangVuong(hs2, BANG, TOI, xong), null);
  // Nháp bị một thẻ khác xoá hoặc ghi hỏng sau lúc đọc hồ sơ.
  for (const hong of [{}, { [K(14)]: '{hỏng' }]) assert.equal(maDangVuong(hoSoTu(kho), BANG, TOI, khoGia(hong)), null);
});

test('danh sách mẫu có None thì bộ thử vẫn chạy (trước đây cả lượt thử đổ)', () => {
  const r = thu('def dem(ds):\n    n = 0\n    for x in ds:\n        if x is not None:\n            n += 1\n    return n\nprint(dem([1, None, 3]))\n');
  assert.equal(r.loai, 'xong');
  assert.ok(r.hoi.length > 0);
});
