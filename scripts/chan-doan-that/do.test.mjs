// Canh phép đo chẩn đoán: mã sai ở đây do nhóm viết, không có bài của sinh viên nào.
//   node --test scripts/chan-doan-that/do.test.mjs        (cần Python 3 và Pyodide ở frontend/public)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as may from './python.mjs';
import { DE_THAT, deCua } from './de.mjs';
import { doDe } from './do.mjs';
import { tongHop, trung, wilson, lechMoc, bangMd } from './tong-hop.mjs';

const DAY = dirname(fileURLToPath(import.meta.url));
after(may.dongHet);
const bai = (code, them = {}) => { const n = code.trimEnd().split('\n').length; return { code, soDong: n, cacDong: Array.from({ length: n }, (_, i) => i + 1), dongSua: null, dongBan: null, ...them }; };
const py = (ma, vao) => JSON.parse(execFileSync(process.platform === 'win32' ? 'py' : 'python3', ['-c', `import sys,json; sys.path.insert(0, ${JSON.stringify(DAY)}); import chuan_bi as c; v=json.loads(sys.stdin.read()); print(json.dumps(${ma}))`], { input: JSON.stringify(vao), encoding: 'utf8' }));

test('lời giải mẫu của mọi đề đạt chính đề đó, nên không bài đúng nào bị tính là bài sai', async () => {
  for (const ten of Object.keys(DE_THAT)) {
    const [x] = await doDe(ten, [bai(DE_THAT[ten].giai)], may);
    assert.equal(x.loai, 'dat', ten);
    assert.ok(deCua(ten).giai.includes('solve'), ten);
  }
});

test('lời giải mẫu đúng với những chỗ đề hay bị hiểu nhầm', async () => {
  for (const [ten, vao, can] of [
    ['count_strings', [['a', 'bb', 'ccc'], 2], 2], ['average_scores', [[[[100, 1], [100, 3], [100, 4]]]], [140 / 3]],
    ['longest_zigzag_from_start', [[1, 2, 3, 4]], 2], ['zigzag_lengths_from_all_starts', [[1, 3, 2, 5, 6]], [4, 3, 2, 2, 1]],
    ['is_zigzag', [[1, 2, 3, 4]], false], ['is_leap_year', [1900], false], ['list_leap_years', [1996, 8], [1996, 2000, 2004]],
    ['classify_by_edges', [2, 1, 3], 'invalid'], ['pyramid', [3], '3 2 1\n2 1\n1\n'], ['count_bigrams', [['a', 'b', 'a', 'b']], [['a', 'b', 2], ['b', 'a', 1]]],
  ]) {
    const de = deCua(ten), [k] = await may.G.soi([de.giai], { kieu: 'ham', vao: de.vao, ra: null }, [vao]);
    assert.ok(may.S.khop(JSON.parse(k.kq[0].json), can), `${ten}: ${k.kq[0].json}`);
  }
});

test('bài sai một chỗ thì chỉ đúng dòng, bài quên return thì nói kiểu sai, bài sai cả cách làm thì không đoán', async () => {
  const [biên, quên, lạc, lỗi] = await doDe('is_prime', [
    bai('def is_prime(n):\n    for i in range(2, int(n ** 0.5)):\n        if n % i == 0:\n            return False\n    return True\n'),
    bai('def is_prime(n):\n    print(all(n % i for i in range(2, n)))\n'),
    bai('def is_prime(n):\n    return len(str(n)) == 2 and str(n)[1] in "1379"\n'),
    bai('def is_prime(n):\n    for i in range(2, n):\n        if n % i == 0:\n            return False\n    return dung\n'),
  ], may);
  assert.deepEqual([biên.kieu, biên.dong], ['chi-dong', [2]]);
  assert.deepEqual([quên.kieu, quên.dong], ['noi-kieu', undefined]);
  assert.deepEqual([lạc.kieu, lạc.dong], [null, undefined]);
  assert.deepEqual([lỗi.dongPython, lỗi.loiCoDong], [[5], true]);
  for (const x of [biên, quên, lạc, lỗi]) assert.equal(x.ca, true, 'mọi bài sai đều có một đầu vào làm nó sai');
});

test('chỗ người đó đã sửa: đổi dòng nào tính dòng đó, chỉ thêm dòng thì tính hai dòng kề, chú thích và docstring không tính', () => {
  const sai = 'def f(x):\n    """Đề."""\n    # nháp\n    a = 0\n    b = 1\n    return a\n';
  const s = (dung) => py('c.cho_sua(v[0], v[1])', [sai, dung]);
  assert.deepEqual(s(sai.replace('b = 1', 'b = 2')), [5]);
  assert.deepEqual(s(sai.replace('b = 1', 'b = 1\n    c = 2')), [5, 6]);
  assert.deepEqual(s(sai.replace('# nháp', '# khác').replace('Đề.', 'Đề khác.')), []);
});

test('chỉ lấy bài sai chưa ai nộp y hệt mà đạt, và không lấy bài đúng của chính người đó làm bài so sánh', () => {
  const nop = (nguoi, luc, code, status) => ({ student_id: nguoi, submission_timestamp: luc, function_name: 'f', code_snippet: code, status });
  const A = 'def f(x):\n    return x\n', B = 'def f(x):\n    return x + 1\n', C = 'def f(x):\n    y = x * 5\n    return y\n', D = 'def f(x):\n    return x - 1\n';
  const kq = py('c.lay(v, {"f"})', [nop('1', '1', A, 'failed'), nop('1', '2', B, 'passed'), nop('2', '1', C, 'passed'), nop('3', '1', B, 'failed'), nop('3', '2', D, 'failed'), nop('3', '2', D, 'passed'), nop('4', '1', 'def f(x)\n', 'failed')]);
  assert.deepEqual(kq.sai.map((x) => x.code), [A, D], 'B có người đạt nên bỏ; D có một phép thử trượt nên là sai');
  assert.equal(kq.sai[0].maBan, C, 'B giống hơn nhưng là bài của chính người 1');
  assert.deepEqual([kq.sai[0].dongSua, kq.sai[1].dongSua, kq.khongDocDuoc], [[2], null, 1]);
});

test('bảng: trúng tính theo từng bài, mức chỉ bừa lấy trên đúng những bài đó, chưa biết chỗ sửa thì không tính', () => {
  const x = (o) => ({ de: 'f', loai: 'sai', ca: true, soDong: 4, lonPE: 1, lonThu: 2, kieu: null, dongPython: null, dongBan: [1, 2, 3, 4], ...o });
  const ds = [x({ kieu: 'chi-dong', dong: [2], dongSua: [2] }), x({ kieu: 'chi-dong', dong: [1, 3], dongSua: [3] }), x({ kieu: 'chi-dong', dong: [4], dongSua: null }), x({ dongSua: [1, 2, 3, 4], loiCoDong: true }), { de: 'f', loai: 'dat' }];
  assert.deepEqual(trung(ds, (b) => b.dong), { soBai: 2, trung: 0.75, bua: 0.25, soDongChi: 1 });
  const k = tongHop(ds, { khongDocDuoc: 0 });
  assert.deepEqual([k.soBaiSai, k.goiTen.tong, k.goiTen.hoacLoi, k.khongTinh], [4, 3, 4, { dat: 1 }]);
  const [a, b] = wilson(3, 4);
  assert.ok(Math.abs(a - 0.3006) < 1e-3 && Math.abs(b - 0.9544) < 1e-3);
  assert.match(bangMd(k), /3\/4 = 75,0%/);
});

test('--kiem: lệch vì máy chậm thì bỏ qua, lệch vì mã hay dữ liệu đổi thì báo', () => {
  const cu = JSON.parse(readFileSync(join(DAY, 'ket-qua', 'bang.json'), 'utf8')), doi = (f) => { const m = structuredClone(cu); f(m); return lechMoc(m, cu).length; };
  assert.equal(doi((m) => { m.goiTen.dong -= 5; }), 0);
  assert.equal(doi((m) => { m.goiTen.dong -= 20; }), 1);
  assert.equal(doi((m) => { m.viDu.co -= 1; }), 1);
  assert.equal(doi((m) => { m.pe.trung -= 0.1; }), 1);
});

test('bảng đã commit là bảng sinh ra từ số đã commit', () => {
  const doc = (t) => readFileSync(join(DAY, 'ket-qua', t), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(doc('bang.md'), bangMd(JSON.parse(doc('bang.json'))));
});
