// CHỖ BẮT ĐẦU VÀ BƯỚC TIẾP THEO: vài câu trả lời đặt lá cờ "bắt đầu", rồi kết quả làm bài thật dời nó.
//
// VÌ SAO CÓ CỔNG NÀY. Đây là chỗ hệ thống nói với một người mới "bạn học bài này trước". Hỏi sai mảng, tin một lời khai đã bị
// chính câu trả lời bác bỏ, hay lặng lẽ bỏ bài khỏi lộ trình thì người học không có cách nào biết là web sai.
import assert from 'node:assert/strict';
import test from 'node:test';

import { docBangChung } from '../../src/lib/ho-so/bang-chung.ts';
import { baiKeChung, buocTiep } from '../../src/lib/ho-so/buoc-tiep.ts';
import { baiKeCua } from '../../src/lib/ho-so/bai-ke.ts';
import { baiTuanNay, veDuong } from '../../src/lib/ho-so/duong-hoc.ts';
import { thongTinBai } from '../../src/lib/ho-so/ten-bai.ts';
import { ghepHoSo } from '../../src/lib/ho-so/doc.ts';
import { docHoiNhanh, ghiHoiNhanh, tuHoiNhanh, xoaHoiNhanh } from '../../src/lib/ho-so/hoi-nhanh.ts';
import { datTatGoiY, docKhaoSatLuu, ghiKhaoSat, xoaKhaoSat } from '../../src/lib/ho-so/kho.ts';
import { HO_SO_TRONG, NAM_HOC, SO_THICH, THOI_GIAN } from '../../src/lib/ho-so/kieu.ts';
import { baiConKhai, baiDaChoThay, baiRef, canTrucTiep, cauKe, duongHoc, MOC_THEO_MA, THANG, trangThaiMoc } from '../../src/lib/ho-so/thang.ts';
import { BAI_MOC, bao, MUC_TIEU } from '../../src/lib/lo-trinh/ghep.ts';

function kho(dau = {}) {
  const m = new Map(Object.entries(dau));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}
const KS = { career_target: 'du-lieu', areas: [], skill_detail: [], time: '2-4h', interest: 'music', year: '1' };
const tl = (ma, dung) => ({ id: `${ma}-x`, ma, dung, luc: 1 });
const maDuong = (ks) => duongHoc(ks).bai.map((b) => b.ma);
const bangChung = (tra) => { const k = kho(); ghiHoiNhanh({ tra, luot: 0, tuDau: false }, null, k); return tuHoiNhanh(null, k); };
const hoSo = (ks, tra = [], them = {}) => ({ ...HO_SO_TRONG, khaoSat: ks, daHoi: true, bangChung: bangChung(tra), ...them });
const xong = (...ma) => Object.fromEntries(ma.map((m) => { const r = baiRef(m); return [`${r.khoa}:${m}`, { xong: true, dung: 0, sai: 0, lanDau: null }]; }));
/** Trả lời hết loạt câu theo một người học giả: `biet` là tập mốc người đó làm đúng. */
function hoiHet({ khai, ks = { ...KS, skill_detail: khai }, biet, hoiTiep = false }) {
  const tra = [];
  for (let i = 0; i < 60; i++) {
    const c = cauKe({ khai, duong: maDuong(ks), tra, hoiTiep });
    if (!c) return tra;
    tra.push({ ...tl(c.moc.ma, biet.includes(c.moc.ma)), id: `${c.moc.ma}-${c.lan}` });
  }
  assert.fail('hỏi mãi không dừng');
}

test('thang trỏ vào bài có thật, leo dần lên, và mốc của lời khai nằm trong phạm vi lời khai đó', () => {
  for (const t of THANG) {
    t.moc.forEach((m, i) => {
      if (i) assert.ok(!bao([t.moc[i - 1].ma]).has(m.ma), `${m.ma} dễ hơn mốc trước nó`);
      assert.equal(MOC_THEO_MA[m.ma].thang.id, t.id);
    });
    if (t.khai) assert.ok(bao([BAI_MOC[t.khai]]).has(t.toi), `${t.id}: hỏi quá thứ người học đã khai`);
    /* Khoá Machine Learning chỉ khai bài học trước trong chính nó, nên đồ thị không có cạnh nào từ học máy về NumPy. */
    const nen = THANG.find((x) => x.id === t.sau);
    if (nen && t.id !== 'hoc-may') assert.ok(t.moc.some((m) => nen.moc.some((n) => bao([m.ma]).has(n.ma))), `${t.id} không dựa vào ${t.sau}`);
  }
});

test('không khai gì thì không hỏi gì; khai pandas thì hỏi Python trước, vấp Python thì thôi', () => {
  assert.deepEqual(hoiHet({ khai: [], biet: [] }), []);
  assert.deepEqual(hoiHet({ khai: ['pandas'], biet: ['PY06', 'PY12', 'PY16', 'PD08', 'PD14'] }).map((t) => t.ma), ['PY06', 'PY12', 'PY16', 'PD08', 'PD14']);
  assert.deepEqual(hoiHet({ khai: ['pandas', 'numpy'], biet: ['PY06'] }).map((t) => t.ma), ['PY06', 'PY12', 'PY12']);
  /* Mảng nằm ngoài con đường đã chọn thì không hỏi: học Database không cần thi pandas. */
  assert.deepEqual(hoiHet({ khai: ['pandas', 'sql-group-by'], ks: { ...KS, career_target: 'database' }, biet: ['S06'] }).map((t) => t.ma), ['S06', 'S07', 'S07']);
});

test('nhiều nhất chừng này câu một lượt, ở mọi mục tiêu và mọi cách khai; hỏi tiếp cũng dừng', () => {
  const viec = Object.keys(BAI_MOC);
  let nhieuNhat = 0;
  for (const mt of MUC_TIEU) for (let bit = 0; bit < 16; bit++) {
    const khai = viec.filter((_, i) => bit & (1 << i));
    const ks = { ...KS, career_target: mt, skill_detail: khai };
    const moiMoc = Object.keys(MOC_THEO_MA);
    nhieuNhat = Math.max(nhieuNhat, hoiHet({ khai, ks, biet: moiMoc }).length, hoiHet({ khai, ks, biet: [] }).length);
    assert.ok(hoiHet({ khai, ks, biet: moiMoc, hoiTiep: true }).length <= moiMoc.length);
  }
  assert.ok(nhieuNhat <= 10, `${nhieuNhat} câu`);
});

test('mọi tổ hợp trả lời khảo sát đều có bước tiếp theo, và lời khai không tự bỏ bài nào', () => {
  const viec = Object.keys(BAI_MOC);
  let dem = 0;
  const xet = (ks) => {
    dem++;
    const b = buocTiep(hoSo(ks));
    const duong = maDuong(ks);
    assert.deepEqual([b.loai, b.bai.ma, b.truocDo, b.vi], ['tiep', duong[0], 0, []], JSON.stringify(ks));
    assert.ok(b.lyDo.endsWith('.') && new Set(duong).size === duong.length);
  };
  for (const career_target of MUC_TIEU) for (let bit = 0; bit < 16; bit++) {
    const skill_detail = viec.filter((_, i) => bit & (1 << i));
    for (const time of Object.keys(THOI_GIAN)) for (const interest of SO_THICH) for (const year of NAM_HOC) xet({ career_target, areas: [], skill_detail, time, interest, year });
  }
  assert.equal(dem, 5120);
  for (const areas of [['ai'], ['database'], ['du-lieu', 'ai'], ['ai', 'database', 'du-lieu']]) for (const time of [null, 'duoi-2h']) xet({ ...KS, career_target: 'nhieu-mang', areas, time });
  xet({ career_target: null, areas: [], skill_detail: [], time: null, interest: null, year: null });
});

test('mỗi mốc được thử lại đúng một lần; "Mình chưa học phần này" thì không hỏi lại', () => {
  assert.equal(trangThaiMoc('PY06', [tl('PY06', false)]), 'cho-cau-hai');
  assert.equal(trangThaiMoc('PY06', [tl('PY06', false), tl('PY06', true)]), 'dung-lan-hai');
  assert.equal(trangThaiMoc('PY06', [tl('PY06', false), tl('PY06', false)]), 'vap');
  assert.equal(trangThaiMoc('PY06', [tl('PY06', null)]), 'vap');
  const duong = maDuong(KS);
  assert.equal(cauKe({ khai: ['ham-vong-lap'], duong, tra: [tl('PY06', false)] }).lan, 1);
  assert.equal(cauKe({ khai: ['ham-vong-lap'], duong, tra: [tl('PY06', null)] }), null);
  assert.deepEqual(bangChung([tl('PY06', false), tl('PY06', true), tl('PY12', null)]).map((b) => [b.muc, b.ketQua]), [['PY06', 'sai-lan-dau'], ['PY12', 'chua-duoc']]);
});

test('khai mà chưa trả lời thì lá cờ vẫn ở bài 1; trả lời đúng tới đâu cờ dời tới đó, không bài nào biến mất', () => {
  const khai = { ...KS, skill_detail: ['ham-vong-lap', 'pandas'] };
  assert.equal(buocTiep(hoSo(khai)).bai.ma, 'PY01', 'lời khai không được tự bỏ bài: thử nghiệm giả lập cho thấy cách đó bỏ nhầm 10 tới 14 bài');
  const h = hoSo(khai, [tl('PY06', true), tl('PY12', true), tl('PY16', false), tl('PY16', false)]);
  const b = buocTiep(h, (r) => r.ma);
  assert.equal(b.loai, 'tiep');
  assert.ok(!bao(['PY12']).has(b.bai.ma) && maDuong(khai).indexOf(b.bai.ma) === b.truocDo);
  assert.equal(b.lyDo, 'Bạn trả lời đúng phần chuỗi và ký tự, danh sách và từ điển. Đây là bài đầu tiên bạn chưa cho thấy là đã biết.');
  assert.deepEqual(b.vi, ['hoi-nhanh:PY06', 'hoi-nhanh:PY12']);
  assert.equal(baiDaChoThay(h).size, b.truocDo);
  assert.equal(maDuong(h.khaoSat).length, 96, 'trả lời đúng không làm bài nào rời lộ trình');
  assert.equal(buocTiep({ ...h, tuDau: true }).bai.ma, 'PY01', 'người học chọn học từ bài 1 thì nghe theo họ');
});

test('câu trả lời sai bác bỏ lời khai của mảng đó và mọi mảng dựa vào nó', () => {
  const khai = { ...KS, skill_detail: ['ham-vong-lap', 'pandas', 'sql-group-by'] };
  assert.ok(baiConKhai(hoSo(khai)).has('PD14'));
  const sau = baiConKhai(hoSo(khai, [tl('PY06', true), tl('PY12', false), tl('PY12', false)]));
  assert.ok(!sau.has('PD14') && !sau.has('PY12') && sau.has('S07'), 'SQL không dựa vào Python nên lời khai SQL còn nguyên');
  assert.ok(sau.has('PY06'), 'phần đã trả lời đúng thì không mất theo');
});

test('làm bài thật mà vấp thì quay về đúng bài nền còn thiếu, và nói ra số câu sai', () => {
  const vap = (ma, sai, dung) => [...Array(sai + dung)].map((_, i) => ({ nguon: 'bai-hoc', muc: `${ma}/${i}`, bai: [baiRef(ma)], kieu: 'tra-loi', ketQua: i < sai ? 'chua-duoc' : 'tu-lam', luc: 0 }));
  const khai = { ...KS, skill_detail: ['ham-vong-lap'] };
  const dung = [tl('PY06', true), tl('PY12', true), tl('PY16', true)];
  const h = hoSo(khai, dung);
  const nhay = buocTiep(h).bai.ma;
  assert.equal(nhay, 'NP01');
  const sauVap = { ...h, bangChung: [...h.bangChung, ...vap('NP03', 3, 1)], bai: { 'python_advanced:NP03': { xong: true, dung: 1, sai: 3, lanDau: 'sai' } } };
  const b = buocTiep(sauVap, (r) => r.ma);
  assert.equal(b.loai, 'quay-lai');
  assert.ok(bao(['NP03']).has(b.bai.ma) && b.bai.ma !== 'NP03');
  assert.match(b.lyDo, /^Bạn làm sai 3 trong 4 câu của bài NP03\. Bài đó dùng tới \w+, bài bạn chưa học\.$/);
  assert.deepEqual(b.vi, ['bai-hoc:NP03/0', 'bai-hoc:NP03/1', 'bai-hoc:NP03/2'], 'lý do chỉ đúng những câu đã sai');
  /* Học xong bài nền rồi thì đi tiếp, không kẹt lại ở lần vấp cũ. */
  const het = [...bao(['NP03'])];
  assert.equal(buocTiep({ ...sauVap, bai: { ...sauVap.bai, ...xong(...het) } }).loai, 'tiep');
  /* Sai ít hơn một nửa thì không kéo ai lùi lại. */
  assert.equal(buocTiep({ ...h, bangChung: [...h.bangChung, ...vap('NP03', 1, 3)] }).loai, 'tiep');
  /* Vấp ngay ở câu hỏi nhanh không phải là vấp khi học. */
  assert.equal(buocTiep(hoSo(khai, [tl('PY06', false), tl('PY06', false)])).loai, 'tiep');
});

const daHoc = (n) => xong(...[...Array(n)].map((_, i) => `PY${String(i + 1).padStart(2, '0')}`));
const maSai = (ma) => ({ nguon: 'bai-hoc', muc: `python_advanced/${ma}/s4-sandbox`, bai: [baiRef(ma)], kieu: 'chay-ma', ketQua: 'chua-duoc', luc: 0 });

test('quay lại thì mời bài học được ngay: không bài nào còn thiếu bài đứng trước nó, và luôn có lối làm tiếp', () => {
  const b = baiKeChung(hoSo({ ...KS, career_target: null }, [], { bangChung: [maSai('PY03')] }), (r) => r.ma);
  assert.deepEqual([b.loai, b.bai.ma, b.vap.ma, b.ke.ma], ['quay-lai', 'PY01', 'PY03', 'PY03'], 'PY02 cần PY01, mà PY01 chưa học');
  assert.equal(b.lyDo, 'Bạn còn 1 bài viết mã chưa chạy đúng ở bài PY03. Phần nền của bài đó bắt đầu từ PY01, bài bạn chưa học.');
  const lech = [];
  let quayLai = 0;
  const tra = [tl('PY06', true), tl('PY12', true)];
  for (const mt of [null, ...MUC_TIEU]) {
    const ks = { ...KS, career_target: mt };
    const duong = maDuong(ks);
    for (let n = 0; n < duong.length; n += 4) for (const ma of duong.slice(n)) for (const them of [{}, { tra }, { tra, tuDau: true }]) {
      const { tra: dung = [], ...khac } = them;
      const h = hoSo(ks, [], { bai: xong(...duong.slice(0, n)), bangChung: [...bangChung(dung), maSai(ma)], ...khac });
      const { loai, bai, ke } = baiKeChung(h);
      if (loai !== 'quay-lai') continue;
      quayLai++;
      const biet = new Set([...duong.slice(0, n), ...(khac.tuDau ? [] : baiDaChoThay(h)), ...dung.map((t) => t.ma)]);
      const thieu = canTrucTiep(bai.ma).filter((m) => !biet.has(m));
      if (thieu.length || !ke || ke.ma === bai.ma) lech.push([mt, n, ma, bai.ma, thieu, ke?.ma]);
    }
  }
  assert.ok(quayLai > 1000, `chỉ có ${quayLai} lần quay lại`);
  assert.deepEqual(lech.slice(0, 5), []);
});

test('mã chưa chạy đúng ở bài NGOÀI đường tới mục tiêu: vẫn nhắc, có lối đi tiếp, học tiếp một bài là thôi nhắc', () => {
  const sai = maSai('PY17');
  const h = hoSo(KS, [], { bai: daHoc(16), bangChung: [sai] });
  assert.ok(!maDuong(KS).includes('PY17'), 'ca này cần một bài nằm ngoài đường');
  const b = baiKeChung(h, (r) => r.ma);
  assert.deepEqual([b.loai, b.bai.ma, b.ke.ma, b.vi], ['on-lai', 'PY17', 'NP01', ['bai-hoc:python_advanced/PY17/s4-sandbox']]);
  assert.equal(b.lyDo, 'Bạn còn 1 bài viết mã chưa chạy đúng ở bài PY17. Bài này ngoài mục tiêu của bạn, bỏ qua cũng được.');
  assert.equal(baiKeChung({ ...h, bangChung: [] }).bai.ma, 'NP01', 'bỏ đúng lần đó thì ô phải đổi');
  assert.equal(baiKeChung({ ...h, bai: { ...h.bai, ...xong('NP01') } }).bai.ma, 'NP02', 'đã học tiếp thì không nhắc mãi');
  assert.equal(baiKeChung({ ...h, bai: {} }).bai.ma, 'PY01', 'thiếu bài nền của nó thì không đem ra mời');
  /* Mục tiêu ở khoá khác: động vào khoá đó rồi thì thôi nhắc bài Python đang dở. */
  const db = { ...h, khaoSat: { ...KS, career_target: 'database' } };
  assert.deepEqual([baiKeChung(db).bai.ma, baiKeChung(db).ke.ma], ['PY17', 'F01']);
  assert.equal(baiKeChung({ ...db, bai: { ...h.bai, ...xong('F01') } }).bai.ma, 'F02');
  /* Bài NẰM TRÊN đường cũng vậy: đạt bài kiểm tra cuối phần thì bài kế nhảy qua cả phần, và bài đang dở không được im đi. */
  for (const ks of [KS, null]) {
    const vung = hoSo(ks, [], { bai: daHoc(5), bangChung: [maSai('PY05')], phanVung: ['py-nen'] });
    const v = baiKeChung(vung, (r) => r.ma);
    assert.deepEqual([v.loai, v.bai.ma, v.ke.ma, v.lyDo], ['on-lai', 'PY05', 'NP01', 'Bạn còn 1 bài viết mã chưa chạy đúng ở bài PY05.']);
    assert.notEqual(baiKeChung({ ...vung, bai: daHoc(6) }).bai.ma, 'PY05', 'đã học tiếp thì thôi nhắc');
  }
  /* Con đường và "tuần này" vẫn vẽ được: cờ đứng ở bài kế trên đường, bài đang dở đứng đầu tuần. */
  assert.deepEqual(veDuong(h).phan.flatMap((p) => p.bai).filter((x) => x.batDau).map((x) => x.ma), ['NP01']);
  assert.deepEqual(baiTuanNay(h).bai.slice(0, 2).map((x) => x.ma), ['PY17', 'NP01']);
  const goc = baiKeCua(h);
  assert.deepEqual([goc.nhan, goc.vi, Boolean(goc.phan)], ['Ôn lại', b.vi, true]);
});

test('mọi màn mời cùng một bài: Góc học, con đường và hàm chung không bao giờ lệch nhau', () => {
  const lech = [];
  for (const mt of [null, ...MUC_TIEU]) for (let n = 0; n <= 18; n++) for (const them of [{}, { tatGoiY: true }, { bangChung: [maSai(`PY${String(Math.max(n, 1)).padStart(2, '0')}`)] }, { bangChung: bangChung([tl('PY06', true), tl('PY12', true)]) }, { phanVung: ['py-nen'] }, { phanVung: ['py-nen'], bangChung: [maSai(`PY${String(Math.max(n, 1)).padStart(2, '0')}`)] }]) {
    const h = hoSo({ ...KS, career_target: mt }, [], { bai: daHoc(n), ...them });
    const chung = baiKeChung(h);
    const goc = baiKeCua(h);
    /* Góc học trả null thì tự mở bài Python chưa xong nhỏ nhất. */
    const href = goc ? goc.href : `/lesson/python_advanced?lesson=${n}`;
    if (thongTinBai(chung.bai).href !== href || veDuong(h).tiep.bai.ma !== chung.bai.ma) lech.push([mt, n, Object.keys(them)[0], chung.bai.ma, href]);
    assert.equal(veDuong(h).phan.flatMap((p) => p.bai).filter((x) => x.batDau).length, 1, 'con đường luôn có đúng một cờ');
  }
  assert.deepEqual(lech, []);
});

test('học hết phần sau thì nhắc phần đầu đã để lại; học hết cả đường thì nói là hết', () => {
  const ks = { ...KS, skill_detail: ['ham-vong-lap'] };
  const dung = [tl('PY06', true), tl('PY12', true), tl('PY16', true)];
  const duong = maDuong(ks);
  const thay = baiDaChoThay(hoSo(ks, dung));
  const b = buocTiep(hoSo(ks, dung, { bai: xong(...duong.filter((m) => !thay.has(m))) }));
  assert.deepEqual([b.loai, b.bai.ma], ['bo-sot', 'PY01']);
  assert.match(b.lyDo, new RegExp(`Còn ${thay.size} bài`));
  assert.deepEqual([buocTiep(hoSo(ks, [], { bai: xong(...duong) })).loai, buocTiep(hoSo(ks, [], { bai: xong(...duong) })).bai], ['xong', null]);
});

test('tắt gợi ý thì mọi thứ quay về mặc định, trừ bài đã học xong', () => {
  const h = hoSo({ ...KS, career_target: 'database' }, [tl('S06', true)], { tatGoiY: true, bai: xong('PY01') });
  assert.equal(buocTiep(h).bai.ma, 'PY02');
  const k = kho();
  ghiKhaoSat(KS, null, k, 5);
  datTatGoiY(true, null, k);
  assert.deepEqual(docKhaoSatLuu(null, k), { khaoSat: KS, daHoi: true, luc: 5, tatGoiY: true, daGui: false, mu: false }, 'tắt gợi ý không xoá câu trả lời');
  assert.equal(ghepHoSo({ chu: null, kho: k, mayChu: null }).tatGoiY, true);
});

test('kết quả Đấu trường vào hồ sơ đúng bài, đúng tài khoản, mục lạ bị bỏ', () => {
  const so = JSON.stringify({ v: 1, luot: 3, muc: { 'viet/PY14-di-tre': { k: 'chua-duoc', luc: 9, lan: 2 }, 'doan/q06-chuoi': { k: 'tu-lam', luc: 8, loi: 'for x in a: print(x)' }, 'bat/PY10-dem': { k: 'chua-duoc', luc: 7, loi: 'lech-mot' }, 'doan/lạ': { k: 'tu-lam' }, 'bat/PY10-x': { k: 'xyz' } } });
  const k = kho({ 'pe-dau-truong-v1:u7': so });
  assert.deepEqual(docBangChung({ id: 7, that: true }, k).map((b) => [b.muc, b.bai[0].ma, b.kieu, b.ketQua, b.loi]), [
    ['viet/PY14-di-tre', 'PY14', 'chay-ma', 'chua-duoc', undefined],
    ['doan/q06-chuoi', 'PY06', 'tra-loi', 'tu-lam', undefined],
    ['bat/PY10-dem', 'PY10', 'chay-ma', 'chua-duoc', 'lech-mot'],
  ], 'tên lỗi chỉ nhận mã ngắn, không nhận mã nguồn');
  assert.deepEqual(docBangChung(null, k), []);
  assert.equal(ghepHoSo({ chu: { id: 7, that: true }, kho: k, mayChu: null }).bai['python_advanced:PY14'].lanDau, 'sai');
});

test('xoá hồ sơ học trên máy là xoá hết: khảo sát và câu trả lời nhanh, đúng ngăn của người đang dùng', () => {
  const k = kho();
  const an = { id: 7, that: true };
  for (const chu of [an, null]) {
    ghiKhaoSat(KS, chu, k, 5);
    ghiHoiNhanh({ tra: [tl('PY06', true), { id: 'x', ma: 'KHONG_CO', dung: true, luc: 1 }], luot: 1, tuDau: true }, chu, k);
  }
  assert.deepEqual(docHoiNhanh(an, k), { tra: [tl('PY06', true)], luot: 1, tuDau: true }, 'mốc đã gỡ khỏi thang thì câu cũ bị bỏ, không ném lỗi');
  xoaKhaoSat(an, k);
  xoaHoiNhanh(an, k);
  assert.deepEqual(ghepHoSo({ chu: an, kho: k, mayChu: null }), HO_SO_TRONG);
  assert.equal(ghepHoSo({ chu: null, kho: k, mayChu: null }).daHoi, true);
});

test('chỗ bắt đầu: câu lý do kể đúng mảng đã dời cờ, bài nhánh không ghim cờ lại, và không bài nào bị giấu', () => {
  const viec = Object.keys(BAI_MOC);
  const theoThang = (den) => THANG.flatMap((t) => t.moc.slice(0, den[t.id] ?? 0).map((m) => tl(m.ma, true)));
  let dem = 0;
  /* Mọi mục tiêu, mọi chỗ dừng trên từng thang: 5 × 5 × 4 × 6 × 3 × 4 × 4. Đổi mục tiêu sau khi trả lời nằm trong đó. */
  const so = (id) => [...Array(THANG.find((t) => t.id === id).moc.length + 1).keys()];
  for (const career_target of MUC_TIEU) {
    const ks = { ...KS, career_target, skill_detail: viec };
    const duong = maDuong(ks);
    for (const python of so('python')) for (const numpy of so('numpy')) for (const pandas of so('pandas')) for (const bieuDo of so('bieu-do')) for (const sql of so('sql')) for (const hm of so('hoc-may')) {
      dem++;
      const h = hoSo(ks, theoThang({ python, numpy, pandas, 'bieu-do': bieuDo, sql, 'hoc-may': hm }));
      const b = buocTiep(h, (r) => r.ma);
      const o = `${career_target} ${[python, numpy, pandas, bieuDo, sql, hm]}: ${b.bai.ma} ${b.lyDo}`;
      if (b.loai === 'tiep') assert.equal(duong.indexOf(b.bai.ma), b.truocDo, o);
      /* Đã để lại bài phía trước thì không được nói đây là bài đầu tiên của đường. */
      assert.equal(/^Bài (đầu tiên|kế tiếp) /.test(b.lyDo), b.truocDo === 0 && b.loai === 'tiep', o);
      /* Mốc nào được kể tên thì mảng của nó phải thật sự phủ bài đứng ngay trước lá cờ. */
      if (/^Bạn trả lời đúng phần/.test(b.lyDo)) {
        const ke = b.vi.map((v) => v.split(':')[1]);
        const truoc = duong[b.truocDo - 1];
        assert.ok(ke.length && ke.every((m) => h.bangChung.some((x) => x.muc === m)), o);
        assert.ok(ke.some((m) => bao([m]).has(truoc) || duong.indexOf(m) > duong.indexOf(truoc)), o);
      }
    }
  }
  assert.equal(dem, 5 * 5 * 4 * 6 * 3 * 4 * 4);
});

test('bài nhánh để lại thì mở ra trước khi có bài cần tới nó, và cờ không lùi khi trả lời đúng thêm', () => {
  const ks = { ...KS, career_target: 'database', skill_detail: ['sql-group-by'] };
  const duong = maDuong(ks);
  const den = (...ma) => buocTiep(hoSo(ks, ma.map((m) => tl(m, true))), (r) => r.ma);
  assert.equal(den('S06').bai.ma, 'S07');
  const b = den('S06', 'S07');
  assert.deepEqual([b.bai.ma, b.lyDo], ['C04', 'Bài sau đó, S08, dùng tới phần này.']);
  assert.ok(bao(['S08']).has('C04') && !bao(['S07']).has('C04') && duong.indexOf('C04') < duong.indexOf('S07'));
  assert.equal(den('S06', 'S07', 'S08').bai.ma, 'S09');
});

test('đi tới cuối đường chỉ nhờ câu trả lời thì không nói là đã học; "AI" không bị viết thường', () => {
  const moi = Object.keys(MOC_THEO_MA).map((m) => tl(m, true));
  const b = buocTiep(hoSo({ ...KS, career_target: 'mon-hoc' }, moi), (r) => r.ma);
  assert.deepEqual([b.loai, b.bai.ma, b.vi.length > 0], ['bo-sot', 'PY01', true]);
  assert.match(b.lyDo, /^Bạn trả lời đúng tới phần cuối của đường này\. /);
  assert.equal(buocTiep(hoSo({ ...KS, career_target: 'ai' })).lyDo, 'Bài đầu tiên trên đường tới mục tiêu bạn chọn: hiểu và xây mô hình AI.');
});
