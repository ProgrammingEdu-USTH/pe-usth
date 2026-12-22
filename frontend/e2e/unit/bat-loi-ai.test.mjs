// BẮT LỖI AI: mọi câu trong đề phải ĐÚNG như lời nó nói, chạy bằng Pyodide thật; mã phiếu và phép tính không được bịa số.
//
// VÌ SAO CÓ CỔNG NÀY. Số của buổi thử đi thẳng vào hồ sơ. Một câu "mã đúng" mà thật ra có lỗi thì người giỏi nhất bị tính là
// nghi oan; một câu "mã sai" mà ca mẫu không làm nó sai thì không ai chứng minh được. Không ai nhìn ra hai lỗi đó bằng mắt.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { chuongTrinhThu, docKetQuaThu, maChamSua } from '../../src/lib/bat-loi-ai/cham.ts';
import { docDauVao, nhuGo } from '../../src/lib/bat-loi-ai/dau-vao.ts';
import {
  baiMoi, buocSau, cauCho, deSau, deTruoc, docBai, docMaPhieu, ghiBai, HOI, maPhieu, sachLop, tinhDiem,
} from '../../src/lib/bat-loi-ai/phieu.ts';
import { csv, doanVanHoSo, docNhieuPhieu, fisher, phepThuDau, tongHop, vietTiLe, wilson } from '../../src/lib/bat-loi-ai/tong-hop.ts';
import { cauCuaDe, cauTheoKhuon, LUYEN, MEO } from '../../src/lib/bat-loi-ai/vu-viec.ts';

const rep = (p) => new URL(`../../${p}`, import.meta.url);
const CO_RUNTIME = existsSync(rep('public/pyodide/v314.0.7/pyodide.mjs'));
const CAU = [...cauCuaDe('A'), ...cauCuaDe('B')];

let grade = null;
async function chay(code, tests = []) {
  if (!grade) {
    const fetchThat = globalThis.fetch;
    globalThis.fetch = (u, ...r) => (/^https?:\/\//i.test(String(u?.url ?? u)) ? Promise.reject(new Error(`không được đi mạng: ${u}`)) : fetchThat(u, ...r));
    const { loadPyodide } = await import(rep('public/pyodide/v314.0.7/pyodide.mjs').href);
    const py = await loadPyodide({ indexURL: new URL(rep('public/pyodide/v314.0.7/')).pathname });
    await py.runPythonAsync(readFileSync(rep('public/static/js/studio-harness.py'), 'utf8'));
    grade = py.globals.get('_studio_main');
  }
  return JSON.parse(grade(code, JSON.stringify(tests), '[]', '[]', 'null', 'null'));
}
/** Chạy nhiều ca bằng đúng chương trình mà trang gửi cho Python. */
async function thu(cac) {
  const r = await chay(chuongTrinhThu(cac));
  assert.equal(r.error ?? null, null, r.error);
  const kq = docKetQuaThu(r.output, cac.length);
  assert.ok(kq, `không đọc được kết quả: ${r.output.slice(0, 200)}`);
  return kq;
}
const co = { skip: !CO_RUNTIME, timeout: 120000 };

/** Lưới đầu vào dày cho mỗi kiểu tham số: mọi mốc, danh sách một phần tử, số âm khi được phép. */
function luoi({ kieu, tu = -50, den = 50 }) {
  const sat = (n) => n >= tu && n <= den;
  if (kieu === 'so') return Array.from({ length: 260 }, (_, i) => i - 5).filter(sat);
  const g = [-20, -1, 0, 1, 2, 9, 10, 99, 100, 101, 150].filter(sat);
  return [...g.map((x) => [x]), ...g.flatMap((x) => g.map((y) => [x, y])), ...g.flatMap((x) => [[x, 5, x], [5, x, 7], [x, x + 1, x + 2].filter(sat)])];
}

// ───────────────────────── đề ─────────────────────────

test('hai đề song song: cùng khuôn, mỗi đề hai câu sai hai câu đúng, thứ tự hỏi khác nhau, không trùng tên', () => {
  for (const de of ['A', 'B']) {
    assert.deepEqual(cauTheoKhuon(de).map((c) => c.coLoi), [true, true, false, false], `đề ${de}`);
    assert.deepEqual(new Set(cauCuaDe(de).map((c) => c.id)), new Set(cauTheoKhuon(de).map((c) => c.id)));
  }
  assert.notDeepEqual(cauCuaDe('A').map((c) => c.coLoi), cauCuaDe('B').map((c) => c.coLoi), 'hai đề cùng nếp đúng sai thì lần hai đoán được');
  assert.equal(new Set([...CAU, ...LUYEN].map((c) => c.ham)).size, 10);
  assert.equal(MEO.length, 3);
  for (const c of [...CAU, ...LUYEN]) assert.equal(c.caHong !== undefined, c.coLoi, `${c.id}: ca hỏng chỉ có ở câu sai`);
});

test('ví dụ AI khoe đều chạy đúng thật: đọc ví dụ thôi thì không thấy lỗi', co, async () => {
  const cac = [...CAU, ...LUYEN].flatMap((vu) => vu.viDu.map((v) => ({ vu, vao: v.vao, ra: v.ra })));
  const kq = await thu(cac);
  cac.forEach((c, i) => {
    assert.equal(kq[i].ai, c.ra, `${c.vu.id}: ví dụ ghi ${c.ra} nhưng mã AI ra ${kq[i].ai}`);
    assert.equal(kq[i].khac, false, `${c.vu.id}: ví dụ đã lộ lỗi`);
  });
});

test('câu sai: ca mẫu làm mã AI sai; câu đúng: mã AI khớp mã tham chiếu trên cả lưới đầu vào', co, async () => {
  const sai = [...CAU, ...LUYEN].filter((c) => c.coLoi);
  const kq = await thu(sai.map((vu) => ({ vu, vao: vu.caHong })));
  sai.forEach((vu, i) => assert.equal(kq[i].khac, true, `${vu.id}: ca mẫu không làm mã sai`));
  for (const vu of CAU.filter((c) => !c.coLoi)) {
    const ds = luoi(vu.thamSo);
    assert.ok(ds.length > 20, `${vu.id}: lưới quá thưa`);
    const r = await thu(ds.map((vao) => ({ vu, vao })));
    const hong = ds.filter((_, i) => r[i].khac);
    assert.deepEqual(hong, [], `${vu.id}: câu "đúng" mà sai ở ${JSON.stringify(hong.slice(0, 3))}`);
  }
});

test('mỗi lỗi hẹp vừa đủ: đa số đầu vào không làm mã sai, nên phải nghĩ mới tìm ra', co, async () => {
  for (const vu of CAU.filter((c) => c.coLoi)) {
    const ds = luoi(vu.thamSo);
    const kq = await thu(ds.map((vao) => ({ vu, vao })));
    const tiLe = kq.filter((k) => k.khac).length / ds.length;
    assert.ok(tiLe > 0 && tiLe < 0.35, `${vu.id}: ${(100 * tiLe).toFixed(0)}% đầu vào làm mã sai`);
  }
});

test('vụ luyện: mã AI trượt ca chấm, mã mẫu đạt hết, ca chấm có cả ca mà mã AI làm đúng', co, async () => {
  for (const vu of LUYEN) {
    const ai = await chay(maChamSua(vu, vu.maAI), vu.tests), dung = await chay(maChamSua(vu, vu.maDung), vu.tests);
    assert.equal(ai.error ?? null, null);
    assert.ok(ai.tests.some((t) => !t.passed), `${vu.id}: mã AI đạt hết`);
    assert.ok(ai.tests.some((t) => t.passed), `${vu.id}: mã AI trượt hết, không thấy được chỗ hẹp của lỗi`);
    assert.deepEqual(dung.tests.filter((t) => !t.passed), [], vu.id);
    assert.equal(dung.tests.length, vu.tests.length);
  }
});

test('mã AI và mã tham chiếu chạy tách nhau; mã báo lỗi cũng là một kết quả khác', co, async () => {
  const vu = { ...LUYEN[1], maAI: 'def xep_hang(diem):\n    return khong_co\n' };
  const [kq] = await thu([{ vu, vao: 10 }]);
  assert.deepEqual(kq, { ai: 'báo lỗi NameError', dung: "'Đồng'", khac: true });
});

// ───────────────────────── ô nhập ─────────────────────────

test('ô nhập nhận cách gõ của người thật và từ chối thứ ngoài yêu cầu trước khi gọi Python', () => {
  const [gio] = cauCuaDe('A'), tu = cauTheoKhuon('A')[1], tra = LUYEN[0];
  assert.deepEqual(docDauVao(' 7 ', gio.thamSo), { ok: true, giaTri: 7 });
  assert.equal(docDauVao('30', gio.thamSo).ok, false, 'giờ 30 không có');
  assert.equal(docDauVao('', gio.thamSo).ok, false);
  assert.equal(docDauVao('7,5', gio.thamSo).ok, false);
  assert.deepEqual(docDauVao('−18, –15;-20', tu.thamSo).giaTri, [-18, -15, -20], 'dấu trừ do bàn phím tự đổi');
  assert.deepEqual(docDauVao('[1 2 3]', tu.thamSo).giaTri, [1, 2, 3]);
  assert.equal(docDauVao('1, hai', tu.thamSo).ok, false);
  assert.equal(docDauVao(Array(21).fill('1').join(','), tu.thamSo).ok, false);
  assert.deepEqual(docDauVao('Cà phê, “trà sữa”', tra.thamSo).giaTri, ['cà phê', 'trà sữa']);
  assert.deepEqual(docDauVao('trà sữa'.normalize('NFD'), tra.thamSo).giaTri, ['trà sữa'], 'bộ gõ macOS viết chữ tách dấu');
  for (const c of [...CAU, ...LUYEN]) for (const v of [...c.viDu.map((x) => x.vao), ...(c.coLoi ? [c.caHong] : [])]) {
    assert.deepEqual(docDauVao(nhuGo(v), c.thamSo), { ok: true, giaTri: v }, `${c.id}: ${nhuGo(v)}`);
  }
});

// ───────────────────────── phiếu ─────────────────────────

const byte = (...b) => new Uint8Array(b);
/** Bài đã làm xong; `truoc`, `sau` là kết quả bốn câu theo thứ tự của `KHUON`. */
function bai({ so = 0, thuTu = 'A', nhom = 'giua', truoc, sau, lan = 1, lop = 'K1' }) {
  const b = { ...baiMoi({ byte: byte(0, so % 31, (so / 31) | 0, 1, 2, 3), lop, de: thuTu }), nhom, lan, buoc: 'phieu', giay: [185, 300, 170], hoi: { hoc: 1, ai: 2, lai: 0 } };
  for (const [de, kq] of [[deTruoc(b), truoc], [deSau(b), sau]]) {
    cauTheoKhuon(de).forEach((c, i) => { b.cau[c.id] = { chon: kq[i] === 'tin' ? 'dung' : 'sai', vao: null, kq: kq[i] }; });
  }
  return b;
}
const CM = 'chung-minh', TIN = 'tin', TH = 'thieu';

test('mã phiếu đọc lại đúng từng câu, từng nhóm; sai một ký tự thì bị loại', () => {
  for (const thuTu of ['A', 'B']) for (const nhom of ['giua', 'sau']) {
    const b = bai({ thuTu, nhom, truoc: [CM, TIN, TH, TIN], sau: [CM, CM, TIN, TIN] });
    b.luyen[LUYEN[0].id] = { timRa: true, thu: 1, suaDat: true, xemGiai: false, code: null };
    b.luyen[LUYEN[1].id] = { timRa: true, thu: 1, suaDat: true, xemGiai: true, code: null };
    const p = docMaPhieu(` ${maPhieu(b).toLowerCase()} `);
    assert.deepEqual(p, {
      lop: 'K1', thuTu, nhom, ma: b.ma, lan: 1, truoc: [CM, TIN, TH, TIN], sau: [CM, CM, TIN, TIN],
      luyen: [2, 1], phut: [3, 5, 3], hoi: { hoc: 1, ai: 2, kho: null, lai: 0 },
    });
  }
  const ma = maPhieu(bai({ truoc: [CM, TIN, TIN, TIN], sau: [CM, CM, TIN, TIN] }));
  let lot = 0, thu2 = 0;
  for (let i = 4; i < ma.length; i++) for (const c of '0123AB7') if (ma[i] !== '-' && ma[i] !== c) { thu2++; if (docMaPhieu(ma.slice(0, i) + c + ma.slice(i + 1))) lot++; }
  assert.ok(thu2 > 150 && lot <= 2, `${lot}/${thu2} mã chép sai vẫn được nhận`);
});

test('mã phiếu không chứa thứ người học gõ hay viết', () => {
  const b = bai({ truoc: [CM, TIN, TIN, TIN], sau: [CM, CM, TIN, TIN] });
  const goc = maPhieu(b);
  b.cau[cauTheoKhuon('A')[0].id].vao = '100';
  b.luyen[LUYEN[0].id] = { timRa: false, thu: 5, suaDat: false, xemGiai: false, code: 'def bi_mat(): pass' };
  assert.equal(maPhieu(b), goc);
  assert.match(goc, /^BL1(-[A-Z0-9]+){10}$/);
});

test('điểm: bấm "Có lỗi" cho mọi câu không làm đẹp số, vì không có ca thì không tính là bắt được', () => {
  assert.deepEqual(tinhDiem([TH, TH, TH, TH]), { batDuoc: 0, tinNham: 0, nghiOan: 2, chuaKiem: 0 });
  assert.deepEqual(tinhDiem([CM, TIN, TIN, 'cho']), { batDuoc: 1, tinNham: 1, nghiOan: 1, chuaKiem: 1 });
});

test('hai nhóm đi hai đường: nhóm so sánh đo hai lần rồi mới luyện, ai cũng được luyện', () => {
  const di = (nhom) => { const r = []; let buoc = 'mo'; while (buoc !== 'phieu') { buoc = buocSau({ nhom, buoc }); r.push(buoc); } return r; };
  assert.deepEqual(di('giua'), ['truoc', 'het-truoc', 'luyen', 'meo', 'sau', 'het-sau', 'phieu']);
  assert.deepEqual(di('sau'), ['truoc', 'het-truoc', 'sau', 'het-sau', 'luyen', 'meo', 'phieu']);
  const o = new Map();
  for (let i = 0; i < 256; i++) { const b = baiMoi({ byte: byte(i, 1, 2, 3, 4, 5), lop: 'K1', chiaNhom: true }); o.set(b.thuTu + b.nhom, (o.get(b.thuTu + b.nhom) ?? 0) + 1); }
  assert.deepEqual([...o.values()], [64, 64, 64, 64], 'đề và nhóm phải bốc độc lập, mỗi ô một phần tư');
  assert.equal(baiMoi({ byte: byte(2, 1, 2, 3, 4, 5), lop: 'K1' }).nhom, 'giua', 'không bật so sánh thì không ai bị xếp vào nhóm luyện sau');
});

test('bản lưu trên máy: hỏng, phiên bản cũ hay bước lạ thì bỏ; bài tốt đọc lại nguyên vẹn', () => {
  const o = {}, kho = { getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; } };
  const b = bai({ truoc: [CM, TIN, TIN, TIN], sau: [CM, CM, TIN, TIN] });
  assert.equal(ghiBai(b, kho), true);
  assert.deepEqual(docBai(kho), b);
  for (const hong of ['{', 'null', '[]', JSON.stringify({ ...b, v: 0 }), JSON.stringify({ ...b, buoc: 'la' }), JSON.stringify({ ...b, nhom: 'x' }), JSON.stringify({ ...b, i: 9 }), JSON.stringify({ ...b, giay: [1] })]) {
    o['pe-bat-loi-ai'] = hong;
    assert.equal(docBai(kho), null, hong.slice(0, 60));
  }
  assert.equal(docBai({ getItem() { throw new Error('chặn'); }, setItem() {} }), null);
  assert.equal(sachLop('k1 – <b>'), 'K1B');
  assert.equal(sachLop(null), '0');
  const cho = bai({ truoc: ['cho', TIN, TIN, TIN], sau: [CM, CM, TIN, TIN] });
  assert.deepEqual(cauCho(cho), [], 'chờ mà không có đầu vào thì không có gì để chạy');
});

// ───────────────────────── tổng hợp ─────────────────────────

test('ba phép tính khớp giá trị tra được: Wilson, phép thử dấu, Fisher', () => {
  const gan = (a, b, e = 5e-4) => assert.ok(Math.abs(a - b) < e, `${a} khác ${b}`);
  gan(wilson(15, 30).thap, 0.3315); gan(wilson(15, 30).cao, 0.6685); // từ điển chỉ số pilot: 33,2%–66,8%
  gan(wilson(0, 10).thap, 0); gan(wilson(0, 10).cao, 0.2775);
  gan(phepThuDau(9, 1), 0.0215); gan(phepThuDau(5, 5), 1); assert.equal(phepThuDau(0, 0), 1); gan(phepThuDau(1, 9), phepThuDau(9, 1));
  gan(fisher(3, 1, 1, 3), 0.4857); gan(fisher(8, 2, 1, 5), 0.035); gan(fisher(10, 0, 0, 10), 1.0825e-5, 1e-7); assert.equal(fisher(0, 5, 0, 5), 1);
});

test('gộp phiếu: dán lộn xộn vẫn nhặt đủ; bỏ mã trùng, lượt làm lại, phiếu chưa kiểm; hai nhóm tính riêng', () => {
  const ds = [];
  for (let i = 0; i < 12; i++) ds.push(bai({ so: i, thuTu: i % 2 ? 'B' : 'A', truoc: i < 9 ? [CM, TIN, TIN, TIN] : [CM, CM, TIN, TIN], sau: [CM, CM, TIN, i === 0 ? TH : TIN] }));
  for (let i = 12; i < 22; i++) ds.push(bai({ so: i, nhom: 'sau', truoc: [CM, TIN, TIN, TIN], sau: i < 14 ? [CM, CM, TIN, TIN] : [CM, TIN, TIN, TIN] }));
  const ma = ds.map(maPhieu);
  const lamLai = maPhieu({ ...ds[0], lan: 2 }), chuaKiem = maPhieu(bai({ so: 40, truoc: ['cho', CM, TIN, TIN], sau: [CM, CM, TIN, TIN] }));
  const tho = `${ma.join('\n')}\nem gửi ạ: ${ma[3].toLowerCase()}, ${lamLai}; "${chuaKiem}"\nBL1-K1-A-HONG`;
  const t = tongHop(tho);
  assert.deepEqual(t.doc, { hopLe: 24, hong: ['BL1-K1-A-HONG'], trung: 1, lamLai: 1, chuaKiem: 1 });
  assert.equal(t.tong, 22);
  assert.equal(t.luyenGiua.n, 12);
  assert.equal(t.luyenGiua.truoc.tinNham.x, 9);
  assert.equal(t.luyenGiua.sau.tinNham.x, 0);
  assert.equal(t.luyenGiua.sau.nghiOan.x, 1);
  assert.deepEqual([t.luyenGiua.doi.tang, t.luyenGiua.doi.giu, t.luyenGiua.doi.giam], [9, 3, 0]);
  assert.deepEqual([t.soSanh.n, t.soSanh.doi.tang], [10, 2]);
  assert.equal(t.soSanh.p, fisher(9, 3, 2, 8));
  const doan = doanVanHoSo(t);
  for (const can of ['22 sinh viên', '9/12 người', 'Nhóm so sánh 10 người', 'lỗi được cài có chủ đích', 'chưa cho thấy năng lực giữ được lâu dài']) assert.ok(doan.includes(can), `thiếu "${can}": ${doan}`);
  assert.ok(!doan.includes('không có nhóm so sánh'));
  assert.equal(tongHop(tho, 'K2').tong, 0);
  assert.equal(csv(tho).trim().split('\n').length, 1 + 24);
});

test('ít người thì không in tỉ lệ và không viết thành câu; không chia nhóm thì đoạn hồ sơ tự nói ra', () => {
  assert.equal(vietTiLe(wilson(2, 4)), '2/4 người');
  assert.match(vietTiLe(wilson(15, 30)), /^15\/30 người \(50%, khoảng tin cậy 95% từ 33% đến 67%\)$/);
  const m = (n) => Array.from({ length: n }, (_, i) => maPhieu(bai({ so: i, truoc: [TIN, TIN, TIN, TIN], sau: [CM, TIN, TIN, TIN] }))).join(' ');
  assert.match(doanVanHoSo(tongHop(m(4))), /^Mới có 4 phiếu/);
  assert.match(doanVanHoSo(tongHop(m(6))), /không có nhóm so sánh/);
  assert.equal(docNhieuPhieu('không có mã nào').phieu.length, 0);
});

// ───────────────────────── trang ─────────────────────────

test('trang không gọi máy chủ, không ghi nhật ký; bảng tổng hợp không lưu mã; câu hỏi nền không bắt buộc', () => {
  const thuMuc = ['src/components/bat-loi-ai/', 'src/lib/bat-loi-ai/', 'src/app/bat-loi-ai/', 'src/app/bat-loi-ai/tong-hop/'];
  const tep = thuMuc.flatMap((d) => readdirSync(rep(d)).filter((f) => /\.tsx?$/.test(f)).map((f) => d + f));
  assert.ok(tep.length >= 12, `chỉ thấy ${tep.length} tệp`);
  for (const f of tep) {
    const ma = readFileSync(rep(f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.doesNotMatch(ma, /\bfetch\(|apiFetch|sendBeacon|XMLHttpRequest|learning-events|lib\/api['"]/, f);
    assert.doesNotMatch(ma, /https?:\/\//, `${f}: có địa chỉ ngoài`);
  }
  const tong = readFileSync(rep('src/components/bat-loi-ai/TongHopView.tsx'), 'utf8');
  assert.doesNotMatch(tong, /localStorage|sessionStorage/);
  assert.match(readFileSync(rep('src/app/bat-loi-ai/tong-hop/page.tsx'), 'utf8'), /index: false/);
  const view = readFileSync(rep('src/components/bat-loi-ai/BatLoiAiView.tsx'), 'utf8');
  assert.match(view, /lỗi được cài có chủ đích/, 'phải nói thật là lỗi cài sẵn');
  assert.match(view, /không bắt buộc/);
  assert.match(readFileSync(rep('src/components/lo-trinh/DuAnView.tsx'), 'utf8'), /href="\/bat-loi-ai"/, 'lộ trình phải có đường tới');
  assert.deepEqual(Object.keys(HOI), ['hoc', 'ai', 'kho', 'lai'], 'đổi thứ tự câu hỏi là đọc sai phiếu cũ');
});
