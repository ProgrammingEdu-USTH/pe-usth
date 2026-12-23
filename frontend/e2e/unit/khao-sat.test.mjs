/**
 * KHẢO SÁT (/khao-sat): màn nào đứng sau màn nào, con đường vẽ cạnh câu hỏi, chỗ bắt đầu viết ra ở Góc học, và câu trả lời đi
 * đâu khi khách tạo tài khoản. Luật chọn bài nằm ở hoi-nhanh.test.mjs, kho câu hỏi ở kho-cau-hoi.test.mjs.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import { baiKeCua } from '../../src/lib/ho-so/bai-ke.ts';
import { docBangChung } from '../../src/lib/ho-so/bang-chung.ts';
import { buocSau, cacCau, CAU, chuCho, chuTraLoi, docCho, luaChon } from '../../src/lib/ho-so/cau-khao-sat.ts';
import { docKhaoSatMayChu, ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { canGui, chuyenNganKhach, guiKhaoSat, noiDen, thanGui } from '../../src/lib/ho-so/dong-bo.ts';
import { baiTuanNay, veDuong } from '../../src/lib/ho-so/duong-hoc.ts';
import { docHoiNhanh, ghiHoiNhanh, khoaHoiNhanh } from '../../src/lib/ho-so/hoi-nhanh.ts';
import { danhDauDaGui, datTatGoiY, docKhaoSat, docKhaoSatLuu, ghiKhaoSat, khoaCua, nhanTuMayChu } from '../../src/lib/ho-so/kho.ts';
import { HO_SO_TRONG } from '../../src/lib/ho-so/kieu.ts';
import { tenBai } from '../../src/lib/ho-so/ten-bai.ts';
import { duongHoc } from '../../src/lib/ho-so/thang.ts';
import { goiYThem, UNG_VIEN } from '../../src/lib/ho-so/ung-vien.ts';
import { MUC_TIEU } from '../../src/lib/lo-trinh/ghep.ts';
import { khoaNhap } from '../../src/lib/nhap-bai.ts';

function kho(dau = {}) {
  const m = new Map(Object.entries(dau));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}
const token = (sub, email) => `x.${Buffer.from(JSON.stringify({ sub, email })).toString('base64url')}.y`;
const KS = { career_target: 'du-lieu', areas: [], skill_detail: [], time: '2-4h', interest: 'music', year: '1' };
const tl = (ma, dung) => ({ id: `${ma}-x`, ma, dung, luc: 1 });
const maDuong = (ks) => duongHoc(ks).bai.map((b) => b.ma);
/** Đi qua đúng hàm ghép của web: dựng hồ sơ bằng tay thì thiếu phần tổng kết theo bài, và ca kiểm xanh vì lý do sai. */
const hoSo = (ks, tra = [], them = {}) => {
  const k = kho();
  ghiKhaoSat(ks, null, k, 5);
  ghiHoiNhanh({ tra, luot: 0, tuDau: false }, null, k);
  return { ...ghepHoSo({ chu: null, kho: k, mayChu: null }), ...them };
};
/** Hồ sơ của người vừa học trong bài thật: `sai` là các bài có một lần viết mã chưa chạy đúng. */
const vuaHoc = (ks, sai) => {
  const k = kho();
  const chu = { id: 7, that: true };
  if (ks) ghiKhaoSat(ks, chu, k, 5);
  for (const [i] of sai) k.setItem(khoaNhap(7, 'python_advanced', i), JSON.stringify({ code: '', score: { firstTry: {} }, done: {}, submitted: true }));
  const hs = ghepHoSo({ chu, kho: k, mayChu: null });
  assert.deepEqual([...new Set(docBangChung(chu, k).flatMap((b) => b.bai.map((x) => x.ma)))].sort(), sai.map(([, ma]) => ma).sort());
  return hs;
};

test('mỗi câu trả lời là một mã mà hồ sơ đọc lại được, và câu nào cũng nói nó đổi điều gì', () => {
  for (const ks of MUC_TIEU.map((career_target) => ({ ...KS, career_target }))) for (const b of cacCau(ks)) {
    const { truong, kieu, vi, hoi } = CAU[b];
    assert.ok(vi.endsWith('.') && hoi.endsWith('?'), b);
    for (const c of luaChon(b, ks)) {
      const v = kieu === 'mot' ? c.ma : [c.ma];
      const lai = docKhaoSat({ ...ks, [truong]: v });
      assert.deepEqual(lai[truong], v, `${b}/${c.ma} bị bỏ khi đọc lại`);
      assert.equal(chuTraLoi(b, lai), c.ten);
    }
  }
  assert.deepEqual(luaChon('muc-tieu', KS).map((c) => c.ma).sort(), [...MUC_TIEU].sort());
});

test('màn nào đứng sau màn nào: chỉ hỏi mảng khi chọn nhiều mảng, chỉ hỏi lại khi có gì để hỏi, sửa một câu thì quay về kết quả', () => {
  assert.equal(buocSau('muc-tieu', KS, [], false), 'da-lam');
  assert.equal(buocSau('muc-tieu', { ...KS, career_target: 'nhieu-mang' }, [], false), 'mang');
  assert.equal(buocSau('nam-hoc', KS, [], false), 'ket-qua');
  assert.equal(buocSau('nam-hoc', { ...KS, skill_detail: ['ham-vong-lap'] }, [], false), 'hoi');
  assert.equal(buocSau('so-thich', KS, [], true), 'ket-qua');
  assert.equal(buocSau('muc-tieu', { ...KS, career_target: 'nhieu-mang' }, [], true), 'mang');
  assert.equal(buocSau('da-lam', { ...KS, skill_detail: ['ham-vong-lap'] }, [], true), 'hoi');
  assert.ok(!luaChon('da-lam', { ...KS, career_target: 'database' }).some((c) => c.ma === 'pandas'), 'học SQL thì đừng hỏi pandas');
  /* Câu nào không đổi được gì thì không hỏi: bài Database chưa có thời lượng nên số giờ mỗi tuần không dùng vào đâu. */
  for (const career_target of MUC_TIEU) assert.equal(cacCau({ ...KS, career_target }).includes('thoi-gian'), baiTuanNay(hoSo({ ...KS, career_target })) !== null, career_target);

  for (const buoc of [...cacCau(KS), 'hoi', 'ket-qua']) for (const sua of [true, false]) assert.deepEqual(docCho(chuCho({ buoc, sua }), KS), { buoc, sua });
  for (const la of ['', '#', '#mang', '#sua-mang', '#abc', '#ket-qua?x=1']) assert.equal(docCho(la, KS), null, la);
});

test('con đường: đủ mọi bài, đúng một lá cờ; sai ở câu hỏi ngắn không bị vẽ là "cần ôn", làm sai trong bài thì có', () => {
  for (const career_target of MUC_TIEU) {
    const ks = { ...KS, career_target, skill_detail: ['ham-vong-lap'] };
    const d = veDuong(hoSo(ks, [tl('PY06', true), tl('PY12', false), tl('PY12', false)]));
    /* Đường chung ghé NumPy hai lần: hai dòng cùng tên thì người học tưởng bị lặp. */
    assert.equal(new Set(d.phan.map((p) => p.ten)).size, d.phan.length);
    const bai = d.phan.flatMap((p) => p.bai);
    assert.deepEqual(bai.map((b) => b.ma), maDuong(ks));
    assert.deepEqual([bai.filter((b) => b.batDau).length, d.phan.filter((p) => p.batDau).length], [1, 1]);
    assert.equal(bai.filter((b) => b.o === 'can-on').length, 0, career_target);
    assert.equal(bai.filter((b) => b.o === 'cho-thay').length, d.tiep.truocDo);
  }
  const d = veDuong(vuaHoc(KS, [[4, 'PY04']]));
  assert.deepEqual(d.phan.flatMap((p) => p.bai).filter((b) => b.o === 'can-on').map((b) => b.ma), ['PY04']);
});

test('tuần này: vừa số phút đã chọn, bắt đầu từ bài kế tiếp; không biết thời lượng thì không đoán', () => {
  for (const [time, phut] of [['duoi-2h', 60], ['2-4h', 120], ['tren-6h', 360]]) {
    const t = baiTuanNay(hoSo({ ...KS, time }));
    assert.equal(t.bai[0].ma, 'PY01');
    assert.ok(t.phut <= phut && t.phut > phut / 2, `${time}: ${t.phut}`);
    assert.equal(new Set(t.bai.map((b) => b.ma)).size, t.bai.length);
  }
  assert.equal(baiTuanNay(hoSo({ ...KS, time: null })), null);
  assert.equal(baiTuanNay(hoSo({ ...KS, career_target: 'database' })), null);
  /* Học xong PY01 tới PY06 mà mã ở PY06 chưa chạy đúng: ôn PY06 trước rồi học PY07, không học lại từ PY06. */
  const h = vuaHoc(KS, [[6, 'PY06']]);
  const bai = Object.fromEntries(['PY01', 'PY02', 'PY03', 'PY04', 'PY05', 'PY06'].map((m) => [`python_advanced:${m}`, { dung: 0, sai: 0, lanDau: null, ...h.bai[`python_advanced:${m}`], xong: true }]));
  assert.deepEqual(baiTuanNay({ ...h, bai }).bai.slice(0, 3).map((b) => b.ma), ['PY06', 'PY07', 'PY08']);
  /* Chưa học gì mà mở thử một bài xa rồi vấp: phần nền bắt đầu từ bài 1, và ai không muốn quay lại thì làm tiếp bài đó. */
  const xa = vuaHoc({ ...KS, time: 'tren-6h' }, [[24, 'NP06']]);
  assert.deepEqual([veDuong(xa).tiep.loai, veDuong(xa).tiep.bai.ma, veDuong(xa).tiep.ke.ma], ['quay-lai', 'PY01', 'NP06']);
  assert.deepEqual(baiTuanNay(xa).bai.slice(0, 3).map((b) => b.ma), ['PY01', 'PY02', 'PY03']);
});

test('Góc học: chưa có mục tiêu và chưa vướng gì thì giữ thứ tự khoá học; có mục tiêu thì nói bài và lý do; đang vướng thì có lối đi tiếp', () => {
  assert.equal(baiKeCua(HO_SO_TRONG), null);
  assert.equal(baiKeCua(hoSo({ ...KS, career_target: null })), null);
  assert.equal(baiKeCua(hoSo(KS, [], { tatGoiY: true })), null, 'tắt gợi ý thì Góc học không được tự gợi ý');
  const moi = baiKeCua(hoSo(KS));
  assert.deepEqual([moi.nhan, moi.href, moi.ke, moi.xong, moi.tong], ['Bắt đầu học', '/lesson/python_advanced?lesson=0', null, 0, 96]);
  const sql = baiKeCua(hoSo({ ...KS, career_target: 'database' }));
  assert.ok(sql.href.startsWith('/lesson/database?lesson=') && sql.lyDo.endsWith('.') && sql.phan && sql.ten);
  const vuong = baiKeCua(vuaHoc(null, [[4, 'PY04']]));
  assert.ok(['Ôn lại', 'Quay lại'].includes(vuong.nhan), vuong.nhan);
  assert.ok(vuong.ke && vuong.ke.href !== vuong.href, 'không ai bị giữ lại ở một bài');
});

test('gợi ý ngoài bài học khớp concepts.js, liên quan tới đường đang đi, và chỉ thứ làm được ngay', () => {
  const nguon = readFileSync(new URL('../../public/quan-may/concepts.js', import.meta.url), 'utf8');
  const chinh = readFileSync(new URL('../../public/quan-may/quan-may.js', import.meta.url), 'utf8');
  const khuc = nguon.slice(nguon.indexOf('const KHOA'), nguon.indexOf('};', nguon.indexOf('const THEO')) + 2);
  const { KHAI_NIEM, THEO } = vm.runInNewContext(`${khuc}; ({ KHAI_NIEM, THEO })`);
  const that = Object.fromEntries(Object.entries(THEO).filter(([id]) => /^ep\d+$/.test(id)).map(([id, kn]) => [id, [...new Set(kn.flatMap((k) => KHAI_NIEM[k].bai.map((b) => b.ma)))].sort()]).filter(([, b]) => b.length));
  const khai = Object.fromEntries(UNG_VIEN.filter((u) => u.loai === 'quan-may').map((u) => [u.id, u.luyen.map((b) => b.ma).sort()]));
  assert.deepEqual(khai, that);
  for (const u of UNG_VIEN) if (u.loai === 'quan-may') assert.ok(chinh.includes(`O('${u.ten.replace('Quán Mây: ', '')}'`), u.ten);

  const duong = new Set(maDuong(KS));
  const them = goiYThem(hoSo(KS), duong, { tenBai });
  assert.deepEqual(them.map((g) => g.id), ['ep3'], 'người mới chưa đủ bài nền cho dự án nhỏ');
  assert.equal(them[0].muc.duong('music'), '/quan-may?goi=music#ep3');
  assert.ok(/^Bắt đầu được ngay, không cần học bài nào trước\./.test(them[0].lyDo) && !them[0].lyDo.includes('uyện'), `người mới bị rủ "luyện" bài chưa học: ${them[0].lyDo}`);
  /* Sai hay bỏ qua một câu hỏi ngắn không phải là làm sai bài học: chưa mở bài đó lần nào. */
  for (const [tra, cau] of [[[tl('S07', null)], 'Bạn chưa trả lời được câu hỏi ngắn về đếm và gộp nhóm.'], [[tl('S07', false), tl('S07', true)], 'Bạn trả lời đúng câu hỏi ngắn về đếm và gộp nhóm ở lần thứ hai.']]) {
    const g = goiYThem(hoSo(KS, tra), duong, { tenBai })[0];
    assert.ok(g.id === 'ep3' && g.lyDo.startsWith(cau), g.lyDo);
    assert.deepEqual(g.vi, ['hoi-nhanh:S07']);
  }
  assert.deepEqual(goiYThem(hoSo(KS), new Set(['PY01'])), []);
  const duAn = UNG_VIEN.find((u) => u.loai === 'du-an');
  const xong = Object.fromEntries(duAn.can.map((b) => [`${b.khoa}:${b.ma}`, { xong: true, dung: 0, sai: 0, lanDau: null }]));
  assert.ok(goiYThem(hoSo(KS, [], { bai: xong }), duong).some((g) => g.id === duAn.id), 'học đủ bài nền thì dự án nhỏ hiện ra');
});

test('khách tạo tài khoản thì câu trả lời đi theo; đăng nhập trên máy chung thì không lấy của người khác', () => {
  const k = kho();
  const an = { id: 7, that: true };
  ghiKhaoSat(KS, null, k, 5);
  ghiHoiNhanh({ tra: [tl('PY06', true)], luot: 1, tuDau: false }, null, k);
  chuyenNganKhach({ id: 9, that: false }, k);
  assert.ok(k.getItem(khoaCua(null)), 'khách không có ngăn riêng nên không chuyển gì');
  chuyenNganKhach(an, k);
  assert.deepEqual([docKhaoSatLuu(an, k).khaoSat, docKhaoSatLuu(an, k).luc, docHoiNhanh(an, k).tra.length], [KS, 5, 1]);
  assert.deepEqual([k.getItem(khoaCua(null)), k.getItem(khoaHoiNhanh(null))], [null, null]);
  /* Tài khoản đã có câu trả lời thì giữ của nó. */
  ghiKhaoSat({ ...KS, interest: 'game' }, null, k, 9);
  chuyenNganKhach(an, k);
  assert.equal(docKhaoSatLuu(an, k).khaoSat.interest, 'music');
  /* Khách đã tắt gợi ý thì tài khoản mới cũng tắt. */
  datTatGoiY(true, null, k);
  const binh = { id: 8, that: true };
  chuyenNganKhach(binh, k);
  assert.equal(docKhaoSatLuu(binh, k).tatGoiY, true);
});

test('gửi lên máy chủ: đúng dạng route nhận, chỉ tài khoản thật, không đè bản mới hơn, gửi rồi thì thôi', () => {
  assert.deepEqual(thanGui(null), { skipped: true });
  assert.deepEqual(thanGui({ ...KS, areas: ['ai'] }), { career_target: 'du-lieu', time: '2-4h', interest: 'music', year: '1' }, 'areas chỉ đi kèm nhiều mảng');
  assert.deepEqual(thanGui({ career_target: null, areas: [], skill_detail: ['numpy'], time: null, interest: null, year: null }), { skipped: true, skill_detail: ['numpy'] });
  const k = kho();
  const an = { id: 7, that: true };
  const mc = { chu: 7, xongPython: [], phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0, coKhaoSat: true };
  assert.equal(canGui(an, mc, k), false, 'chưa trả lời thì không có gì để gửi');
  ghiKhaoSat(KS, an, k, 100);
  assert.equal(canGui(an, mc, k), true);
  assert.equal(canGui(an, { ...mc, lucKhaoSat: 200 }, k), false);
  assert.equal(canGui(an, { ...mc, coKhaoSat: false }, k), false, 'production chưa có route thì đừng bắn 400 mỗi lần mở trang');
  assert.equal(canGui({ id: 7, that: false }, mc, k), false);
  danhDauDaGui(99, an, k);
  assert.equal(canGui(an, mc, k), true, 'vừa sửa trong lúc gửi thì bản mới vẫn phải gửi');
  danhDauDaGui(100, an, k);
  assert.equal(canGui(an, mc, k), false);
  datTatGoiY(true, an, k);
  assert.deepEqual([docKhaoSatLuu(an, k).daGui, docKhaoSatLuu(an, k).khaoSat], [true, KS]);
});

test('hai máy, đồng hồ lệch nhau: đã gửi thì theo máy chủ, chưa gửi thì bản vừa sửa thắng, và câu trả lời máy chủ tới muộn không đè nó', () => {
  const an = { id: 7, that: true };
  const doi = { ...KS, interest: 'game' };
  const xem = (k) => { const m = docKhaoSatLuu(an, k); return [m.khaoSat?.interest ?? null, m.daGui]; };
  /* Đồng hồ máy này chạy nhanh: bản đã gửi mang giờ 900, máy khác sửa sau mang giờ máy chủ 150. */
  let k = kho();
  ghiKhaoSat(KS, an, k, 900);
  nhanTuMayChu(doi, 150, an, k);
  assert.deepEqual(xem(k), ['music', false], 'chưa gửi: giữ bản vừa sửa');
  danhDauDaGui(900, an, k);
  datTatGoiY(true, an, k);
  nhanTuMayChu(doi, 150, an, k);
  assert.deepEqual([...xem(k), docKhaoSatLuu(an, k).tatGoiY], ['game', true, true]);
  /* Đồng hồ máy này chạy chậm 10 phút: bản sửa vẫn mới hơn bản nó sửa, kể cả "Xoá câu trả lời". */
  const mayChuLuc = Date.now() + 600_000;
  k = kho();
  nhanTuMayChu(KS, mayChuLuc, an, k);
  ghiKhaoSat(doi, an, k);
  nhanTuMayChu(KS, mayChuLuc, an, k);
  assert.deepEqual(xem(k), ['game', false]);
  assert.equal(canGui(an, { chu: 7, coKhaoSat: true, lucKhaoSat: mayChuLuc }, k), true);
  ghiKhaoSat(null, an, k);
  assert.equal(canGui(an, { chu: 7, coKhaoSat: true, lucKhaoSat: mayChuLuc }, k), true, 'xoá trên máy chạy chậm mà không tới máy chủ');
  /* Hỏi máy chủ lúc bản trên máy còn là 5, trong lúc chờ thì người học sửa: câu trả lời đang cầm là câu cũ. */
  k = kho();
  ghiKhaoSat(KS, an, k, 5);
  ghiKhaoSat(doi, an, k, 6);
  nhanTuMayChu(KS, 9000, an, k, 5);
  assert.deepEqual([...xem(k), docKhaoSatLuu(an, k).luc > 9000], ['game', false, true]);
  danhDauDaGui(docKhaoSatLuu(an, k).luc, an, k);
  nhanTuMayChu(KS, 1, an, k, 5);
  assert.deepEqual(xem(k), ['game', true]);
});

test('máy mới, máy chủ chưa trả lời: "Để sau" hay một cú chạm không xoá câu trả lời đã có trong tài khoản', () => {
  const an = { id: 7, that: true };
  const cu = { ...KS, skill_detail: ['numpy'] };
  let k = kho();
  ghiKhaoSat(null, an, k, undefined, true);
  nhanTuMayChu(cu, 50, an, k);
  assert.deepEqual([docKhaoSatLuu(an, k).khaoSat, docKhaoSatLuu(an, k).daGui, docKhaoSatLuu(an, k).mu], [cu, true, false]);
  k = kho();
  ghiKhaoSat({ ...KS, career_target: 'ai', time: null, interest: null, year: null }, an, k, undefined, true);
  nhanTuMayChu(cu, 50, an, k);
  assert.deepEqual([docKhaoSatLuu(an, k).khaoSat, docKhaoSatLuu(an, k).daGui], [{ ...cu, career_target: 'ai' }, false], 'câu vừa chọn thắng, câu còn trống lấy từ bản cũ');
  assert.equal(canGui(an, { chu: 7, coKhaoSat: true, lucKhaoSat: 50 }, k), true);
});

/** Trình duyệt giả tối thiểu quanh `fetch`; `tra(path, method, body)` trả thân, hoặc null là 404. */
async function trongMay({ dau = {}, the = {} }, tra, viec) {
  const ten = ['localStorage', 'sessionStorage', 'document', 'fetch', 'window'];
  const cu = ten.map((t) => globalThis[t]);
  const k = kho({ pe_access: token(7, 'an@x.vn'), ...dau });
  const goi = [];
  try {
    Object.assign(globalThis, { localStorage: k, sessionStorage: kho(the), document: { cookie: '' }, window: { localStorage: k } });
    globalThis.fetch = async (u, o = {}) => {
      const p = new URL(String(u), 'http://x').pathname, m = o.method ?? 'GET', body = o.body ? JSON.parse(o.body) : null;
      goi.push([m, p, body]);
      const t = await tra(p, m, body, k);
      return t instanceof Response ? t : new Response(JSON.stringify(t ?? {}), { status: t ? 200 : 404 });
    };
    return await viec(k, goi);
  } finally {
    ten.forEach((t, i) => { globalThis[t] = cu[i]; });
  }
}
const het = async () => { for (let i = 0; i < 20; i++) await new Promise((xong) => setTimeout(xong, 1)); };

test('sửa hai lần liền tay: gửi lần lượt, bản cuối ở máy chủ là bản cuối trên máy; đổi tài khoản lúc chờ thì không chép nhầm', async () => {
  const an = { id: 7, that: true };
  const hang = [];
  let mo, lanGui = 0;
  const cho = new Promise((xong) => { mo = xong; });
  await trongMay({}, async (p, m, body) => {
    if (p !== '/api/survey') return { ok: true };
    if (m === 'GET') return { ok: true, survey: hang.at(-1) ?? null, created_at: hang.length ? new Date(1000 * hang.length).toISOString() : null };
    if (!lanGui++) await cho; // lượt đầu đi chậm hơn lượt sau
    hang.push(body);
    return { ok: true };
  }, async (k) => {
    const mc = { chu: 7, coKhaoSat: true, lucKhaoSat: 0 };
    ghiKhaoSat(KS, an, k);
    const mot = guiKhaoSat(mc);
    ghiKhaoSat({ ...KS, career_target: 'ai' }, an, k);
    const hai = guiKhaoSat(mc);
    await het();
    mo();
    await Promise.all([mot, hai]);
    assert.deepEqual(hang.map((h) => h.career_target), ['du-lieu', 'ai']);
    assert.deepEqual([docKhaoSatLuu(an, k).khaoSat.career_target, docKhaoSatLuu(an, k).daGui, docKhaoSatLuu(an, k).luc], ['ai', true, 2000]);
  });
  await trongMay({}, (p, m, b, k) => {
    k.setItem('pe_access', token(8, 'binh@x.vn')); // thẻ khác vừa đăng nhập người khác
    return { ok: true, survey: { career_target: 'ai' }, created_at: new Date(5000).toISOString() };
  }, async (k) => {
    assert.equal(await docKhaoSatMayChu(), null);
    assert.equal(k.getItem(khoaCua({ id: 8, that: true })), null, 'câu trả lời của người này nằm trong ngăn của người kia');
  });
});

test('vào tài khoản xong thì đi đâu: hỏi đúng một lần, không hỏi lại người đã trả lời hay đã bấm "Để sau", máy chủ im thì về Góc học', async () => {
  const di = (cungNguoi, dau, khaoSatMayChu, the) => trongMay({ the }, (p) => (p.includes('/survey') ? khaoSatMayChu : { ok: true }), async (k, goi) => {
    dau?.(k);
    const toi = await noiDen(cungNguoi);
    await het();
    return { toi, khach: k.getItem(khoaCua(null)), gui: goi.filter(([m, p]) => m === 'POST' && p === '/api/survey').map(([, , b]) => b) };
  });
  const an = { id: 7, that: true };
  const chuaCo = { ok: true, survey: null, created_at: null };
  const coRoi = { ok: true, survey: { career_target: 'ai' }, created_at: new Date(9).toISOString() };
  const khachLam = (k) => ghiKhaoSat(KS, null, k, 5);
  assert.equal((await di(true)).toi, '/khao-sat', 'vừa đăng ký');
  const dangKy = await di(true, khachLam, chuaCo);
  assert.deepEqual([dangKy.toi, dangKy.gui.length, dangKy.khach], ['/', 1, null], 'trả lời lúc còn là khách thì gửi luôn, không đợi mở lại /khao-sat');
  assert.equal((await di(true, (k) => ghiKhaoSat(null, null, k, 5))).toi, '/', 'đã bấm "Để sau" lúc còn là khách');
  assert.equal((await di(false, (k) => ghiKhaoSat(null, an, k, 5))).toi, '/');
  assert.equal((await di(false, khachLam)).toi, '/', 'máy chủ chưa có route thì không đẩy ai đi đâu');
  assert.equal((await di(false, null, coRoi)).toi, '/');
  const nguoiKhac = await di(false, khachLam, chuaCo);
  assert.ok(nguoiKhac.toi === '/khao-sat' && nguoiKhac.khach && !nguoiKhac.gui.length, 'đăng nhập trên máy chung không lấy câu trả lời của khách');
  const mangXaHoi = await di(false, khachLam, chuaCo, { 'pe-khao-sat-vua-lam': '1' });
  assert.deepEqual([mangXaHoi.toi, mangXaHoi.khach, mangXaHoi.gui.length], ['/', null, 1], 'vừa làm khảo sát rồi tạo tài khoản bằng Google ở cùng thẻ: đừng hỏi lại từ đầu');
  assert.ok((await di(false, khachLam, coRoi, { 'pe-khao-sat-vua-lam': '1' })).khach, 'tài khoản đã có câu trả lời thì giữ của nó');
});
