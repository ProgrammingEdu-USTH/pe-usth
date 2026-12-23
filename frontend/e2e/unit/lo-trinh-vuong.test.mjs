// NHẮC ÔN: thẻ gợi ý kể đúng câu người học từng vướng, và câu đó thật sự là lý do của lời nhắc.
//
// VÌ SAO CÓ CỔNG NÀY. Một câu "vì sao" viết sẵn trông y hệt một câu "vì sao" tính ra từ dữ liệu. Cách phân biệt là bỏ dữ
// kiện đi: 200 người học giả lập đi qua ĐÚNG đường đọc của web (bản nháp bài học → hồ sơ → kế hoạch → gợi ý), rồi xoá từng
// câu sai được kể tên. Lời nhắc không đổi theo tức là nó nói dối.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { baiKeChung } from '../../src/lib/ho-so/buoc-tiep.ts';
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { CHO_CHAY, MUC_TIEU, chuyen, loTrinhMau } from '../../src/lib/lo-trinh/cua-ban.ts';
import { baiNen, goiYTiep, lapKeHoach, moiChung, tuKhaoSat } from '../../src/lib/lo-trinh/ke-hoach.ts';
import { NGUONG_ON, cauVuong, nhacViVuong } from '../../src/lib/lo-trinh/vuong.ts';
import { khoaNhap } from '../../src/lib/nhap-bai.ts';
import { doneKey, lessonBundleUrl } from '../../src/lib/static-courses.ts';
import { buildScreens, buocTheoLink, initialLessonDraft, isGraded } from '../../src/lib/studio-lesson.ts';
import { CAY } from './_cay-bai.mjs';

const CHU = { id: 7, that: true };
/**
 * Hồ sơ đọc từ dữ liệu thật trên máy: `lam` là {mã bài: {khoá màn: đúng ngay lần đầu?}}, `xong` là các bài đã học xong, `ma`
 * là {mã bài: mã nộp trong bài đã đạt chưa}, `de` là {mã đề Đấu trường: [kết quả, thời điểm]}.
 */
function hoSo(lam, xong, { ma: chay = {}, de = {} } = {}) {
  const o = new Map(), tinh = {}, xongPython = [];
  for (const ma of xong) {
    const { khoa, no } = CAY.bai[ma];
    if (khoa === 'python_advanced') xongPython.push(no);
    else (tinh[khoa] ??= []).push(no);
  }
  for (const [khoa, so] of Object.entries(tinh)) o.set(doneKey(khoa), JSON.stringify(so));
  for (const ma of new Set([...Object.keys(lam), ...Object.keys(chay)])) {
    const { khoa, no } = CAY.bai[ma] ?? CAY.ngoai[ma], firstTry = lam[ma] ?? {}, done = Object.fromEntries(Object.keys(firstTry).map((k) => [k, true]));
    if (chay[ma]) done['s4-sandbox'] = true;
    o.set(khoaNhap(khoa === 'python_advanced' ? CHU.id : -1, khoa, no), JSON.stringify({ score: { firstTry }, done, submitted: ma in chay }));
  }
  o.set(`pe-dau-truong-v1:u${CHU.id}`, JSON.stringify({ v: 1, muc: Object.fromEntries(Object.entries(de).map(([m, [k, luc]]) => [m, { k, luc }])), luot: {} }));
  const kho = { get length() { return o.size; }, key: (i) => [...o.keys()][i] ?? null, getItem: (k) => o.get(k) ?? null, setItem() {}, removeItem() {} };
  return ghepHoSo({ chu: CHU, kho, mayChu: { chu: CHU.id, xongPython, phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0 } });
}
const boCau = (lam, id) => {
  const [, ma, man] = id.split('/'), con = { ...lam[ma] };
  delete con[man];
  return { ...lam, [ma]: con };
};
/** Đúng những gì thẻ gợi ý hiện ra. */
function the(l, lam, xong, them) {
  const hs = hoSo(lam, xong, them), kh = lapKeHoach(l, CAY, hs), g = goiYTiep(l, CAY, hs, kh);
  return { ma: g.chinh?.ma ?? null, buoc: g.chinh?.buoc, lyDo: g.chinh?.lyDo, khac: g.khac.map((x) => x.ma), ...nhacViVuong(g.chinh?.ma, CAY, hs, kh, l.daOn, moiChung(l, hs)) };
}
const ngauNhien = (hat) => () => ((hat = (hat * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

/** Người học đi theo gợi ý một đoạn, mỗi bài trả lời ba câu, đúng sai theo sức của từng người. */
function nguoiHoc(r) {
  const chon = (ds) => ds[Math.floor(r() * ds.length)];
  let l = loTrinhMau(chon(Object.keys(MUC_TIEU)), chon(Object.keys(CHO_CHAY)));
  const suc = 0.45 + r() * 0.5, lam = {}, xong = [];
  for (let k = 1 + Math.floor(r() * 25); k > 0; k--) {
    const { ma, buoc } = the(l, lam, xong);
    if (!buoc) break;
    if (!ma) {
      l = { ...l, xong: [...l.xong, buoc] };
      continue;
    }
    lam[ma] = Object.fromEntries([0, 1, 2].map((i) => [`s2-mcq-${i}`, r() < suc]));
    xong.push(ma);
  }
  if (r() < 0.3) xong.pop();
  return { l, lam, xong };
}

const gop = ({ chinh, phu }) => chinh ?? phu;
const chonDe = (ds, i) => ds[i % ds.length];

test('200 người học giả lập: bỏ một câu sai được kể tên thì thẻ đổi theo; đổi một câu không liên quan thì thẻ đứng yên', (t) => {
  const r = ngauNhien(20261223), dem = { 'on-truoc': 0, 'dang-lam': 0, 'luu-y': 0, khong: 0 };
  let cau = 0, doi = 0, xa = 0, ma = 0;
  for (let i = 0; i < 200; i++) {
    const { l, lam, xong } = nguoiHoc(r), dau = the(l, lam, xong);
    const ke = [dau.chinh, dau.phu].filter(Boolean);
    for (const { kieu } of ke) dem[kieu] += 1;
    if (!ke.length) dem.khong += 1;
    for (const c of ke.flatMap((n) => n.cau)) {
      cau += 1;
      const [, ma, man] = c.id.split('/');
      assert.equal(lam[ma][man], false, `người ${i}: kể tên ${c.id} trong khi họ làm đúng`);
      const sau = the(l, boCau(lam, c.id), xong);
      if (JSON.stringify(sau) !== JSON.stringify(dau)) doi += 1;
    }
    /* Một đề viết mã chưa đạt ở Đấu trường, thuộc một bài Python đã học: thẻ phải kể đúng lần đó. */
    const py = xong.filter((m) => /^PY\d/.test(m));
    if (py.length) {
      ma += 1;
      const de = `viet/${chonDe(py, i)}-thu`, sau = the(l, lam, xong, { de: { [de]: ['chua-duoc', 1] } });
      assert.ok([sau.chinh, sau.phu].some((n) => n?.cau.some((c) => c.id === `dau-truong:${de}`)), `người ${i}: ${de} chưa đạt mà lộ trình không nói`);
    }
    /* Câu không liên quan: thuộc bài mà không bài nào trên thẻ cần tới. */
    const can = baiNen([dau.ma, ...dau.khac].filter(Boolean), CAY);
    for (const ma of Object.keys(lam).filter((m) => !can.has(m))) {
      xa += 1;
      assert.deepEqual(the(l, { ...lam, [ma]: { 's2-mcq-0': false, 's2-mcq-1': false } }, xong), dau, `người ${i}: câu sai ở ${ma} không liên quan mà thẻ vẫn đổi`);
    }
  }
  t.diagnostic(`${JSON.stringify(dem)}; ${doi}/${cau} câu được kể tên làm thẻ đổi khi bỏ đi; ${xa} lần thử câu không liên quan; ${ma} lần mã chưa đạt đều được kể`);
  assert.ok(cau >= 100 && xa >= 100 && ma >= 50, `phép thử gần như rỗng: ${cau} câu, ${xa} lần, ${ma} đề`);
  assert.equal(doi, cau);
});

test('nặng thì mời ôn cả bài, nhẹ thì chỉ mời xem lại câu, và chỉ câu ở bài đứng ngay trước', () => {
  const ma = 'PY16', nen = [...baiNen(CAY.bai[ma].can, CAY)], truoc = CAY.bai[ma].can.at(-1), xa = nen.find((x) => !CAY.bai[ma].can.includes(x));
  const mot = { 's2-mcq-0': true, 's2-mcq-1': false, 's2-mcq-2': true }, hai = { ...mot, 's2-mcq-2': false };
  const nhac = (lam, daOn, hs = hoSo(lam, nen)) => gop(nhacViVuong(ma, CAY, hs, lapKeHoach(loTrinhMau(), CAY, hs), daOn));
  assert.equal(NGUONG_ON, 2);
  const id = `bai-hoc:python_advanced/${truoc}/s2-mcq-1`;
  assert.deepEqual(nhac({ [truoc]: mot }), { kieu: 'luu-y', ma: truoc, cau: [{ id, dau: `${id}@0`, ten: 'câu trắc nghiệm 2', maHong: false, trongBai: true, href: `${CAY.bai[truoc].href}&man=s2-mcq-1` }] });
  assert.equal(nhac({ [truoc]: hai }).kieu, 'on-truoc');
  assert.equal(nhac({ [xa]: hai }).kieu, 'on-truoc');
  assert.equal(nhac({ [xa]: mot }), null, 'một câu sai ở bài xa mà theo người học mãi');
  assert.equal(nhac({ [truoc]: hai }, nhac({ [truoc]: hai }).cau.map((c) => c.dau)), null, 'bấm “mình ôn rồi” mà vẫn bị nhắc');
  assert.equal(nhac({ [truoc]: { ...hai, 's2-classify': true, 's2-self': true, 's1-predict': true } }).kieu, 'luu-y', 'sai chưa tới nửa số câu mà đã bắt ôn cả bài');
  assert.equal(nhac({ [ma]: mot }).kieu, 'dang-lam');
  assert.equal(nhac({}), null);
  assert.deepEqual(nhacViVuong(null, CAY, hoSo({}, []), lapKeHoach(loTrinhMau(), CAY)), { chinh: null, phu: null });
});

test('mã chạy chưa đạt: nút chính quay lại đúng bài đó, thiếu bài nền thì chỉ nhắc, làm đạt rồi thì hết', () => {
  /* Người học tự xếp bước Database lên đầu, còn tay thì học lẻ khoá Python: bài kế tiếp là Database, không cần gì tới Python. */
  const l = chuyen(loTrinhMau(), 'vitri', 0), het = lapKeHoach(l, CAY).cuaBuoc.ma;
  const lam = {}, xong = het.slice(0, 5), loi = xong[4], sach = the(l, lam, xong);
  assert.equal(CAY.bai[sach.ma].khoa, 'database');
  assert.deepEqual([sach.chinh, sach.phu], [null, null]);
  const trongBai = the(l, lam, xong.slice(0, 4), { ma: { [loi]: false } }).chinh;
  assert.deepEqual([trongBai.kieu, trongBai.ma, trongBai.cau.map((c) => c.ten)], ['quay-lai', loi, ['bài tự viết mã']], 'đang kẹt ở một bài Python mà nút chính vẫn đưa sang Database');
  assert.match(trongBai.cau[0].href, /&man=s4-sandbox$/);
  const boNen = CAY.bai[loi].can.at(-1), thieu = the(l, lam, xong.filter((m) => m !== boNen && m !== loi), { ma: { [loi]: false } }).phu;
  assert.deepEqual([thieu.kieu, thieu.nen], ['con-no', boNen], 'bài nền chưa học mà không chỉ ra');
  const de = { [`viet/${loi}-thu`]: ['chua-duoc', 1000] }, dau = the(l, lam, xong, { de }).chinh;
  assert.deepEqual([dau.kieu, dau.ma, dau.cau[0].ten, dau.cau[0].href], ['quay-lai', loi, 'một đề viết mã ở Đấu trường', `/goc-hoc/may-tinh/arena.html#muc=viet/${loi}-thu`]);
  assert.equal(the(l, lam, xong, { de: { [`viet/${loi}-thu`]: ['sai-lan-dau', 2000] } }).chinh, null, 'làm lại đã đạt mà vẫn nhắc');
  assert.equal(the(l, lam, xong, { de: { ...de, [`bat/${loi}-khac`]: ['tu-lam', 2000] } }).chinh, null, 'viết được bài mã khác của cùng bài học mà vẫn nhắc, trái với mục ôn lại');
  assert.equal(the(l, lam, xong, { de: { ...de, [`bat/${loi}-khac`]: ['tu-lam', 500] } }).chinh?.ma, loi, 'lần đúng đứng trước lần hỏng thì chưa phải là đã làm được');
  assert.deepEqual(cauVuong(loi, CAY, hoSo(lam, xong, { de: { ...de, [`bat/${loi}-khac`]: ['tu-lam', 2000] } })), [], 'hết vướng rồi mà lần hỏng cũ vẫn bị đếm như một câu sai');
  const hoDe = hoSo(lam, xong, { de });
  /* Luật của gợi ý chung từ PR 183: bài kiểm tra cuối phần là trắc nghiệm nên xoá được câu trắc nghiệm sai, không xoá được mã chưa chạy đúng. */
  const daVung = { phanVung: [CAY.bai[loi].nut] }, hoCau = hoSo({ [loi]: { 's2-mcq-0': false, 's2-mcq-1': false } }, xong);
  assert.equal(nhacViVuong(sach.ma, CAY, { ...hoDe, ...daVung }, lapKeHoach(l, CAY, hoDe)).chinh?.ma, loi, 'đạt bài trắc nghiệm cuối phần mà mã chưa chạy đúng cũng bị quên theo');
  assert.equal(nhacViVuong(het[5], CAY, hoCau, lapKeHoach(l, CAY, hoCau)).chinh?.ma, loi);
  /* Đạt bài kiểm tra cuối phần khi mới xong năm bài, mã ở bài thứ năm còn hỏng: gợi ý chung (PR 184) mời đúng bài đó, nên thẻ mời nó MỘT lần, không kể lại ở dòng phụ. */
  const nhay = { ...hoSo(lam, xong, { ma: { [loi]: false } }), ...daVung }, thuong = loTrinhMau(), khNhay = lapKeHoach(thuong, CAY, nhay);
  const mot = nhacViVuong(goiYTiep(thuong, CAY, nhay, khNhay).chinh?.ma, CAY, nhay, khNhay, [], moiChung(thuong, nhay));
  assert.equal(baiKeChung(nhay).bai.ma, loi);
  assert.deepEqual([mot.chinh?.ma, mot.phu], [loi, null], 'thẻ chính đã mời bài này mà dòng phụ còn nhắc lại, hoặc thẻ mời bài khác Góc học');
  assert.deepEqual(nhacViVuong(het[5], CAY, { ...hoCau, ...daVung }, lapKeHoach(l, CAY, hoCau)), { chinh: null, phu: null }, 'đã đạt bài kiểm tra cuối phần mà vẫn nhắc câu trắc nghiệm cũ');
  /* "Để sau" trả lại bài kế tiếp, và chỉ tắt đúng lần đó. */
  const daXem = { ...l, daOn: dau.cau.map((c) => c.dau) };
  assert.deepEqual(the(daXem, lam, xong, { de }), sach);
  assert.equal(the(daXem, lam, xong, { de: { [`viet/${loi}-thu`]: ['chua-duoc', 9000] } }).chinh?.kieu, 'quay-lai', 'vướng lại lần nữa mà im');
  /* Bài kế tiếp cần đúng bài đó: mời ôn trước. */
  const nen = CAY.bai[het[6]].can.at(-1), hs = hoSo({}, het.slice(0, 6), { de: { [`viet/${nen}-thu`]: ['chua-duoc', 1] } });
  assert.equal(nhacViVuong(het[6], CAY, hs, lapKeHoach(l, CAY, hs)).chinh.kieu, 'on-truoc');
  /* Kẹt hai chỗ cùng lúc: chỗ mà bài kế tiếp cần tới phải đứng trước chỗ không liên quan. */
  const hai = hoSo({}, [...het.slice(0, 6), sach.ma], { ma: { [nen]: false, [sach.ma]: false } }), haiNhac = nhacViVuong(het[6], CAY, hai, lapKeHoach(l, CAY, hai));
  assert.deepEqual([haiNhac.chinh.kieu, haiNhac.chinh.ma, haiNhac.phu.ma], ['on-truoc', nen, sach.ma]);
  /*
   * Đang kẹt ở bài học dở, và còn thua một đề của bài cũ: bài dở đứng trước, bài cũ xuống dòng phụ. Đấu trường và Playground cũng
   * chỉ vào bài dở; đo 23/12/2026 trên 147 người giả lập kẹt kiểu này, bản trước chỉ sang bài khác ở 54 người.
   */
  const thua = (m) => ({ [`viet/${m}-thu`]: ['chua-duoc', 9000] });
  const xaNhau = the(l, lam, het.slice(0, 6), { ma: { [het[6]]: false }, de: thua(het[0]) });
  assert.deepEqual([xaNhau.chinh.kieu, xaNhau.chinh.ma, xaNhau.phu.kieu, xaNhau.phu.ma], ['quay-lai', het[6], 'con-no', het[0]], 'đề cũ ở Đấu trường kéo người học khỏi bài đang dở');
  const kep = hoSo({}, het.slice(0, 6), { ma: { [het[6]]: false }, de: thua(nen) }), kepNhac = nhacViVuong(het[6], CAY, kep, lapKeHoach(l, CAY, kep));
  assert.deepEqual([kepNhac.chinh.kieu, kepNhac.chinh.ma, kepNhac.phu.ma], ['dang-lam', het[6], nen], 'trái thứ tự của buocTiep: mã hỏng ở bài sắp học đứng trước bài nền');
  const cauNen = hoSo({ [nen]: { 's2-mcq-0': false, 's2-mcq-1': false } }, het.slice(0, 6), { ma: { [het[6]]: false } }), nenNhac = nhacViVuong(het[6], CAY, cauNen, lapKeHoach(l, CAY, cauNen));
  assert.deepEqual([nenNhac.chinh.kieu, nenNhac.phu.kieu, nenNhac.phu.ma], ['dang-lam', 'luu-y', nen], 'bài nền sai nhiều câu mà không còn được nhắc');
  /* Vấp ở câu hỏi nhanh thì chỗ bắt đầu đã lùi về đó rồi, đừng kể như một lỗi. */
  const nhanh = { ...hoSo({}, het.slice(0, 6)), bangChung: [{ nguon: 'hoi-nhanh', muc: nen, bai: [{ khoa: 'python_advanced', ma: nen }], kieu: 'tra-loi', ketQua: 'chua-duoc', luc: 1 }] };
  assert.deepEqual(nhacViVuong(het[6], CAY, nhanh, lapKeHoach(l, CAY, nhanh)), { chinh: null, phu: null });
  /* Bài không bước nào dùng tới: nhắc một dòng, có tên thật, và không kéo người học ra khỏi đường đã chọn. */
  const xaLa = 'PD02';
  assert.ok(CAY.bai.PY17 && CAY.ngoai[xaLa], 'cần thử cả bài cây có biết lẫn bài nằm hẳn ngoài cây');
  for (const m of ['PY17', xaLa]) {
    const la = the(l, lam, xong, { ma: { [m]: false } });
    assert.deepEqual([la.chinh, la.phu.kieu, la.phu.ma, la.ma], [null, 'ngoai', m, sach.ma]);
    assert.equal(la.phu.cau[0].href, `${(CAY.bai[m] ?? CAY.ngoai[m]).href}&man=s4-sandbox`);
  }
  assert.deepEqual([...new Set([...Object.values(CAY.ngoai), ...Object.values(CAY.bai)].map((b) => b.khoa))].filter((k) => k === 'machine_learning'), [], 'vướng ở một khoá không liên quan mà lộ trình cũng nói');
  const caHai = the(l, lam, xong, { ma: { PY17: false, [loi]: false } });
  assert.deepEqual([caHai.chinh.ma, caHai.phu.kieu, caHai.phu.ma], [loi, 'ngoai', 'PY17'], 'bài trong lộ trình phải đứng trước bài ngoài, và bài ngoài vẫn được nhắc');
  /* Bước người học đã bỏ thì im: họ đã nói là không cần. */
  const it = { ...l, thu: ['usecase'], bo: l.thu.filter((x) => x !== 'usecase') };
  assert.deepEqual([the(it, lam, xong, { de }).chinh, the(it, lam, xong, { de }).phu], [null, null], 'nhắc về bài người học đã bỏ khỏi lộ trình');
});

test('mã chưa chạy đúng ở bất cứ bài Python nào: thẻ mời đúng bài Góc học đang mời, không thì nói tên bài đó', () => {
  const PY = Object.values({ ...CAY.bai, ...CAY.ngoai }).filter((b) => b.khoa === 'python_advanced').sort((a, b) => a.no - b.no).map((b) => b.code);
  const r = ngauNhien(7), chon = (ds) => ds[Math.floor(r() * ds.length)], dem = {};
  for (let i = 0; i < 1200; i++) {
    const n = Math.floor(r() * 30), ket = PY[Math.floor(r() * (n + 3))], dich = chon([null, 'du-lieu', 'ai', 'database', 'mon-hoc', 'nhieu-mang']);
    const lo = hoSo({}, [], { ma: { [ket]: false } }), hoc = r() < 0.5 ? 1 : 0.85, daXong = PY.slice(0, n).filter((m) => m !== ket && r() < hoc);
    const khaoSat = dich && { career_target: dich, areas: dich === 'nhieu-mang' ? ['du-lieu'] : [], skill_detail: [], time: null, interest: null, year: null };
    const hs = { ...lo, khaoSat, bai: { ...lo.bai, ...Object.fromEntries(daXong.map((m) => [`python_advanced:${m}`, { xong: true, lanDau: 'dung' }])) } };
    const { l } = tuKhaoSat(loTrinhMau(), khaoSat), kh = lapKeHoach(l, CAY, hs), g = goiYTiep(l, CAY, hs, kh).chinh;
    const nhac = nhacViVuong(g.ma, CAY, hs, kh, [], moiChung(l, hs)), moi = baiKeChung(hs), ma = moi.bai.ma, cho = `${dich}, xong ${n} bài, kẹt ở ${ket}`;
    const ngoai = moi.loai === 'on-lai' && !kh.nha[ma];
    if ((nhac.chinh?.ma ?? g.ma) === ma) { dem[ngoai ? 'on-ngoai' : moi.loai] = (dem[ngoai ? 'on-ngoai' : moi.loai] ?? 0) + 1; continue; }
    /* Khác nhau chỉ được phép khi lộ trình không có bài đó, hoặc bài đó còn thiếu bài nền; và thẻ phải gọi tên bài đang vướng. */
    assert.ok(moi.loai !== 'on-lai' && (!kh.nha[ma] || CAY.bai[ma].can.some((c) => kh.tt[c] === 'con')), `${cho}: Góc học mời ${ma}, lộ trình mời ${nhac.chinh?.ma ?? g.ma}`);
    assert.equal(nhac.phu.ma, ket, cho);
    if (moi.loai === 'quay-lai' && !kh.nha[ma]) { assert.equal(nhac.phu.nen, ma, `${cho}: không nói bài nền còn thiếu`); dem.nen = (dem.nen ?? 0) + 1; }
  }
  for (const k of ['on-lai', 'on-ngoai', 'tiep', 'quay-lai', 'nen']) assert.ok(dem[k] > 5, `chỉ gặp ${dem[k] ?? 0} lần kiểu ${k}`);
  /* Tự xếp lại thứ tự thì bài ngoài lộ trình không được chiếm nút chính. */
  const tu = chuyen(loTrinhMau(), 'vitri', 0), het = PY.slice(0, 16);
  const loi = the(tu, {}, het, { ma: { PY17: false } }), mau = the(loTrinhMau(), {}, het, { ma: { PY17: false } });
  assert.deepEqual([loi.chinh, loi.phu.ma, mau.chinh?.ma], [null, 'PY17', 'PY17']);
  assert.deepEqual(the({ ...loTrinhMau(), daOn: mau.chinh.cau.map((c) => c.dau) }, {}, het, { ma: { PY17: false } }).chinh, null, 'bấm "Để sau" mà vẫn bị giữ lại');
});

test('câu nào chấm được trong giáo trình cũng có tên riêng, và link mở đúng câu đó', () => {
  const doc = (t) => JSON.parse(readFileSync(new URL(t, import.meta.url), 'utf8'));
  const goi = doc('../../../scripts/pe-da/out/lessons.json'), python = Object.fromEntries((goi.lessons ?? goi).map((x) => [x.lesson_code, x.content_json]));
  const tinh = ({ khoa, no }) => doc(`../../public${lessonBundleUrl(khoa, no)}`).contentJson;
  let so = 0;
  for (const [ma, b] of Object.entries(CAY.bai)) {
    const noiDung = b.khoa === 'python_advanced' ? python[ma] : tinh(b);
    const man = buildScreens(noiDung), cham = man.filter((s) => isGraded(s.kind) || s.kind === 'sandbox');
    const cau = cauVuong(ma, CAY, hoSo({ [ma]: Object.fromEntries(cham.map((s) => [s.key, false])) }, []));
    assert.equal(new Set(cau.map((c) => c.ten)).size, cau.length, `${ma}: hai câu cùng tên`);
    for (const c of cau) {
      const key = new URL(c.href, 'https://x.invalid').searchParams.get('man');
      assert.doesNotMatch(c.ten, /một câu trong bài/, `${ma}: ${key} chưa có tên`);
      const nhap = { ...initialLessonDraft(noiDung), step: man.length };
      assert.equal(man[buocTheoLink(man, nhap, key) - 1].key, key);
      so += 1;
    }
  }
  assert.ok(so >= 200, `chỉ thử ${so} câu`);
});

test('link mở câu không phải đường tắt: chưa tới màn đó thì ở nguyên chỗ đang học', () => {
  const man = ['s1-read-0', 's1-read-1', 's2-mcq-0', 's2-mcq-1', 'recap'].map((key) => ({ key, kind: key.includes('mcq') ? 'mcq' : 'read', origin: 1, label: '' }));
  const nhap = (step) => ({ ...initialLessonDraft({}), step });
  assert.equal(buocTheoLink(man, nhap(2), 's2-mcq-1'), 2);
  assert.equal(buocTheoLink(man, nhap(5), 's2-mcq-1'), 4);
  assert.equal(buocTheoLink(man, nhap(5), 'dau'), 1);
  assert.equal(buocTheoLink(man, nhap(5), 'khong-co'), 5);
  assert.equal(buocTheoLink(man, nhap(3), null), 3);
});
