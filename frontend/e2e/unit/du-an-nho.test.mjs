/**
 * Bốn dự án nhỏ của Bàn thí nghiệm (23/12/2026). Đề và bản mẫu ở `src/lib/du-an/nho.ts`, được chấm bằng Pyodide THẬT và đúng
 * bộ thử `pe_thu.py` mà trang nạp.
 *
 * Canh ba điều người học tin vào: bản sai thì lần nào cũng bị chỉ ra, bản viết đúng theo cách khác không bị nói oan, và
 * đầu vào hay kết quả in trong đề là thật.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { baiDuAn } from '../../src/lib/du-an/bai-du-an.ts';
import { DU_AN_GOI_Y, HOP_MUC_TIEU, dangODau, goiYDuAn } from '../../src/lib/du-an/goi-y-du-an.ts';
import { SO_CA_IT_NHAT, docKetQua, docO, haiBen, maDeThu, yeuCau } from '../../src/lib/du-an/nho-cham.ts';
import { TIEN_DO_MOI, bangChungDuAn, buocCua, docTienDoNho, ghiTienDoNho, khoaNho, maCuaBuoc } from '../../src/lib/du-an/nho-tien-do.ts';
import { DU_AN_NHO, duAnNho } from '../../src/lib/du-an/nho.ts';
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { HO_SO_TRONG, khoaBai } from '../../src/lib/ho-so/kieu.ts';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const HAM = DU_AN_NHO.flatMap((d) => d.ham.map((h) => [d, h]));
let thu;
let chay;
before(async () => {
  const goc = `${PUBLIC}pyodide/v314.0.7/`;
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: goc, stdout() {}, stderr() {} });
  const rieng = py.toPy({});
  py.runPython(readFileSync(`${PUBLIC}static/py/pe_thu.py`, 'utf8'), { globals: rieng });
  rieng.set('__bao', () => {});
  thu = (ma, tuy) => {
    rieng.set('__ma', ma);
    rieng.set('__tuy', JSON.stringify(tuy));
    return JSON.parse(py.runPython('_pe_thu(__ma, __tuy)', { globals: rieng }));
  };
  chay = (ma, ten, args) => thu(ma, { doi: { ten, vao: args, ra: '' } }).ra;
});
const cham = (h, ma, { ghim = null, hat, tuy = {} } = {}) => docKetQua(h, thu(maDeThu(h, ma), { ...yeuCau(h, ghim), ...(hat === undefined ? {} : { hat }), ...tuy }), ghim);

/** Hàm thứ hai có thể gọi lại hàm thứ nhất, nên bản đúng của hàm thứ nhất đứng sẵn ở trên. */
const DUNG = {
  thoi_luong: [
    'def thoi_luong(giay):\n    phut = giay // 60\n    con_lai = giay % 60\n    return f"{phut}:{con_lai:02d}"',
    'def thoi_luong(giay):\n    phut = giay // 60\n    con_lai = giay % 60\n    return str(phut) + ":" + str(con_lai).zfill(2)',
    'def thoi_luong(giay):\n    phut = 0\n    while giay >= 60:\n        giay = giay - 60\n        phut = phut + 1\n    if giay < 10:\n        return f"{phut}:0{giay}"\n    return f"{phut}:{giay}"',
  ],
  thanh_chay: [
    'def thanh_chay(da_nghe, tong):\n    o = da_nghe * 10 // tong\n    return "#" * o + "-" * (10 - o)',
    'def thanh_chay(da_nghe, tong):\n    thanh = ""\n    for i in range(1, 11):\n        if da_nghe * 10 >= i * tong:\n            thanh = thanh + "#"\n        else:\n            thanh = thanh + "-"\n    return thanh',
  ],
  phan_moi_nguoi: [
    'def phan_moi_nguoi(tong, so_nguoi):\n    phan = tong // so_nguoi\n    if tong % so_nguoi != 0:\n        phan = phan + 1\n    return phan',
    'import math\n\ndef phan_moi_nguoi(tong, so_nguoi):\n    return math.ceil(tong / so_nguoi)',
    'def phan_moi_nguoi(tong, so_nguoi):\n    phan = 0\n    while phan * so_nguoi < tong:\n        phan += 1\n    return phan',
  ],
  tien_thua: [
    'def tien_thua(tong, so_nguoi):\n    return phan_moi_nguoi(tong, so_nguoi) * so_nguoi - tong',
    'def tien_thua(tong, so_nguoi):\n    du = tong % so_nguoi\n    if du == 0:\n        return 0\n    return so_nguoi - du',
  ],
  diem_mua_giai: [
    'def diem_mua_giai(cac_tran):\n    diem = 0\n    for ghi, thua in cac_tran:\n        if ghi > thua:\n            diem = diem + 3\n        elif ghi == thua:\n            diem = diem + 1\n    return diem',
    'def diem_mua_giai(cac_tran):\n    diem = 0\n    for tran in cac_tran:\n        if tran[0] > tran[1]:\n            diem += 3\n        if tran[0] == tran[1]:\n            diem += 1\n    return diem',
  ],
  hieu_so: [
    'def hieu_so(cac_tran):\n    hieu = 0\n    for ghi, thua in cac_tran:\n        hieu = hieu + ghi - thua\n    return hieu',
    'def hieu_so(cac_tran):\n    ghi = 0\n    thua = 0\n    for t in cac_tran:\n        ghi += t[0]\n        thua += t[1]\n    return ghi - thua',
  ],
  phan_hoi: [
    'def phan_hoi(so_giau, doan):\n    if doan == so_giau:\n        return "trúng"\n    if abs(so_giau - doan) <= 5:\n        return "nóng"\n    return "lạnh"',
    'def phan_hoi(so_giau, doan):\n    if doan == so_giau:\n        return "trúng"\n    if so_giau - doan <= 5 and doan - so_giau <= 5:\n        return "nóng"\n    return "lạnh"',
    'def phan_hoi(so_giau, doan):\n    cach = so_giau - doan\n    if cach < 0:\n        cach = -cach\n    if cach == 0:\n        return "trúng"\n    elif cach < 6:\n        return "nóng"\n    else:\n        return "lạnh"',
  ],
  so_luot: [
    'def so_luot(so_giau, cac_lan):\n    luot = 0\n    for doan in cac_lan:\n        luot = luot + 1\n        if doan == so_giau:\n            return luot\n    return 0',
    'def so_luot(so_giau, cac_lan):\n    for i in range(len(cac_lan)):\n        if cac_lan[i] == so_giau:\n            return i + 1\n    return 0',
  ],
};
/** Những bản sai mà người mới hay viết. */
const SAI = {
  thoi_luong: [
    'def thoi_luong(giay):\n    return f"{giay // 60}:{giay % 60:02}" if giay % 60 != 0 else f"{giay // 60}:0"',
    'def thoi_luong(giay):\n    con_lai = giay % 60\n    if con_lai == 0:\n        return f"{giay // 60}:00"\n    return f"{giay // 60}:{con_lai}"',
    'def thoi_luong(giay):\n    return f"{giay / 60}:{giay % 60:02d}"',
    'def thoi_luong(giay):\n    if giay >= 3600:\n        return f"{giay // 3600}:{giay % 3600 // 60:02d}:{giay % 60:02d}"\n    return f"{giay // 60}:{giay % 60:02d}"',
  ],
  thanh_chay: [
    'def thanh_chay(da_nghe, tong):\n    o = round(da_nghe * 10 / tong)\n    return "#" * o + "-" * (10 - o)',
    'def thanh_chay(da_nghe, tong):\n    o = da_nghe // tong * 10\n    return "#" * o + "-" * (10 - o)',
    'def thanh_chay(da_nghe, tong):\n    o = da_nghe * 10 // tong\n    return "#" * o + "-" * 10',
    'def thanh_chay(da_nghe, tong):\n    o = da_nghe * 10 // tong\n    return "#" * o',
    'def thanh_chay(da_nghe, tong):\n    o = da_nghe * 10 / tong\n    return "#" * o + "-" * (10 - o)',
  ],
  phan_moi_nguoi: [
    'def phan_moi_nguoi(tong, so_nguoi):\n    return tong // so_nguoi + 1',
    'def phan_moi_nguoi(tong, so_nguoi):\n    return round(tong / so_nguoi)',
    'def phan_moi_nguoi(tong, so_nguoi):\n    return tong / so_nguoi',
  ],
  tien_thua: [
    'def tien_thua(tong, so_nguoi):\n    return tong % so_nguoi',
    'def tien_thua(tong, so_nguoi):\n    return so_nguoi - tong % so_nguoi',
    'def tien_thua(tong, so_nguoi):\n    return tong - phan_moi_nguoi(tong, so_nguoi) * so_nguoi',
  ],
  diem_mua_giai: [
    'def diem_mua_giai(cac_tran):\n    diem = 0\n    for ghi, thua in cac_tran:\n        if ghi > thua:\n            diem = diem + 3\n        else:\n            diem = diem + 1\n    return diem',
    'def diem_mua_giai(cac_tran):\n    diem = 0\n    for ghi, thua in cac_tran:\n        if ghi > thua:\n            diem = 3\n        elif ghi == thua:\n            diem = 1\n    return diem',
    'def diem_mua_giai(cac_tran):\n    diem = 0\n    for ghi, thua in cac_tran:\n        if ghi > thua:\n            diem = diem + 3\n        elif ghi == thua:\n            diem = diem + 1\n        return diem',
  ],
  hieu_so: [
    'def hieu_so(cac_tran):\n    hieu = 0\n    for ghi, thua in cac_tran:\n        hieu = ghi - thua\n    return hieu',
    'def hieu_so(cac_tran):\n    hieu = 0\n    for ghi, thua in cac_tran:\n        if ghi > thua:\n            hieu = hieu + ghi - thua\n    return hieu',
    'def hieu_so(cac_tran):\n    hieu = 0\n    for ghi, thua in cac_tran:\n        hieu = hieu + ghi - thua\n        return hieu',
  ],
  phan_hoi: [
    'def phan_hoi(so_giau, doan):\n    if doan == so_giau:\n        return "trúng"\n    if abs(so_giau - doan) < 5:\n        return "nóng"\n    return "lạnh"',
    'def phan_hoi(so_giau, doan):\n    if doan == so_giau:\n        return "trúng"\n    if doan - so_giau <= 5:\n        return "nóng"\n    return "lạnh"',
    'def phan_hoi(so_giau, doan):\n    if abs(so_giau - doan) <= 5:\n        return "nóng"\n    if doan == so_giau:\n        return "trúng"\n    return "lạnh"',
  ],
  so_luot: [
    'def so_luot(so_giau, cac_lan):\n    return len(cac_lan)',
    'def so_luot(so_giau, cac_lan):\n    for i in range(len(cac_lan)):\n        if cac_lan[i] == so_giau:\n            return i\n    return 0',
    'def so_luot(so_giau, cac_lan):\n    luot = 0\n    for i in range(len(cac_lan)):\n        if cac_lan[i] == so_giau:\n            luot = i + 1\n    return luot',
    'def so_luot(so_giau, cac_lan):\n    return cac_lan.index(so_giau) + 1',
  ],
};
for (const [, h] of HAM) DUNG[h.ten].unshift(h.cachViet);
const kem = (d, h, ma) => (h === d.ham[1] ? `${DUNG[d.ham[0].ten][0]}\n\n\n${ma}` : ma);

test('bản có sẵn và chỗ trống: hạt nào cũng chỉ ra được một đầu vào', () => {
  /* Hàm đầu là chỗ bộ thử tự đi tìm nên thử nhiều hạt; chỗ trống thì ca đầu tiên đã lệch. */
  for (const [d, h] of HAM) for (let hat = 0; hat < (h === d.ham[0] ? 20 : 3); hat++) assert.equal(cham(h, kem(d, h, h.coSan), { hat }).loai, 'lech', `${h.ten} hạt ${hat}`);
});

test('viết đúng theo cách nào cũng qua, sau ít nhất 30 đầu vào hợp lệ', () => {
  for (const [d, h] of HAM) for (const ma of DUNG[h.ten]) {
    const k = cham(h, kem(d, h, ma));
    assert.equal(k.loai, 'dat', `${h.ten}\n${ma}\n${JSON.stringify(k)}`);
    assert.ok(k.so >= SO_CA_IT_NHAT);
  }
});

test('cách viết sai hay gặp đều bị chỉ ra, và kết quả "đề bài cần" luôn khớp với bản mẫu', () => {
  for (const [d, h] of HAM) for (const ma of SAI[h.ten]) {
    const k = cham(h, kem(d, h, ma));
    assert.equal(k.loai, 'lech', `${h.ten}\n${ma}\n${JSON.stringify(k)}`);
    assert.equal(chay(h.mau, h.ten, k.args).gt, k.can, `${k.goi}`);
  }
});

test('ví dụ in trong đề là thật: ca neo khớp bản mẫu, và chỗ điền sẵn là đầu vào mã có sẵn làm đúng', () => {
  for (const [, h] of HAM) for (const [args, can] of h.neo) assert.equal(chay(h.mau, h.ten, args).gt, can, `${h.ten} ${args}`);
  for (const d of DU_AN_NHO) {
    const h = d.ham[0];
    const args = `[${d.o.map((o) => docO(o, o.san)).join(', ')}]`;
    assert.equal(chay(h.coSan, h.ten, args).gt, chay(h.mau, h.ten, args).gt, d.id);
  }
  /* Kết quả viết trong luật và gợi ý mà trông như giá trị thì phải là thứ bản mẫu từng trả về ở một ca neo. */
  const nong = new Set(duAnNho('doan-so-nong-lanh').ham[0].neo.map((n) => n[1]));
  for (const x of ['trúng', 'nóng', 'lạnh']) assert.ok(nong.has(`'${x}'`));
});

test('ca neo và đầu vào người học tìm ra có chạy thật: tắt chúng thì không được nói là đạt', () => {
  const h = duAnNho('chia-tien-tra-sua').ham[0];
  const ma = kem(duAnNho('chia-tien-tra-sua'), h, h.cachViet);
  assert.equal(docKetQua(h, { ...thu(maDeThu(h, ma), yeuCau(h, null)), kiemLai: [] }, null).loai, 'chua');
  const kq = thu(maDeThu(h, h.cachViet), yeuCau(h, null));
  assert.equal(docKetQua(h, kq, null).loai, 'dat');
  assert.equal(docKetQua(h, { ...kq, soLuot: kq.tuChoi + SO_CA_IT_NHAT - 1 }, null).loai, 'chua', 'so được quá ít thì không được nói là đạt');
  /* Bản sai đúng ở một đầu vào đã ghim, dù bộ thử không tự nghĩ ra nó. */
  const lua = 'def phan_moi_nguoi(tong, so_nguoi):\n    if tong == 7919 and so_nguoi == 23:\n        return 0\n    return (tong + so_nguoi - 1) // so_nguoi';
  const k = cham(h, lua, { ghim: ['[7919, 23]', '345'] });
  assert.deepEqual([k.loai, k.goi, k.can], ['lech', 'phan_moi_nguoi(7919, 23)', '345']);
});

test('chưa chạy được thì nói vì sao, không nói là sai: cú pháp, đổi tên hàm, đổi số đầu vào', () => {
  const h = duAnNho('dong-ho-bai-hat').ham[0];
  const loi = (ma) => cham(h, ma);
  assert.equal(loi('def thoi_luong(giay)\n    return 1').dong, 1);
  assert.match(loi('def doi_gio(giay):\n    return 1').tieuDe, /Không thấy hàm `thoi_luong\(\)`/);
  assert.match(loi('def thoi_luong(a, b):\n    return 1').tieuDe, /nhận sai số đầu vào/);
  for (const ma of ['def thoi_luong(giay)\n    return 1', 'def doi_gio(giay):\n    return 1', 'def thoi_luong(a, b):\n    return 1', 'while True:\n    pass']) assert.equal(loi(ma).loai, 'chua', ma);
});

test('ô gõ: đọc được cách gõ thường gặp, chữ lạ thì không đoán', () => {
  const [so, tran] = [{ kieu: 'so' }, { kieu: 'tran' }];
  assert.deepEqual(['215', ' 007 ', '-3', '3.5', '', 'abc', '1e5'].map((x) => docO(so, x)), ['215', '7', '-3', null, null, null, null]);
  for (const x of ['2-1, 0-3', '2-1,0-3', '2-1 0-3', '2 - 1; 0 – 3', '2:1, 0:3']) assert.equal(docO(tran, x), '[(2, 1), (0, 3)]', x);
  assert.deepEqual(['', '2-1, thắng', '2'].map((x) => docO(tran, x)), ['[]', null, null]);
  const ra = (gt) => ({ loai: 'ra', gt, in: '', trong: false });
  assert.deepEqual(haiBen("'3:00'", ra("'3:0'")), { can: '3:00', ra: '3:0' });
  assert.deepEqual(haiBen('5', ra("'5'")), { can: '5', ra: "'5'" }, 'số và chữ khác nhau ở dấu nháy nên phải giữ nháy');
  assert.deepEqual(haiBen("'5'", ra('5')), { can: "'5'", ra: '5' });
  assert.equal(haiBen("'#'", ra("''")).ra, "''", 'chuỗi rỗng mà bỏ nháy là một ô trống');
});

const khoGia = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, m };
};
const D = duAnNho('dong-ho-bai-hat');
const XONG = { truot: 0, giup: false, xong: true, luc: 5 };
const tien = (them) => ({ ...TIEN_DO_MOI, hong: ['[180]', "'3:00'"], ...them });

test('tiến độ: về đúng bước đang dở, mỗi tài khoản một ngăn, dữ liệu hỏng hay đề cũ thì làm lại từ đầu', () => {
  const kho = khoGia();
  const An = { id: 7, that: true };
  assert.deepEqual([TIEN_DO_MOI, tien(), tien({ ham: [XONG, TIEN_DO_MOI.ham[1]] }), tien({ ham: [XONG, XONG] })].map(buocCua), [1, 2, 3, 4]);
  const t = tien({ code: 'def thoi_luong(giay):\n    return 1', ham: [{ truot: 2, giup: true, xong: false, luc: 9 }, TIEN_DO_MOI.ham[1]] });
  assert.ok(ghiTienDoNho(D, t, An, kho));
  assert.deepEqual(docTienDoNho(D, An, kho), t);
  assert.deepEqual(docTienDoNho(D, null, kho), TIEN_DO_MOI, 'người khác dùng chung máy không thấy bài của tài khoản này');
  assert.deepEqual(docTienDoNho({ ...D, phienBan: D.phienBan + 1 }, An, kho), TIEN_DO_MOI);
  for (const x of ['{', '[]', '7', JSON.stringify({ v: 1, ham: 'x', hong: [1, 2], code: 5 })]) {
    kho.setItem(khoaNho(D.id, null), x);
    assert.deepEqual(docTienDoNho(D, null, kho), TIEN_DO_MOI, x);
  }
  assert.equal(ghiTienDoNho(D, t, null, { ...kho, setItem() { throw new Error('đầy'); } }), false);
});

test('sang bước viết thêm thì hàm thứ hai có sẵn chỗ trống, quay lại không bị chép hai lần', () => {
  const lan1 = maCuaBuoc(D, tien({ code: D.ham[0].cachViet }), 3);
  assert.ok(lan1.startsWith(D.ham[0].cachViet) && lan1.includes(D.ham[1].coSan));
  assert.equal(maCuaBuoc(D, tien({ code: lan1 }), 3), lan1);
  assert.equal(maCuaBuoc(D, TIEN_DO_MOI, 2), D.ham[0].coSan);
});

test('kết quả vào hồ sơ chung: đúng bài, đúng mức, và một lần làm sai đổi được gợi ý kèm mã của lần đó', () => {
  const muc = (ham) => {
    const kho = khoGia();
    ghiTienDoNho(D, tien({ ham }), null, kho);
    return bangChungDuAn(null, kho).map((b) => [b.muc, b.bai[0].ma, b.ketQua]);
  };
  const moi = TIEN_DO_MOI.ham[1];
  assert.deepEqual(muc([moi, moi]), [], 'mới tìm chỗ hỏng thì chưa nói gì về bài học');
  assert.deepEqual(muc([XONG, { ...moi, truot: 1 }]), [['dong-ho-bai-hat/thoi_luong', 'PY08', 'tu-lam'], ['dong-ho-bai-hat/thanh_chay', 'PY06', 'chua-duoc']]);
  assert.deepEqual(muc([{ ...XONG, truot: 1 }, { ...XONG, truot: 1, giup: true }]).map((x) => x[2]), ['sai-lan-dau', 'can-goi-y']);

  const kho = khoGia();
  const goiY = () => goiYDuAn(ghepHoSo({ chu: null, kho, mayChu: null }), dangODau(null, kho), (ma) => ma);
  assert.equal(goiY()[0].dangDo, false);
  ghiTienDoNho(D, tien({ ham: [{ ...moi, truot: 1, luc: 3 }, moi] }), null, kho);
  const hs = ghepHoSo({ chu: null, kho, mayChu: null });
  assert.equal(hs.bai[khoaBai('python_advanced', 'PY08')].lanDau, 'sai');
  assert.ok(goiY()[0].id === D.id && goiY()[0].dangDo, 'dự án đang dở đứng đầu');
  /* Dự án khác cần cùng bài đó thì nói ra lần sai, kèm mã của nó để lần theo được. */
  ghiTienDoNho(duAnNho('chia-tien-tra-sua'), tien({ hong: ['[1, 2]', '1'], ham: [{ ...moi, truot: 1, luc: 3 }, moi] }), null, kho);
  const nong = goiY().find((g) => g.id === 'doan-so-nong-lanh');
  assert.deepEqual(nong.vi.length, 1);
  assert.match(nong.vi[0], /chia-tien-tra-sua\/phan_moi_nguoi/);
});

test('gợi ý: hồ sơ trống vẫn có, sở thích đổi thứ tự, tắt gợi ý thì thôi, dự án thiếu bài không bao giờ đứng trên dự án đủ bài', () => {
  const xem = (hoSo, dangO = {}) => goiYDuAn({ ...HO_SO_TRONG, ...hoSo }, dangO, (ma) => ma);
  assert.equal(xem({}).length, DU_AN_GOI_Y.length);
  for (const g of xem({})) assert.ok(g.lyDo.length > 10 && g.hocTruoc, g.id);
  for (const d of DU_AN_NHO) {
    const thich = { khaoSat: { interest: d.soThich } };
    assert.equal(xem(thich)[0].id, d.id);
    assert.match(xem(thich)[0].lyDo, /^Bạn thích /);
    assert.equal(xem({ ...thich, tatGoiY: true })[0].id, DU_AN_NHO[0].id);
  }
  /* Dự án đang làm dở đứng đầu, kể cả khi sở thích hay thứ tự khai báo nghiêng về dự án khác. */
  const [, , do_] = DU_AN_NHO;
  const dau = xem({ khaoSat: { interest: DU_AN_NHO[0].soThich } }, { [do_.id]: 'ở bước "Sửa lại"' })[0];
  assert.deepEqual([dau.id, dau.dangDo], [do_.id, true]);
  /* Mọi tập bài đã học trong số bài các dự án cần. */
  const ma = [...new Set(DU_AN_GOI_Y.flatMap((d) => d.can))];
  const soDu = new Set();
  for (let i = 0; i < 1 << ma.length; i++) {
    const bai = Object.fromEntries(ma.filter((_, j) => i & (1 << j)).map((m) => [khoaBai('python_advanced', m), { xong: true, dung: 0, sai: 0, lanDau: null }]));
    const thieu = xem({ bai, khaoSat: { interest: 'game' } }).map((g) => g.hocTruoc !== null);
    assert.deepEqual(thieu, [...thieu].sort(), Object.keys(bai).join(' '));
    soDu.add(thieu.filter((x) => !x).length);
  }
  assert.deepEqual([...soDu].sort(), [0, 1, 2, 3, 4, 5], 'có tập bài mở được một phần dự án, không thì phép so ở trên không canh gì');
  const het = Object.fromEntries(DU_AN_GOI_Y.map((d) => [d.id, 'xong']));
  assert.deepEqual(xem({}, het), []);
});

test('gợi ý: đổi mục tiêu thì đổi dự án và nói vì sao; bằng chứng làm sai vẫn đứng trên mục tiêu', () => {
  const PY = Array.from({ length: 16 }, (_, i) => `PY${String(i + 1).padStart(2, '0')}`);
  const PD = ['PD06', 'PD12', 'PD14', 'PD21'];
  const hoc = (ds) => Object.fromEntries(ds.map((m) => [khoaBai('python_advanced', m), { xong: true, dung: 3, sai: 0, lanDau: 'dung' }]));
  const xem = (career_target, bai, them = {}, areas = []) =>
    goiYDuAn({ ...HO_SO_TRONG, bai, khaoSat: { career_target, areas, interest: 'cafe', time: '2-4h' }, ...them }, {}, (ma) => ma);
  const dau = (...a) => xem(...a)[0].id;
  for (const n of [0, 1, 3, 9, 15, 16]) {
    const bai = hoc(PY.slice(0, n));
    for (const [muc, h] of Object.entries(HOP_MUC_TIEU)) {
      const [id, cau] = Object.entries(h.vi).filter(([k]) => k !== 'bao-cao-doanh-thu')[0];
      const ds = xem(muc, bai);
      assert.equal(ds[0].id, id, `${muc}, ${n} bài`);
      assert.ok(ds[0].lyDo.startsWith(`Hợp với mục tiêu ${h.goi}: ${cau}. `), ds[0].lyDo);
      assert.equal(ds[1].id, 'chia-tien-tra-sua', 'sở thích đứng ngay sau mục tiêu');
      assert.equal(ds.at(-1).id, 'bao-cao-doanh-thu', 'chưa học pandas thì chưa mời làm báo cáo');
    }
    /* Mục tiêu không dính tới dự án nào thì sở thích quyết, không có câu nào nói về mục tiêu. */
    assert.equal(dau('mon-hoc', bai), 'chia-tien-tra-sua');
    assert.ok(xem('mon-hoc', bai).every((g) => !g.lyDo.includes('Hợp với mục tiêu')));
    assert.equal(dau('nhieu-mang', bai, {}, ['ai', 'du-lieu']), 'doan-so-nong-lanh', 'thử nhiều mảng: theo mảng chọn đầu tiên');
    assert.equal(dau('ai', bai, { tatGoiY: true }), DU_AN_NHO[0].id);
  }
  assert.equal(dau('du-lieu', hoc([...PY, ...PD])), 'bao-cao-doanh-thu', 'đủ bài rồi thì báo cáo thật hợp mục tiêu dữ liệu hơn');
  /* Đủ bài cho mọi dự án nhỏ, từng làm sai định dạng chữ: dự án luyện đúng bài đó lên đầu dù mục tiêu nghiêng về dự án khác. */
  const sai = { ...hoc(PY), [khoaBai('python_advanced', 'PY08')]: { xong: true, dung: 0, sai: 2, lanDau: 'sai' } };
  for (const muc of Object.keys(HOP_MUC_TIEU)) assert.equal(dau(muc, sai), 'dong-ho-bai-hat', muc);
  for (const h of Object.values(HOP_MUC_TIEU)) for (const id of Object.keys(h.vi)) assert.ok(DU_AN_GOI_Y.some((d) => d.id === id), id);
});

test('bài học mà dự án nhắc tới có thật trong giáo trình, và lời gọi trong chương trình cuối khớp tên hàm', () => {
  const bai = baiDuAn();
  for (const d of DU_AN_GOI_Y) for (const m of [...d.can, ...d.luyen]) assert.match(bai[m].href, /^\/lesson\/python_advanced\?lesson=\d+$/);
  for (const d of DU_AN_NHO) for (const h of d.ham) {
    assert.ok(d.can.includes(h.bai), `${d.id}: bài ${h.bai} được ghi kết quả thì phải nằm trong bài cần học trước`);
    assert.ok(d.chuongTrinh.includes(`${h.ten}(`), h.ten);
  }
});
