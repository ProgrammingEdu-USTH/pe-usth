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
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { canGui, chuyenNganKhach, noiDen, thanGui } from '../../src/lib/ho-so/dong-bo.ts';
import { baiTuanNay, veDuong } from '../../src/lib/ho-so/duong-hoc.ts';
import { docHoiNhanh, ghiHoiNhanh, khoaHoiNhanh, tuHoiNhanh } from '../../src/lib/ho-so/hoi-nhanh.ts';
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
const bangChung = (tra) => { const k = kho(); ghiHoiNhanh({ tra, luot: 0, tuDau: false }, null, k); return tuHoiNhanh(null, k); };
const hoSo = (ks, tra = [], them = {}) => ({ ...HO_SO_TRONG, khaoSat: ks, daHoi: true, bangChung: bangChung(tra), ...them });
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

  for (const buoc of [...cacCau(KS), 'hoi', 'ket-qua']) for (const sua of [true, false]) assert.deepEqual(docCho(chuCho({ buoc, sua }), KS), { buoc, sua });
  for (const la of ['', '#', '#mang', '#sua-mang', '#abc', '#ket-qua?x=1']) assert.equal(docCho(la, KS), null, la);
});

test('con đường: đủ mọi bài, đúng một lá cờ; sai ở câu hỏi ngắn không bị vẽ là "cần ôn", làm sai trong bài thì có', () => {
  for (const career_target of MUC_TIEU) {
    const ks = { ...KS, career_target, skill_detail: ['ham-vong-lap'] };
    const d = veDuong(hoSo(ks, [tl('PY06', true), tl('PY12', false), tl('PY12', false)]));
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
  /* Sửa ở máy khác: bản mới hơn từ máy chủ được chép về, bản cũ hơn thì không đè, và lựa chọn tắt gợi ý ở máy này còn nguyên. */
  nhanTuMayChu({ ...KS, interest: 'game' }, 50, an, k);
  assert.equal(docKhaoSatLuu(an, k).khaoSat.interest, 'music');
  nhanTuMayChu({ ...KS, interest: 'game' }, 150, an, k);
  assert.deepEqual([docKhaoSatLuu(an, k).khaoSat.interest, docKhaoSatLuu(an, k).tatGoiY, canGui(an, { ...mc, lucKhaoSat: 150 }, k)], ['game', true, false]);
});

test('vào tài khoản xong thì đi đâu: hỏi đúng một lần, không hỏi lại người đã trả lời hay đã bấm "Để sau", máy chủ im thì về Góc học', async () => {
  const cu = [globalThis.localStorage, globalThis.document, globalThis.fetch, globalThis.window];
  try {
    const di = async (cungNguoi, dau, khaoSatMayChu) => {
      const k = kho({ pe_access: token(7, 'an@x.vn') });
      dau?.(k);
      globalThis.localStorage = k;
      globalThis.document = { cookie: '' };
      globalThis.window = { localStorage: k };
      globalThis.fetch = async (u) => {
        if (!String(u).includes('/survey')) return new Response('{"ok":true}');
        return khaoSatMayChu ? new Response(JSON.stringify(khaoSatMayChu)) : new Response('{}', { status: 404 });
      };
      return noiDen(cungNguoi);
    };
    const an = { id: 7, that: true };
    assert.equal(await di(true), '/khao-sat', 'vừa đăng ký');
    assert.equal(await di(true, (k) => ghiKhaoSat(KS, null, k, 5)), '/', 'đã trả lời lúc còn là khách');
    assert.equal(await di(true, (k) => ghiKhaoSat(null, null, k, 5)), '/', 'đã bấm "Để sau" lúc còn là khách');
    assert.equal(await di(false, (k) => ghiKhaoSat(null, an, k, 5)), '/');
    assert.equal(await di(false, (k) => ghiKhaoSat(KS, null, k, 5)), '/', 'máy chủ chưa có route thì không đẩy ai đi đâu');
    assert.ok(globalThis.localStorage.getItem(khoaCua(null)), 'đăng nhập vào tài khoản có sẵn không lấy câu trả lời của khách trên máy');
  } finally {
    [globalThis.localStorage, globalThis.document, globalThis.fetch, globalThis.window] = cu;
  }
});
