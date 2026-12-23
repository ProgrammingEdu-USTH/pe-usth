// "LỘ TRÌNH CỦA BẠN" → bài kế tiếp. Luật phải đứng vững: không bao giờ mời người học vào bài họ chưa học nổi.
//
// VÌ SAO CÓ CỔNG NÀY. Bản đầu gắn tay bài vào từng bước: bước 2 của người mới tinh trỏ thẳng vào D09, bài cần 29 bài họ
// chưa học. Không ai thấy vì trang vẫn chạy bình thường. Các ca dưới đi hết lộ trình bằng chính hàm mà trang dùng, và thử
// cả bộ xếp hạng cố tình phá (đóng vai mô hình học máy đoán sai).
import assert from 'node:assert/strict';
import test from 'node:test';

import { baiKeChung } from '../../src/lib/ho-so/buoc-tiep.ts';
import { HO_SO_TRONG } from '../../src/lib/ho-so/kieu.ts';
import {
  BUOC, CHO_CHAY, DA_BIET, MA_BUOC, MUC_TIEU, boBuoc, chuyen, docLoTrinh, ghiLoTrinh, loTrinhMau, themBuoc,
} from '../../src/lib/lo-trinh/cua-ban.ts';
import {
  baiNen, goiYTiep, hocSau, lapKeHoach, mocDaDat, soTuan, tuKhaoSat,
} from '../../src/lib/lo-trinh/ke-hoach.ts';
import { CAY } from './_cay-bai.mjs';

const MUC = Object.keys(MUC_TIEU), CHO = Object.keys(CHO_CHAY);

/** Hồ sơ giả: `xong` là mã bài đã học, `sai` là {mã: số câu vướng lần đầu}. */
const hoSo = ({ xong = [], sai = {}, phanVung = [] } = {}) => {
  const bai = {};
  const lay = (ma) => (bai[`${CAY.bai[ma].khoa}:${ma}`] ??= { xong: false, dung: 0, sai: 0, lanDau: null });
  for (const ma of xong) lay(ma).xong = true;
  for (const [ma, n] of Object.entries(sai)) Object.assign(lay(ma), { sai: n, lanDau: 'sai' });
  return { ...HO_SO_TRONG, bai, phanVung };
};
/** Số ngẫu nhiên có hạt giống, để ca đỏ lặp lại được. */
const ngauNhien = (hat) => () => ((hat = (hat * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pha = (ds) => [...ds].reverse().concat('KHONG_CO_BAI_NAY');

function dungLuat(l, hs, kh, { chinh, khac }, cho) {
  const mucs = [chinh, ...khac].filter(Boolean);
  for (const g of mucs) {
    assert.ok(g.lyDo.length > 10, `${cho}: thiếu lý do`);
    assert.ok(l.thu.includes(g.buoc), `${cho}: gợi ý bước ${g.buoc} không có trong lộ trình`);
    if (!g.ma) continue;
    assert.equal(kh.tt[g.ma], 'con', `${cho}: mời bài ${g.ma} đang ở trạng thái ${kh.tt[g.ma]}`);
    const no = CAY.bai[g.ma].can.filter((c) => kh.tt[c] === 'con');
    assert.deepEqual(no, [], `${cho}: ${g.ma} còn nợ ${no}`);
    assert.deepEqual(g.thieu, CAY.bai[g.ma].can.filter((c) => kh.tt[c] === 'bo'), `${cho}: không nói bài đã bỏ`);
  }
  assert.ok(khac.length <= 2);
  assert.equal(new Set(mucs.map((g) => g.buoc)).size, mucs.length, `${cho}: hai lựa chọn cùng một bước`);
}

test('mọi mã bài của các bước có thật, và cây bài xếp bài cần trước đứng trước', () => {
  for (const m of MA_BUOC) for (const ma of [...BUOC[m].bai, ...(BUOC[m].sau ?? [])]) assert.ok(CAY.bai[ma], `${m} → ${ma}`);
  CAY.thu.forEach((ma, i) => CAY.bai[ma].can.forEach((c) => {
    const j = CAY.thu.indexOf(c);
    assert.ok(j >= 0 && j < i, `${ma} đứng trước bài ${c} mà nó cần`);
  }));
});

test('bước nào cũng có việc để làm: có bài, có tập Quán Mây, hoặc có tài liệu ngoài', () => {
  for (const m of MA_BUOC) assert.ok(BUOC[m].bai.length || BUOC[m].choi?.length || BUOC[m].doc?.length, m);
});

test('đi theo gợi ý từ đầu tới cuối ở cả 12 lộ trình mẫu: không bài nào thiếu bài trước, không bài nào mời hai lần', () => {
  for (const muc of MUC) for (const cho of CHO) {
    let l = loTrinhMau(muc, cho);
    const xong = [], dau = lapKeHoach(l, CAY).con;
    for (let i = 0; ; i++) {
      assert.ok(i < 200, `${muc}/${cho}: đi mãi không hết`);
      const hs = hoSo({ xong }), kh = lapKeHoach(l, CAY, hs), g = goiYTiep(l, CAY, hs, kh);
      dungLuat(l, hs, kh, g, `${muc}/${cho} lượt ${i}`);
      if (!g.chinh) break;
      if (g.chinh.ma) {
        assert.ok(!xong.includes(g.chinh.ma));
        xong.push(g.chinh.ma);
      } else l = { ...l, xong: [...l.xong, g.chinh.buoc] };
    }
    assert.equal(xong.length, dau, `${muc}/${cho}: số bài đã đi khác số bài báo lúc đầu`);
    const kh = lapKeHoach(l, CAY, hoSo({ xong }));
    assert.equal(kh.con, 0);
    assert.equal(kh.qua.size, l.thu.length);
  }
});

test('2 000 lộ trình xáo ngẫu nhiên với bộ xếp hạng CỐ TÌNH PHÁ: vẫn không mời ai vào bài thiếu bài trước', () => {
  const r = ngauNhien(20261223), chon = (ds) => ds[Math.floor(r() * ds.length)];
  for (let i = 0; i < 2000; i++) {
    let l = loTrinhMau(chon(MUC), chon(CHO));
    for (let k = Math.floor(r() * 7); k > 0; k--) {
      const m = chon(MA_BUOC), viec = Math.floor(r() * 5);
      if (viec === 0) l = themBuoc(l, m);
      else if (viec === 1) l = boBuoc(l, m);
      else if (viec === 2 && l.thu.includes(m)) l = chuyen(l, m, Math.floor(r() * l.thu.length));
      else if (viec === 3) l = { ...l, biet: [...new Set([...l.biet, chon(Object.keys(DA_BIET))])] };
      else l = { ...l, bietBai: [...l.bietBai, chon(CAY.thu)] };
    }
    const hs = hoSo({ xong: CAY.thu.filter(() => r() < 0.15), sai: Object.fromEntries(CAY.thu.filter(() => r() < 0.05).map((m) => [m, 3])) });
    const kh = lapKeHoach(l, CAY, hs), that = goiYTiep(l, CAY, hs, kh), hong = goiYTiep(l, CAY, hs, kh, pha);
    dungLuat(l, hs, kh, that, `mẫu ${i}`);
    dungLuat(l, hs, kh, hong, `mẫu ${i}, xếp hạng phá`);
    assert.deepEqual(hong.chinh, that.chinh, `mẫu ${i}: bộ xếp hạng đổi được bài chính, trong khi bài chính là theo thứ tự người học xếp`);
    assert.equal(kh.daHoc + kh.daBiet + kh.con + Object.values(kh.cuaBuoc).flat().filter((m, j, a) => a.indexOf(m) === j && kh.tt[m] === 'bo').length, kh.tong);
  }
});

test('người học đổi thứ tự thì gợi ý đi theo, và nói đúng vì sao lại là bài nền', () => {
  const l = chuyen(loTrinhMau(), 'quyen', 0), g = goiYTiep(l, CAY).chinh;
  assert.ok(baiNen(BUOC.quyen.bai, CAY).has(g.ma), `${g.ma} không phải bài mà bước “${BUOC.quyen.ten}” cần`);
  if (g.buoc !== 'quyen') assert.match(g.lyDo, new RegExp(BUOC.quyen.ten));
});

test('khai đã biết và bỏ bớt: ít bài hơn, nhưng số bài ĐÃ HỌC không tăng', () => {
  const l = loTrinhMau(), dau = lapKeHoach(l, CAY);
  const biet = lapKeHoach({ ...l, biet: ['ma'] }, CAY), bo = lapKeHoach(boBuoc(l, 'ma'), CAY), bai = lapKeHoach({ ...l, bietBai: ['PY16'] }, CAY);
  for (const [ten, k] of Object.entries({ biet, bo, bai })) {
    assert.equal(k.daHoc, 0, `${ten}: khai thôi mà số bài đã học tăng`);
    assert.ok(k.con < dau.con, `${ten}: không bớt bài nào`);
  }
  assert.ok(bai.daBiet >= baiNen(['PY16'], CAY).size, 'biết bài sau thì phải biết mọi bài nó cần');
  assert.equal(bo.cuaBuoc.ma, undefined);
});

test('bài đã học, phần đã vững và mốc đọc từ hồ sơ chung', () => {
  const l = loTrinhMau(), dau = lapKeHoach(l, CAY);
  const mot = lapKeHoach(l, CAY, hoSo({ xong: [CAY.thu.find((m) => dau.tt[m] === 'con' && dau.nha[m] === 'vitri')] }));
  assert.equal(mot.daHoc, 1);
  assert.equal(mot.con, dau.con - 1);
  const nut = CAY.bai[dau.cuaBuoc.ma[0]].nut, vung = lapKeHoach(l, CAY, hoSo({ phanVung: [nut] }));
  assert.equal(vung.tt[dau.cuaBuoc.ma[0]], 'vung');
  assert.deepEqual(mocDaDat(l, dau), []);
  const het = { ...l, xong: [...l.thu] };
  assert.ok(mocDaDat(het, lapKeHoach(het, CAY)).length >= 1);
  assert.equal(soTuan(dau, { ...l, moiTuan: 3 }), Math.ceil(dau.con / 3));
});

test('bài “học sâu hơn” báo đúng số bài còn thiếu', () => {
  const l = loTrinhMau(), kh = lapKeHoach(l, CAY);
  for (const m of MA_BUOC) for (const { ma, thieu } of hocSau(m, kh, CAY)) {
    assert.equal(thieu, [...baiNen(CAY.bai[ma].can, CAY)].filter((x) => kh.tt[x] === 'con' || kh.tt[x] === 'bo').length, ma);
  }
});

test('lộ trình đầu tiên theo khảo sát: mỗi thay đổi có một câu vì sao, không trả lời thì không đổi gì', () => {
  const trong = { career_target: null, areas: [], skill_detail: [], time: null, interest: null, year: null };
  const mau = loTrinhMau();
  assert.deepEqual(tuKhaoSat(mau, null), { l: mau, vi: [] });
  assert.deepEqual(tuKhaoSat(mau, trong).vi, []);
  const ai = tuKhaoSat(mau, { ...trong, career_target: 'ai' });
  assert.equal(ai.l.muc, 'ai');
  assert.deepEqual(ai.l.thu, loTrinhMau('ai').thu);
  assert.equal(ai.vi.length, 1);
  assert.equal(tuKhaoSat(mau, { ...trong, career_target: 'nhieu-mang', areas: ['database', 'ai'] }).l.muc, 'tracuu');
  const khai = tuKhaoSat(mau, { ...trong, skill_detail: ['ham-vong-lap', 'sql-group-by', 'ma-la'] });
  assert.deepEqual(khai.l, mau, 'lời khai ở khảo sát tự bỏ bài của người học');
  assert.match(khai.vi[0], /hàm và vòng lặp, GROUP BY.*vẫn nằm trong lộ trình/);
  assert.deepEqual(tuKhaoSat(mau, { ...trong, skill_detail: ['sql-group-by'] }, true).vi, [], 'đã trả lời câu hỏi rồi mà vẫn nhắc lời khai');
});

/** Câu hỏi nhanh đã trả lời: {mã mốc: đúng?}. */
const hoiNhanh = (tra, xong = [], tuDau = false) => ({
  ...hoSo({ xong }), tuDau,
  bangChung: Object.entries(tra).map(([ma, dung]) => ({ nguon: 'hoi-nhanh', muc: ma, bai: [{ khoa: CAY.bai[ma]?.khoa ?? 'python_advanced', ma }], kieu: 'tra-loi', ketQua: dung ? 'tu-lam' : 'chua-duoc', luc: 5 })),
});

test('câu hỏi nhanh trả lời đúng chỉ dời chỗ bắt đầu: không bài nào mất, có nói vì câu nào, và cuối cùng vẫn mời lại phần đầu', () => {
  /* Bước Database do người học tự xếp lên đầu, để thử câu hỏi về Python không đổi được bài Database. */
  const l = { ...chuyen(loTrinhMau(), 'vitri', 0), xong: ['usecase'] }, dau = lapKeHoach(l, CAY), goc = goiYTiep(l, CAY).chinh.ma;
  const co = Object.keys(CAY.bai).includes('PY12') ? { PY06: true, PY12: true } : assert.fail('lộ trình mẫu không còn dùng PY12');
  const python = chuyen(l, 'ma', 0), hs = hoiNhanh(co), g = goiYTiep(python, CAY, hs).chinh;
  assert.equal(lapKeHoach(python, CAY, hs).con, dau.con, 'trả lời đúng mà lộ trình mất bài');
  const phu = baiNen(['PY12'], CAY);
  assert.ok(!phu.has(g.ma) && CAY.bai[g.ma].can.some((c) => phu.has(c)), `mời ${g.ma}, không phải bài đứng ngay sau phần đã trả lời đúng`);
  assert.match(g.lyDo, /danh sách và từ điển.*vẫn nằm trong lộ trình/);
  assert.doesNotMatch(g.lyDo, /chuỗi và ký tự/, 'mốc thấp nằm sẵn trong mốc cao mà vẫn kể');
  assert.deepEqual(g.vi, ['hoi-nhanh:PY12']);
  assert.equal(goiYTiep(python, CAY, hoiNhanh(co, [], true)).chinh.ma, goiYTiep(python, CAY).chinh.ma, 'chọn học từ bài 1 mà vẫn bị dời');
  assert.equal(goiYTiep(python, CAY, hoiNhanh({ PY12: false })).chinh.ma, goiYTiep(python, CAY).chinh.ma, 'trả lời sai mà vẫn được dời');
  assert.equal(goiYTiep(l, CAY, hs).chinh.ma, goc, 'câu hỏi về Python đổi được bài Database');
  const sql = goiYTiep(chuyen(loTrinhMau(), 'vitri', 0), CAY, hoiNhanh({ S06: true, S07: true })).chinh;
  assert.deepEqual([sql.vi, CAY.bai[sql.ma].khoa], [['hoi-nhanh:S07'], 'python_advanced'], 'nhảy qua cả bước đầu mà không nói vì câu nào');
  /* Đi hết phần sau rồi thì mời lại phần đầu, không báo là đã xong lộ trình. */
  let x = python;
  const xong = [];
  for (let i = 0; i < 200; i++) {
    const h = hoiNhanh(co, xong), kh = lapKeHoach(x, CAY, h), t = goiYTiep(x, CAY, h, kh).chinh;
    if (!t) break;
    if (!t.ma) { x = { ...x, xong: [...x.xong, t.buoc] }; continue; }
    if (phu.has(t.ma) && !xong.some((m) => phu.has(m))) assert.match(t.lyDo, /ở phần đầu bạn chưa mở/);
    assert.deepEqual(CAY.bai[t.ma].can.filter((c) => kh.tt[c] === 'con' && !phu.has(c)), [], `${t.ma} thiếu bài trước`);
    xong.push(t.ma);
  }
  assert.equal(lapKeHoach(x, CAY, hoiNhanh(co, xong)).con, 0, 'phần đã trả lời đúng bị bỏ quên');
});

test('thẻ chính mời đúng bài Góc học đang mời; tự xếp lại thứ tự thì theo người học; hết phần khoá đang học thì nói rõ', () => {
  /* Đo 23/12/2026 trên người giả lập: lệch 16/20, người đã học 15 bài Python bị mời sang bài đầu của khoá Database. */
  const trong = { career_target: null, areas: [], skill_detail: [], time: null, interest: null, year: null };
  const khoa = (k) => Object.values({ ...CAY.bai, ...CAY.ngoai }).filter((b) => b.khoa === k).sort((a, b) => a.no - b.no).map((b) => b.code);
  const PY = khoa('python_advanced').filter((m) => m.startsWith('PY')), DB = khoa('database');
  let khop = 0;
  for (const dich of [null, 'du-lieu', 'ai', 'database', 'mon-hoc', 'nhieu-mang']) {
    const ks = dich && { ...trong, career_target: dich, areas: dich === 'nhieu-mang' ? ['du-lieu', 'ai'] : [] };
    for (const [ds, cac] of [[PY, [0, 1, 3, 9, 15]], [DB, [1, 4, 9]]]) for (const n of cac) for (const muc of [null, ...MUC]) {
      const hs = { ...hoSo({ xong: ds.slice(0, n) }), khaoSat: ks }, l = muc ? loTrinhMau(muc) : tuKhaoSat(loTrinhMau(), ks).l;
      const kh = lapKeHoach(l, CAY, hs), chung = baiKeChung(hs).bai.ma, g = goiYTiep(l, CAY, hs, kh), cho = `${dich}/${muc ?? 'theo khảo sát'}, xong ${n} bài ${ds[0]}…`;
      dungLuat(l, hs, kh, g, cho);
      if (!kh.nha[chung]) continue;
      khop++;
      assert.equal(g.chinh.ma, chung, `${cho}: lộ trình và Góc học chỉ hai bài khác nhau`);
    }
  }
  assert.ok(khop > 200, `chỉ so được ${khop} lần`);
  for (const dich of ['du-lieu', 'ai', 'mon-hoc']) {
    const ks = { ...trong, career_target: dich }, l = tuKhaoSat(loTrinhMau(), ks).l;
    assert.equal(l.thu.indexOf(goiYTiep(l, CAY, { ...HO_SO_TRONG, khaoSat: ks }).chinh.buoc), 0, 'người mới tinh mà bị đưa thẳng vào giữa lộ trình');
  }
  const nua = hoSo({ xong: PY.slice(0, 9) }), tu = chuyen(loTrinhMau(), 'vitri', 0);
  assert.equal(CAY.bai[goiYTiep(tu, CAY, nua).chinh.ma].khoa, 'database', 'người học đưa bước khác lên đầu mà trang bỏ qua');
  const het = hoSo({ xong: PY }), ke = baiKeChung(het).bai.ma, g = goiYTiep(loTrinhMau(), CAY, het).chinh;
  assert.equal(CAY.bai[g.ma].khoa, 'database');
  assert.ok(g.lyDo.includes('xong phần Python') && g.lyDo.includes((CAY.bai[ke] ?? CAY.ngoai[ke]).ten), g.lyDo);
});

test('lưu và đọc lại trên máy: giữ đủ trường, bỏ dữ liệu lạ, và mỗi tài khoản một ngăn', () => {
  const o = new Map(), kho = { getItem: (k) => o.get(k) ?? null, setItem: (k, v) => void o.set(k, v) };
  const an = { id: 7, that: true }, binh = { id: 9, that: true };
  const l = { ...boBuoc(loTrinhMau('nhantin', 'nhieu'), 'sodo'), bietBai: ['PY16'], daOn: ['bai-hoc:python_advanced/PY04/s2-mcq-1@0'], moiTuan: 5, biet: ['sql'] };
  assert.ok(ghiLoTrinh(l, kho, an));
  assert.deepEqual(docLoTrinh(kho, an), l);
  assert.equal(docLoTrinh(kho, binh), null, 'người khác dùng chung máy đọc được lộ trình');
  assert.equal(docLoTrinh(kho, null), null, 'đăng xuất rồi vẫn thấy lộ trình của tài khoản');
  ghiLoTrinh(loTrinhMau('ai'), kho, null);
  assert.equal(docLoTrinh(kho, binh).muc, 'ai', 'tài khoản mới tạo phải nhận lộ trình lúc còn là khách');
  assert.equal(docLoTrinh(kho, an).muc, 'nhantin');
  o.set('pe-lo-trinh:cua-ban', JSON.stringify({ muc: 'quan', bietBai: ['PY16', '<b>', 3], daOn: ['PY04', '<img>:x@1', 5], moiTuan: 999, thu: 'x' }));
  const s = docLoTrinh(kho, null);
  assert.deepEqual([s.bietBai, s.daOn, s.moiTuan, s.thu], [['PY16'], [], 3, loTrinhMau().thu]);
});
