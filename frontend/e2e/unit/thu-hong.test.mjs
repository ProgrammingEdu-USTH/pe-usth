/**
 * "Thử cho hỏng" ở /ide (23/12/2026): máy tự chọn vài đầu vào đáng hỏi từ chính mã người học dán vào, người học nói kết quả
 * phải là gì, máy chạy thật rồi chỉ ra chỗ lệch.
 *
 * Bộ thử `pe_thu.py` chạy bằng Pyodide THẬT của trang, nạp đúng như worker nạp. Con số "lộ bao nhiêu hàm lỗi" không nằm ở đây
 * mà ở `scripts/thu-hong/do.py`; tệp này canh những điều người học thấy: hỏi đúng chỗ, không nói oan, không đứng máy.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { thuTrongTrinhDuyet } from '../../src/lib/thu-hong/chay.ts';
import { cungDoan, sachMa } from '../../src/lib/thu-hong/doan-ma.ts';
import * as noi from '../../src/lib/thu-hong/loi-noi.ts';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
let thu;
let trongPy;
before(async () => {
  const goc = `${PUBLIC}pyodide/v314.0.7/`;
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: goc, stdout() {}, stderr() {} });
  const rieng = py.toPy({});
  py.runPython(readFileSync(`${PUBLIC}static/py/pe_thu.py`, 'utf8'), { globals: rieng });
  rieng.set('__bao', () => {});
  thu = (ma, tuy = {}) => {
    rieng.set('__ma', ma);
    rieng.set('__tuy', JSON.stringify(tuy));
    return JSON.parse(py.runPython('_pe_thu(__ma, __tuy)', { globals: rieng }));
  };
  trongPy = (bieu) => py.runPython(bieu);
});

/** Một đại diện cho mỗi thứ máy có thể trả lời, gom lại để kiểm lời nói. */
const MAU = {
  loi: 'def trung_binh(diem):\n    return sum(diem) / len(diem)\nprint(trung_binh([7, 8]))\n',
  lau: 'def dem_nguoc(n):\n    while n != 0:\n        n = n - 1\n    return "xong"\nprint(dem_nguoc(3))\n',
  quenTra: 'def lon_hon(a, b):\n    if a > b:\n        return a\n    elif b > a:\n        return b\nprint(lon_hon(2, 5))\n',
  nho: 'def them(mon, gio=[]):\n    gio.append(mon)\n    return gio\nprint(them("trà"))\n',
};
const goi = (r) => r.hoi.map((h) => h.goi);

test('hỏi đúng chỗ ranh giới có trong mã, không hỏi bừa', () => {
  assert.ok(goi(thu('def xep_loai(diem):\n    if diem > 5:\n        return "Đạt"\n    return "Trượt"\nprint(xep_loai(8))\n')).includes('xep_loai(5)'));
  const giam = thu('def tra(tong):\n    if tong > 300000:\n        return tong * 0.9\n    return tong\nprint(tra(100000))\n');
  assert.ok(goi(giam).includes('tra(300000)'), goi(giam).join(' · '));
  assert.ok(giam.hoi.length <= 3, 'mỗi đợt nhiều nhất ba câu');
});

test('cùng một đoạn mã thì mọi lần đều hỏi đúng những câu ấy', () => {
  // Danh sách dài và chuỗi là chỗ bộ thử phải tự sinh ngẫu nhiên, nên thử đúng chỗ đó.
  const ma = 'def dem(ds, tu):\n    n = 0\n    for i in range(len(ds) - 1):\n        if tu in ds[i] and len(ds[i]) > 3:\n            n += len(ds[i])\n    return n\nprint(dem(["trà đào", "cà phê", "trà"], "trà"))\n';
  const lan = Array.from({ length: 4 }, () => goi(thu(ma)).join(' · '));
  assert.ok(lan[0]);
  assert.deepEqual(new Set(lan).size, 1, lan.join('\n'));
});

test('người viết tự chặn bằng raise thì đó là chủ ý, không phải lỗi', () => {
  const r = thu('def can_bac_hai(x):\n    if x < 0:\n        raise ValueError("x phải từ 0")\n    return x ** 0.5\nprint(can_bac_hai(9))\n');
  assert.deepEqual(r.thay, []);
  assert.ok(r.tuChoi > 0);
});

test('điều chắc chắn hỏng thì nói trước, kèm một đầu vào cụ thể; chưa hỏi gì', () => {
  for (const [ma, loai, dau] of [
    [MAU.loi, 'loi', 'trung_binh([])'], [MAU.lau, 'lau', 'dem_nguoc(-1)'], [MAU.quenTra, 'quen-tra', null], [MAU.nho, 'nho', null],
  ]) {
    const r = thu(ma);
    assert.equal(r.thay[0]?.loai, loai, ma);
    if (dau) assert.equal(r.thay[0].goi, dau);
    assert.deepEqual(r.hoi, [], 'có điều chắc chắn thì đừng bắt người học trả lời cùng lúc');
  }
});

test('người học nói "không bao giờ rỗng" thì thôi nhắc, chuyển sang hỏi', () => {
  const mot = thu(MAU.loi);
  const hai = thu(MAU.loi, { giaDinh: [mot.thay[0].giaDinh[0]] });
  assert.deepEqual(hai.thay, []);
  assert.ok(hai.hoi.length > 0);
  assert.ok(goi(hai).every((g) => g !== 'trung_binh([])'));
});

test('sửa mã xong, đầu vào từng hỏng được thử lại trước', () => {
  const p = thu(MAU.loi).thay[0];
  const ca = [{ ten: 'trung_binh', loai: p.loai, khoa: p.khoa, args: p.args }];
  assert.equal(thu(`${MAU.loi}# chưa sửa\n`, { kiemLai: ca }).kiemLai[0].on, false);
  const sua = thu('def trung_binh(diem):\n    if not diem:\n        return 0\n    return sum(diem) / len(diem)\nprint(trung_binh([7, 8]))\n', { kiemLai: ca });
  assert.deepEqual([sua.kiemLai[0].on, sua.kiemLai[0].ra.gt], [true, '0']);
});

test('ô trả lời dễ tính: cách viết khác không bị coi là lệch, sai thật thì vẫn lệch', () => {
  const doi = (ma, ten, vao, ra) => thu(ma, { doi: { ten, vao, ra } }).khop;
  const loai = 'def loai(d):\n    return "Đạt" if d >= 5 else "Trượt"\n';
  for (const chu of ['Đạt', '"Đạt"', "'Đạt'", ' Đạt ']) assert.equal(doi(loai, 'loai', '[5]', chu), true, chu);
  assert.equal(doi(loai, 'loai', '[5]', 'Trượt'), false);
  const chia = 'def chia(a, b):\n    return a / b\n';
  for (const chu of ['2', '2.0', '2,0']) assert.equal(doi(chia, 'chia', '[6, 3]', chu), true, chu);
  for (const chu of ['3.33', '3.3333', '3,33']) assert.equal(doi(chia, 'chia', '[10, 3]', chu), true, chu);
  assert.equal(doi(chia, 'chia', '[10, 3]', '3'), false);
  assert.equal(doi(chia, 'chia', '[6, 3]', 'hai'), null, 'không đọc được thì hỏi lại, không chê');
  const tien = 'def tien(n):\n    return n * 45000\n';
  for (const chu of ['90000', '90.000', '90,000']) assert.equal(doi(tien, 'tien', '[2]', chu), true, chu);
  assert.equal(doi('def co(x):\n    return x > 1\n', 'co', '[2]', 'đúng'), true);
});

test('24 hàm đúng do người khác viết: không lần nào máy chê ở một đầu vào hợp lệ', () => {
  let soHam = 0;
  for (const b of ['a', 'b', 'c']) {
    const bo = JSON.parse(readFileSync(new URL(`../../../scripts/thu-hong/bo-ham-loi/lan-3-${b}.json`, import.meta.url), 'utf8'));
    for (const x of bo.filter((h) => h.sai === null)) {
      soHam += 1;
      const tuy = { giaDinh: [], boQua: [] };
      const ma = `${x.dung}\n${x.goi.map((a) => `print(${x.ten}(*${doc(a)}))`).join('\n')}\n`;
      for (let lan = 0; ; lan += 1) {
        const [p] = thu(ma, tuy).thay ?? [];
        if (!p) break;
        assert.ok(lan < 3, `${x.ten}: phải gạt quá ba lần`);
        const hopLe = trongPy(`(lambda luat, a: bool(luat(a)))(${x.mien}, ${p.args})`);
        assert.ok(!hopLe, `${x.ten}: chê ${p.goi} dù đó là đầu vào hợp lệ`);
        if (p.giaDinh[0] && ['loi', 'lau'].includes(p.loai)) tuy.giaDinh.push(p.giaDinh[0]);
        else tuy.boQua.push(p.khoa);
      }
    }
  }
  assert.equal(soHam, 24);
});
/** Giá trị JSON viết thành Python. */
const doc = (v) => (Array.isArray(v) ? `[${v.map(doc)}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, w]) => `${JSON.stringify(k)}: ${doc(w)}`)}}`
  : v === null ? 'None' : v === true ? 'True' : v === false ? 'False' : JSON.stringify(v));

test('mã chạy mãi, in mãi, đệ quy mãi, phá hàm có sẵn: lượt nào cũng xong, và lượt sau vẫn thử được', () => {
  for (const [ten, ma] of Object.entries({
    'vòng lặp nuốt mọi lỗi': 'def f(n):\n    while True:\n        try:\n            n = n + 1\n        except:\n            pass\n',
    'đệ quy không đáy': 'def f(n):\n    try:\n        return f(n - 1)\n    except:\n        return f(n - 1)\n',
    'in mãi': 'n = 5\nwhile n > 0:\n    print(n)\n',
    'hỏi mãi': "while True:\n    n = int(input('Số: '))\n    if n == 0:\n        break\n    print(100 / n)\n",
    'đè hàm len': 'import builtins\ndef f(n):\n    builtins.len = lambda x: 0\n    return n\n',
    'tự thoát': 'import sys\ndef f(n):\n    if n < 0:\n        sys.exit()\n    return n\n',
  })) {
    const luc = Date.now();
    assert.ok(thu(ma).loai, ten);
    assert.ok(Date.now() - luc < 4_000, `${ten}: ${Date.now() - luc} ms`);
    assert.equal(thu(MAU.loi).thay[0].goi, 'trung_binh([])', `sau "${ten}" thì bộ thử hỏng`);
  }
});

test('mã không thử được thì nói vì sao, không im lặng và không đổ lỗi', () => {
  for (const [ma, loai] of [
    ['def f(x)\n    return x\n', 'cu-phap'],
    ['with open("a.txt") as f:\n    print(f.read())\n', 'doc-tep'],
    ['def f(a):\n    b = a + 1\nf(1)\n', 'khong-tra'],
    ['print("chào")\n', 'khong-co-dau-vao'],
  ]) assert.equal(thu(ma).loai, loai, ma);
  const nhap = thu('n = int(input("Số: "))\nprint(100 / n)\n');
  assert.deepEqual([nhap.dich, nhap.thay[0].vao[0].gt], ['nhap', '0']);
});

test('lời nói: không khen mã đúng, không chữ của dân kiểm thử, câu hỏi không lộ đáp án', () => {
  const chu = [];
  const gom = (o) => Object.values(o).forEach((v) => typeof v === 'string' && chu.push(v));
  for (const ma of Object.values(MAU)) {
    const r = thu(ma);
    gom(noi.noiPhatHien(r.thay[0], r.dich));
  }
  const r = thu('def xep(d):\n    if d > 5:\n        return "Khá giỏi"\n    return "Còn yếu"\nprint(xep(8))\n');
  for (const h of r.hoi) {
    const cau = noi.noiCauHoi(h);
    assert.ok(!Object.values(cau).join(' ').includes(h.ra.gt.replace(/'/g, '')), `lộ đáp án: ${cau.cau}`);
    assert.ok(!noi.noiChuaHieu(h).includes(h.ra.gt.replace(/'/g, '')));
    gom(cau);
    gom(noi.noiKhongChac(h));
    chu.push(noi.noiKhop(h));
  }
  for (const loai of ['cu-phap', 'cu-phap-ban-khac', 'khong-mo-duoc', 'khong-mo-duoc-ban-khac', 'goi-ra-ngoai', 'doc-tep', 'khong-tra', 'chua-ho-tro',
    'khong-co-dau-vao', 'can-vi-du', 'ban-khac-thieu-ham', 'ban-khac-lech-tham-so', 'treo']) {
    const cau = noi.noiChuaThu({ loai, ten: 'f', goi: 'f(1)', dong: 2, tenLoi: 'NameError', nhan: 'x' });
    assert.ok(cau?.tieuDe && cau.ke, `${loai} không có lời nào`);
    gom(cau);
  }
  for (const khop of [0, 1, 3]) gom(noi.noiSach(r, khop));
  assert.ok(chu.length > 50);
  for (const c of chu) {
    assert.doesNotMatch(c, /mã (của bạn )?(đúng|sai)|không có lỗi|hết lỗi|mutation|property|shrink|counterexample|assert/i, c);
    assert.doesNotMatch(c, /undefined|\bnull\b|NaN/, c);
  }
  assert.match(noi.noiSach({ ...r, soLuot: 12, tuChoi: 2 }, 2).ke, /mới chạy được 10 đầu vào/, 'chạy ít thì phải nói là ít');
});

test('dán mã từ chỗ khác: bỏ dấu ``` và ký tự vô hình; đoạn khác hẳn thì quên điều đã nói', () => {
  assert.equal(sachMa('Đây là mã:\n```python\nx = 1\n```\nChúc bạn học tốt!'), 'x = 1\n');
  assert.equal(sachMa('def f(x):\n\u00a0\u00a0\u00a0\u00a0return\u200b x\n'), 'def f(x):\n    return x\n');
  const sach = 'print("a``b")\n';
  assert.equal(sachMa(sach), sach);
  assert.equal(cungDoan('def tb(d):\n    return 1\n', 'def tb(d, e):\n    return 2\n'), true);
  assert.equal(cungDoan('def tb(d):\n    return 1\n', 'def khac(d):\n    return 2\n'), false);
});

test('Python đứng hẳn ở một phép tính: 4 giây sau trang cắt nó, nói đầu vào nào, và có máy mới cho lượt sau', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const may = [];
  globalThis.Worker = class extends EventTarget {
    song = true;
    constructor() { super(); may.push(this); }
    postMessage() {}
    terminate() { this.song = false; }
    noi(data) { this.dispatchEvent(Object.assign(new Event('message'), { data })); }
  };
  t.after(() => { delete globalThis.Worker; });
  const kq = thuTrongTrinhDuyet('def f(n): ...');
  may[0].noi({ type: 'started', loai: 'thu' });
  may[0].noi({ type: 'dang-thu', loai: 'thu', goi: 'f(9)' });
  t.mock.timers.tick(3_900);
  may[0].noi({ type: 'dang-thu', loai: 'thu', goi: 'f(10)' });
  t.mock.timers.tick(3_900);
  assert.equal(may[0].song, true, 'còn báo đang thử thì chưa cắt');
  t.mock.timers.tick(200);
  const r = await kq;
  assert.deepEqual([r.loai, r.goi, may[0].song], ['treo', 'f(10)', false]);
  assert.match(noi.noiChuaThu(r).tieuDe, /f\(10\)/);
  assert.equal(may.length, 2, 'không dựng lại máy thì lượt sau phải chờ tải từ đầu');
});

test('tem của worker /ide tính từ MỌI tệp worker nạp kèm; thiếu một tệp là người học giữ bản cũ của nó cả năm', () => {
  const doc = (tep) => readFileSync(new URL(`../../${tep}`, import.meta.url), 'utf8');
  const ten = (chu) => [...chu.matchAll(/["']([\w.-]+\.js)["']/g)].map((m) => m[1]);
  const worker = doc('public/static/js/ide.worker.js');
  const nap = ten(/const NAP = Promise\.all\(\[([^\]]*)\]/.exec(worker)[1]);
  assert.ok(nap.length >= 2);
  assert.doesNotMatch(worker, /^import .* from/m, 'import tĩnh không mang tem theo');
  const cauHinh = doc('next.config.ts');
  assert.deepEqual(ten(/const TEP_IDE = \[([^\]]*)\]/.exec(cauHinh)[1]).sort(), ['ide.worker.js', ...nap].sort());
  assert.match(cauHinh, /NEXT_PUBLIC_TEM_IDE: temIde/);
  assert.match(doc('src/lib/ide-runner.ts'), /ide\.worker\.js\$\{process\.env\.NEXT_PUBLIC_TEM_IDE/);
});
