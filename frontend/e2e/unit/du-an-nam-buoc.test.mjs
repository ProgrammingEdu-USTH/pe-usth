import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { chuongTrinhCham, dat, docCham, MA_DUNG_DOI } from '../../src/lib/du-an/nam-buoc-cham.ts';
import { NOI_CHON, mayKiem, taoHoSo, tenTep } from '../../src/lib/du-an/nam-buoc-ho-so.ts';
import {
  BAY, CAU_DAN, CHI_CA, CHI_PHI, CUOI_TUAN, DEM, DU_AN_NAM_BUOC, HAM, HAM_DOI, KHO_CA, LUAT, MA_DUNG, NGUONG, SO_BAN, TIEU_CHI,
  bang, bayCuaNhanh, canhDuoc, demItNhat, doanSai, donCua, laiChu, laiMoiDem, loiGiao, maDoi, maNhanh,
} from '../../src/lib/du-an/nam-buoc.ts';
import {
  CHU, MOI, TRAN_CHU, bangChungNamBuoc, dangO5, docTienDo5, ghiTienDo5, khoa5, moDuoc,
} from '../../src/lib/du-an/nam-buoc-tien-do.ts';
import { dangODau } from '../../src/lib/du-an/goi-y-du-an.ts';
import { docBangChung } from '../../src/lib/ho-so/bang-chung.ts';

const FE = fileURLToPath(new URL('../../', import.meta.url));
let chay;
before(async () => {
  const goc = `${FE}public/pyodide/v314.0.7/`;
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  let ra = '';
  const py = await loadPyodide({ indexURL: goc, stdout: (d) => { ra += `${d}\n`; }, stderr() {} });
  chay = (ma) => {
    ra = '';
    const g = py.toPy({});
    py.runPython(ma, { globals: g, filename: 'main.py' });
    g.destroy();
    return ra;
  };
});
const cham = (ma, tuy = {}) => docCham(chay(chuongTrinhCham(ma, tuy)), tuy.doi ? HAM_DOI : HAM);
const khoGia = (dau = {}) => {
  const m = new Map(Object.entries(dau));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, m };
};
const tapCon = (ds) => Array.from({ length: 1 << ds.length }, (_, m) => ds.filter((_, i) => m & (1 << i)));
const xong = (them = {}) => ({ truot: 0, giup: false, xong: true, luc: 5, ...them });
const DAY_DU = {
  ...MOI,
  buoc: 6,
  viec: { 'tinh-tay': xong(), kiem: xong({ truot: 1 }), 'dem-vang': xong(), doi: xong({ luc: 9 }) },
  chu: Object.fromEntries(CHU.map((c) => [c, `  phần ${c} viết đủ dài để được tính  `])),
  ca: [{ don: [0], soDem: 2, can: 0 }, { don: [3], soDem: 1, can: -30 }],
  dan: CAU_DAN.map((c) => c.id).filter((id) => LUAT.includes(id)), lanGiao: 1, code: MA_DUNG, codeDoi: MA_DUNG_DOI, aiThat: false, chon: 'cuoi-tuan', ky: true,
};

test('câu chuyện đứng vững: bốn con số dẫn tới bốn kết luận khác nhau', () => {
  const T2 = SO_BAN.filter((h) => h.dem === 'T2');
  const cuoi = SO_BAN.filter((h) => CUOI_TUAN.includes(h.dem));
  assert.equal(laiMoiDem(T2, 1, CHI_PHI), -50);
  assert.equal(laiMoiDem(SO_BAN, DEM.length, CHI_PHI), 30);
  assert.ok(30 < NGUONG);
  assert.equal(laiMoiDem(SO_BAN, 6, CHI_PHI), NGUONG);
  assert.equal(new Set(SO_BAN.map((h) => h.dem)).size, 6, 'đúng một đêm không có khách');
  assert.equal(laiMoiDem(cuoi, CUOI_TUAN.length, CHI_PHI), 120);
  assert.equal(SO_BAN.filter((h) => !h.huy && h.gio >= 2200).reduce((t, h) => t + h.tien - h.von, 0), 840, 'con số 840 in trên màn bước 5');
  for (const dan of tapCon(CAU_DAN.map((c) => c.id))) {
    const noi = laiMoiDem(SO_BAN, DEM.length, CHI_PHI, bayCuaNhanh(dan));
    assert.ok(noi >= NGUONG, `Nhanh phải khuyên mở, dặn ${dan}: ${noi}`);
  }
});

test('số Nhanh báo là số mã của Nhanh in ra thật, ở cả 128 cách dặn, và mã đó luôn bị bắt', () => {
  for (const dan of tapCon(CAU_DAN.map((c) => c.id))) {
    const k = cham(maNhanh(dan));
    assert.equal(k.loai, 'xong', dan.join());
    assert.ok(bang(k.that.ra, laiMoiDem(SO_BAN, DEM.length, CHI_PHI, bayCuaNhanh(dan))), `${dan}: ${k.that.ra}`);
    assert.ok(k.lech && !dat(k), dan.join());
    const l = k.lech;
    assert.ok(bang(l.can, laiMoiDem(l.hoaDon, l.soDem, l.chiPhi)), 'đáp số máy đưa ra phải đúng');
    assert.ok(new Set(l.hoaDon.map((h) => h.dem)).size <= l.soDem, 'sổ có nhiều đêm hơn số đêm mở là đề vô lý');
  }
});

const VIET_KHAC = [
  MA_DUNG,
  `def ${HAM}(hoa_don, so_dem, chi_phi):\n    lai = sum(h["tien"] - h["von"] for h in hoa_don if not h["huy"] and h["gio"] >= 2200)\n    return (lai - so_dem * chi_phi) / so_dem`,
  `def ${HAM}(hoa_don, so_dem, chi_phi):\n    tong = -chi_phi * so_dem\n    for h in hoa_don:\n        if h["huy"] == False and h["gio"] > 2159:\n            tong += h["tien"]\n            tong -= h["von"]\n    print("thử", tong)\n    return round(tong / so_dem, 1)`,  MA_DUNG.replace('    return', '    so_dem = max(so_dem, len({h["dem"] for h in hoa_don}))\n    return'),
];
const SAI = {
  'đơn đúng 22:00': MA_DUNG.replace('< 2200', '<= 2200'),
  'chia nguyên': MA_DUNG.replace('tong / so_dem', 'tong // so_dem'),
  'quên return': MA_DUNG.replace('    return ', '    '),
  'in thay vì trả': MA_DUNG.replace('return tong / so_dem - chi_phi', 'print(tong / so_dem - chi_phi)'),
  'trả chuỗi': MA_DUNG.replace('return tong / so_dem - chi_phi', 'return str(tong / so_dem - chi_phi)'),
  'gõ sẵn số của tuần này': `def ${HAM}(hoa_don, so_dem, chi_phi):\n    return 30.0`,
  'return trong vòng lặp': MA_DUNG.replace('    return ', '        return '),
  'nan': `def ${HAM}(hoa_don, so_dem, chi_phi):\n    return float("nan")`,
  'vô cực': `def ${HAM}(hoa_don, so_dem, chi_phi):\n    return float("inf")`,
};

test('chấm mã của người học: cách viết đúng nào cũng qua, chín kiểu sai đều bị chỉ ra bằng một sổ cụ thể', () => {
  const ca = DAY_DU.ca;
  for (const ma of VIET_KHAC) for (const hat of [1, 7, 42]) {
    const k = cham(ma, { ca, hat });
    assert.ok(dat(k), JSON.stringify(k));
    assert.ok(k.so >= 200, `chỉ so ${k.so} sổ`);
  }
  for (const [ten, ma] of Object.entries(SAI)) {
    assert.notEqual(ma, MA_DUNG, ten);
    const k = cham(ma, { ca });
    assert.ok(k.loai === 'xong' && k.lech, ten);
  }
  for (const b of BAY) {
    if (b === 'khong-chi') continue;
    const dan = LUAT.filter((l) => l !== b);
    const sua = b === 'chi' ? maNhanh(LUAT) : maNhanh(dan).replace('(tong - chi_phi) / so_dem', 'tong / so_dem - chi_phi');
    const k = cham(sua, { ca });
    assert.ok(k.lech, b);
    const doan = k.lech.ra === null ? null : doanSai(k.lech.hoaDon, k.lech.soDem, k.lech.chiPhi, k.lech.ra);
    assert.ok(doan === null || doan.includes(b), `gọi nhầm tên: mã sai vì ${b}, máy nói ${doan}`);
  }
});

test('mã không chạy được: nói tên lỗi và số dòng, không coi là đúng', () => {
  const thieu = cham('def ham_khac():\n    return 1');
  assert.ok(thieu.loai === 'loi' && thieu.ke.includes(HAM));
  const cu = cham(`def ${HAM}(hoa_don, so_dem, chi_phi)\n    return 1`);
  assert.deepEqual([cu.loai, cu.dong], ['loi', 1]);
  const DAU_HAM = `def ${HAM}(hoa_don, so_dem, chi_phi):`;
  for (const [ma, dong] of [
    [`${DAU_HAM}\n    return (1`, 2],
    [`${DAU_HAM}\n    a = 1\n      b = 2\n    return 1`, 3],
    [`${DAU_HAM}\n    a = 1\n    b = 2\n    c = 3\n    d = 4\n    e = 5\n    if a = 1:\n        pass\n    return 1`, 7],
    [`x = 1\nprint(khong_co)\n${DAU_HAM}\n    return 1`, 2],
  ]) assert.equal(cham(ma).dong, dong, ma);
  const hong = cham(`def ${HAM}(hoa_don, so_dem, chi_phi):\n    return tongg`);
  assert.ok(hong.lech && hong.lech.ra === null && hong.lech.chu.includes('NameError'));
  assert.equal(docCham('không có gì'), null);
  assert.equal(docCham('@@NAM-BUOC@@{hỏng'), null);
  assert.equal(dat(null), false);
  assert.ok(!dat(cham(`print('@@NAM-BUOC@@{"ca":[],"lech":null,"so":1,"that":{"on":true}}')\ndef ${HAM}(hoa_don, so_dem, chi_phi):\n    return 0`)), 'in dòng giả không qua được');
});

test('yêu cầu mới ở bước 5: mã cũ đổi tên thì trượt, sửa đúng thì qua', () => {
  assert.ok(maDoi(MA_DUNG).startsWith(`def ${HAM_DOI}(`));
  assert.ok(cham(maDoi(MA_DUNG), { doi: true }).lech, 'chưa lọc cuối tuần thì phải lộ');
  const k = cham(MA_DUNG_DOI, { doi: true });
  assert.ok(dat(k));
  assert.equal(k.that.ra, 120);
  assert.ok(cham(MA_DUNG_DOI.replace('"T6", ', ''), { doi: true }).lech);
  assert.equal(cham(MA_DUNG, { doi: true }).loai, 'loi', 'giữ tên hàm cũ thì nói thiếu hàm');
});

test('ca thử của người học: điều màn nói ca bắt được là điều mã sai lộ ra thật', () => {
  for (const don of tapCon([0, 1, 2, 3, 4])) for (const soDem of [1, 2, 3]) {
    if (soDem < demItNhat(don)) continue;
    const can = laiMoiDem(donCua(don), soDem, CHI_CA);
    const canh = canhDuoc({ don, soDem });
    assert.deepEqual(doanSai(donCua(don), soDem, CHI_CA, can), []);
    const k = cham(maNhanh(LUAT), { ca: [{ don, soDem, can }] });
    assert.equal(!k.ca[0].on, canh.includes('chi'), `${don}/${soDem}`);
  }
  assert.equal(new Set(KHO_CA.map((h) => `${h.dem}${h.gio}`)).size, KHO_CA.length);
});

test('đoán chỗ tính tay sai: chỉ nói khi có đúng một cách giải thích', () => {
  const T2 = SO_BAN.filter((h) => h.dem === 'T2');
  assert.deepEqual(doanSai(T2, 1, CHI_PHI, 10), ['huy']);
  assert.deepEqual(doanSai(T2, 1, CHI_PHI, -30), ['von']);
  assert.deepEqual(doanSai(T2, 1, CHI_PHI, -15), ['gio']);
  assert.deepEqual(doanSai(T2, 1, CHI_PHI, 40), ['khong-chi']);
  assert.equal(doanSai(T2, 1, CHI_PHI, 12345), null);
  assert.equal(doanSai(donCua([0]), 2, CHI_CA, 30), null, 'hai cách cùng ra 30 thì không chọn bừa');
  assert.equal(laiChu(-0.01), 'hoà vốn');
  assert.equal(laiChu(107.142), 'lãi 107,1 nghìn');
});

test('tiến độ: mở đúng bước, đọc lại y nguyên, dữ liệu hỏng thì không vỡ, mỗi tài khoản một ngăn', () => {
  const kho = khoGia();
  assert.equal(moDuoc(MOI), 1);
  assert.equal(moDuoc(DAY_DU), 6);
  for (const [sua, can] of [
    [{ chu: { ...DAY_DU.chu, problem: 'ngắn' } }, 1], [{ ca: DAY_DU.ca.slice(1) }, 2], [{ code: null }, 3], [{ aiThat: null }, 4],
    [{ viec: { ...DAY_DU.viec, kiem: xong({ xong: false }) } }, 4], [{ ky: false }, 5], [{ chon: null }, 5],
    [{ viec: { ...DAY_DU.viec, doi: xong({ xong: false }) } }, 5], [{ viec: { ...DAY_DU.viec, doi: xong({ xong: false }) }, boDoi: true }, 6],
  ]) assert.equal(moDuoc({ ...DAY_DU, ...sua }), can, JSON.stringify(sua).slice(0, 60));
  assert.ok(ghiTienDo5(DAY_DU, null, kho));
  assert.deepEqual(docTienDo5(null, kho), DAY_DU);
  assert.deepEqual(docTienDo5({ id: '7', that: true }, kho), MOI, 'tài khoản thật không đọc ngăn của khách');
  assert.notEqual(khoa5({ id: '7', that: true }), khoa5({ id: '8', that: true }));
  for (const x of ['', '{', 'null', '[]', '{"v":99}', '{"v":1,"viec":4,"chu":[],"ca":"x","dan":{},"buoc":9}']) {
    assert.deepEqual(docTienDo5(null, khoGia({ [khoa5(null)]: x })), MOI, x);
  }
  const la = docTienDo5(null, khoGia({ [khoa5(null)]: JSON.stringify({ v: 1, ...DAY_DU, buoc: 6, ky: false, ca: [{ don: [0, 0, 99], soDem: 2, can: 1 }, { don: [1], soDem: 9, can: 1 }], dan: ['huy', 'lạ'], chu: { problem: 'x'.repeat(9000) } }) }));
  assert.equal(la.buoc, moDuoc(la), 'không nhảy cóc tới bước chưa mở');
  assert.deepEqual([la.ca, la.dan, la.chu.problem.length], [[{ don: [0], soDem: 2, can: 1 }], ['huy'], TRAN_CHU]);
  assert.equal(ghiTienDo5(MOI, null, { setItem() { throw new Error('đầy'); } }), false);
  assert.equal(dangO5(MOI, []), null);
  assert.equal(dangODau(null, kho)[DU_AN_NAM_BUOC.id], 'xong');
});

test('hồ sơ người học: chỉ hai việc chạy mã thành bằng chứng, không kèm mã hay chữ đã viết', () => {
  const kho = khoGia();
  ghiTienDo5({ ...DAY_DU, viec: { ...DAY_DU.viec, doi: xong({ xong: false, truot: 2, luc: 9 }) } }, null, kho);
  const bc = docBangChung(null, kho).filter((b) => b.muc.startsWith(DU_AN_NAM_BUOC.id));
  assert.deepEqual(bc.map((b) => [b.muc, b.bai[0].ma, b.kieu, b.ketQua, b.luc]).sort(), [
    ['mo-them-mot-gio/doi', 'PY09', 'chay-ma', 'chua-duoc', 9], ['mo-them-mot-gio/kiem', 'PY14', 'chay-ma', 'sai-lan-dau', 5],
  ]);
  assert.doesNotMatch(JSON.stringify(bc), /hoa_don|viết đủ dài/);
  assert.deepEqual(bangChungNamBuoc(null, khoGia()), []);
});

test('tệp hồ sơ dự án: đúng khuôn đã hẹn với PE_HSB, trong hạn mức, khai AI đúng, không tự khen', () => {
  const luc = new Date('2026-12-27T03:00:00Z');
  const h = taoHoSo(DAY_DU, luc);
  assert.deepEqual(Object.keys(h), ['loai', 'v', 'duAn', 'luc', 'baiNop', 'mayKiem']);
  assert.deepEqual(Object.keys(h.baiNop), ['steps', 'answer', 'code', 'aiUsed']);
  assert.deepEqual(Object.keys(h.baiNop.steps), ['problem', 'plan', 'aiUse', 'verification']);
  assert.equal(h.baiNop.aiUsed, false, 'Nhanh là kịch bản, không tính là AI');
  assert.equal(taoHoSo({ ...DAY_DU, aiThat: true }, luc).baiNop.aiUsed, true);
  assert.ok(h.baiNop.answer.startsWith(`${NOI_CHON['cuoi-tuan']}\n\nphần answer`));
  assert.ok(h.baiNop.code.includes(`def ${HAM}(`) && h.baiNop.code.includes(`def ${HAM_DOI}(`));
  assert.equal(tenTep(luc), 'ho-so-du-an-mo-them-mot-gio-2026-12-27.json');
  const to = taoHoSo({ ...DAY_DU, chu: Object.fromEntries(CHU.map((c) => [c, 'ế'.repeat(TRAN_CHU)])), code: 'ế'.repeat(20000), codeDoi: 'ế'.repeat(20000) }, luc);
  for (const x of Object.values(to.baiNop.steps)) assert.ok(x.length <= 10_000);
  assert.ok(to.baiNop.answer.length <= 50_000 && to.baiNop.code.length <= 50_000);
  assert.ok(Buffer.byteLength(JSON.stringify(to, null, 2)) < 200_000);

  const kem = mayKiem({ ...DAY_DU, viec: { ...DAY_DU.viec, 'tinh-tay': xong({ giup: true }), doi: xong({ xong: false, truot: 3 }) }, boDoi: true });
  assert.equal(kem.find((m) => m.tieuChi === 'hieu').ketQua, 'dat-co-tro-giup');
  assert.equal(kem.at(-1).ketQua, 'chua-dat');
  assert.ok(!taoHoSo({ ...DAY_DU, viec: { ...DAY_DU.viec, doi: xong({ xong: false }) } }, luc).baiNop.code.includes(HAM_DOI), 'mã chưa chạy đúng thì không nộp như đã xong');
  assert.deepEqual([...new Set(kem.map((m) => m.tieuChi))], TIEU_CHI.map((t) => t.id));
  assert.deepEqual(JSON.parse(readFileSync(new URL('../../../docs/ho-so-du-an.mau.json', import.meta.url), 'utf8')), JSON.parse(JSON.stringify(h)), 'tệp mẫu trong docs phải là tệp trang này tạo ra');
});

test('màn nói thật: Nhanh không phải AI thật, máy không chấm phần viết, không gọi máy chủ', () => {
  const tep = readdirSync(`${FE}src/components/du-an`).filter((f) => /^(nam-buoc|DuAnNamBuoc|HoSoDuAn).*tsx$/.test(f)).map((f) => readFileSync(`${FE}src/components/du-an/${f}`, 'utf8'));
  assert.equal(tep.length, 5);
  const het = tep.join('\n');
  assert.match(het, /Nhanh là kịch bản nhóm viết sẵn, không phải AI thật/);
  assert.match(het, /máy không chấm/);
  assert.match(het, /số liệu do nhóm Programming EDU dựng/);
  assert.doesNotMatch(het, /apiFetch|fetch\(|sendBeacon|learning-events/);
  assert.ok(loiGiao(LUAT).split('\n').length === 2 + LUAT.length && !loiGiao(LUAT).includes('`'));
});
