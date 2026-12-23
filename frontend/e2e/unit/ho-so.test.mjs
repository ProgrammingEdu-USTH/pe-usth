// HỒ SƠ NGƯỜI HỌC: một hồ sơ cho cả web, ghép từ dữ liệu của từng phần.
//
// VÌ SAO CÓ CỔNG NÀY. Lộ trình, Quán Mây, Playground và Đấu trường đều đọc hồ sơ này để gợi ý. Đọc nhầm nháp của tài khoản
// khác, tính một câu sai thành đúng, hay xếp một mục thiếu bài nền lên đầu thì cả bốn phần cùng nói sai với người học.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { docBangChung, maBai } from '../../src/lib/ho-so/bang-chung.ts';
import { dungBanChup, ghiBanChup } from '../../src/lib/ho-so/chup.ts';
import { ghepHoSo, phanMayChu } from '../../src/lib/ho-so/doc.ts';
import { canCuaBai, uocLuongLuat, xepHang } from '../../src/lib/ho-so/goi-y.ts';
import { HO_SO_TRONG, KET_QUA, KHOA_CHUP, khoaBangChung } from '../../src/lib/ho-so/kieu.ts';
import { chuTuToken, docKhaoSat, docKhaoSatLuu, ghiKhaoSat, khoaCua } from '../../src/lib/ho-so/kho.ts';
import { buocTiep } from '../../src/lib/ho-so/buoc-tiep.ts';
import { duongHoc } from '../../src/lib/ho-so/thang.ts';
import { khoaNhap } from '../../src/lib/nhap-bai.ts';
import { laySo } from '../../src/lib/so-nguoi-hoc.ts';

function kho(dau = {}) {
  const m = new Map(Object.entries(dau));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
}
const token = (sub, email) => `x.${Buffer.from(JSON.stringify({ sub, email })).toString('base64url')}.y`;
const nhap = (firstTry, them = {}) => JSON.stringify({ code: '', score: { firstTry }, done: {}, ...them });
const KS = { career_target: 'du-lieu', areas: [], skill_detail: [], time: '2-4h', interest: 'music', year: '1' };
const py = (ma) => ({ khoa: 'python_advanced', ma });

const thuTu = (ma) => { for (let i = 1; ; i++) if (maBai('python_advanced', i) === ma) return i; };

test('số bài đổi ra mã bài đúng thứ tự của giáo trình đang phát hành', () => {
  const doc = (t) => JSON.parse(readFileSync(new URL(`../../src/lib/${t}.json`, import.meta.url), 'utf8'));
  const khoa = { python_advanced: doc('curricula').CURRICULA.python_advanced, ...doc('doc-courses') };
  assert.equal(Object.keys(khoa).length, 4);
  for (const [id, c] of Object.entries(khoa)) {
    const ma = c.modules.flatMap((m) => m.lessons).map((l) => (typeof l === 'string' ? l.split(' · ')[0] : l.code));
    assert.ok(ma.length > 20, id);
    ma.forEach((m, i) => assert.equal(maBai(id, i + 1), m, `${id} bài ${i + 1}`));
  }
  assert.equal(maBai('python_advanced', 999), null);
});

test('khảo sát: mã lạ bị bỏ, không làm hỏng câu trả lời còn lại; không còn gì hợp lệ thì là null', () => {
  assert.deepEqual(docKhaoSat({ ...KS, interest: 'yoga', year: 3, areas: ['ai', 'ai', 'x'], skill_detail: ['numpy', 'bay'] }), {
    ...KS, interest: null, year: null, areas: ['ai'], skill_detail: ['numpy'],
  });
  for (const rac of [null, [], 'x', {}, { skipped: true }, { career_target: 'toString' }, { skill_detail: ['constructor'] }]) assert.equal(docKhaoSat(rac), null);
});

test('"Để sau" khác với chưa hỏi, và mỗi tài khoản thật một ngăn', () => {
  const k = kho();
  const an = chuTuToken(token(7, 'an@x.vn')), binh = chuTuToken(token(8, 'binh@x.vn')), khach = chuTuToken(token(9, 'guest_1@guest.local'));
  assert.deepEqual(docKhaoSatLuu(null, k), { khaoSat: null, daHoi: false, luc: 0, tatGoiY: false, daGui: false, mu: false });
  assert.equal(ghiKhaoSat(null, an, k, 5), true);
  assert.deepEqual(docKhaoSatLuu(an, k), { khaoSat: null, daHoi: true, luc: 5, tatGoiY: false, daGui: false, mu: false });
  ghiKhaoSat(KS, binh, k, 6);
  assert.equal(docKhaoSatLuu(an, k).khaoSat, null);
  assert.equal(docKhaoSatLuu(khach, k).daHoi, false);
  assert.equal(khoaCua(khach), khoaCua(null), 'khách trước và sau khi có phiên khách là cùng một người trên máy');
  assert.equal(chuTuToken('hỏng'), null);
  assert.equal(ghiKhaoSat(KS, null, { setItem() { throw new Error('hết chỗ'); } }), false);
});

test('kết quả lần đầu đọc từ nháp bài, chỉ của người đang dùng máy', () => {
  const k = kho({
    [khoaNhap(7, 'python_advanced', 1)]: nhap({ 's2-mcq-0': true, 's2-mcq-1': true, 's2-mcq-2': false }, { done: { 's4-sandbox': true } }),
    [khoaNhap(7, 'python_advanced', 2)]: nhap({ 's2-mcq-0': false, 's2-mcq-1': false }, { done: { 's2-mcq-1': true, 's4-sandbox': true }, assisted: true }),
    [khoaNhap(8, 'python_advanced', 3)]: nhap({ 's2-mcq-0': true }),
    [khoaNhap(-1, 'database', 19)]: nhap({ 's2-mcq-0': false }, { submitted: true }),
    [khoaNhap(7, 'python_advanced', 4)]: '{hỏng',
    'pe-studio-lesson-v1:7:khoa_la:1': nhap({ a: true }),
  });
  const chu = { id: 7, that: true };
  const bc = docBangChung(chu, k);
  assert.ok(bc.every((b) => KET_QUA.includes(b.ketQua) && b.bai.length === 1));
  assert.deepEqual(bc.filter((b) => b.bai[0].ma === 'PY02').map((b) => b.ketQua), ['chua-duoc', 'sai-lan-dau', 'can-goi-y']);
  assert.equal(new Set(bc.map((b) => b.muc)).size, bc.length, 'mỗi mục một dòng');
  const hs = ghepHoSo({ chu, kho: k, mayChu: null });
  assert.deepEqual(Object.keys(hs.bai).sort(), ['database:S07', 'python_advanced:PY01', 'python_advanced:PY02']);
  assert.equal(hs.bai['python_advanced:PY01'].lanDau, 'dung');
  assert.equal(hs.bai['python_advanced:PY02'].lanDau, 'sai');
  assert.deepEqual(docBangChung(chu, k, [() => { throw new Error('nguồn hỏng'); }, () => [bc[0]]]), [bc[0]]);
});

test('phần ở máy chủ: đúng tài khoản mới dùng, bản khảo sát mới hơn thắng', () => {
  const chu = { id: 7, that: true };
  const mayChu = { chu: 7, xongPython: [1, 2, 999], phanVung: ['py-nen'], khaoSat: { ...KS, interest: 'game' }, daHoi: true, lucKhaoSat: 100 };
  const k = kho();
  const hs = ghepHoSo({ chu, kho: k, mayChu });
  assert.deepEqual([Object.keys(hs.bai).length, hs.phanVung, hs.khaoSat.interest], [2, ['py-nen'], 'game']);
  ghiKhaoSat(KS, chu, k, 200);
  assert.equal(ghepHoSo({ chu, kho: k, mayChu }).khaoSat.interest, 'music');
  ghiKhaoSat(KS, chu, k, 50);
  assert.equal(ghepHoSo({ chu, kho: k, mayChu }).khaoSat.interest, 'game');
  const khac = ghepHoSo({ chu: { id: 8, that: true }, kho: k, mayChu });
  assert.deepEqual(khac, HO_SO_TRONG, 'đổi tài khoản trong cùng tab không được thấy hồ sơ của người trước');
  assert.deepEqual(ghepHoSo({ chu: null, kho: null, mayChu: null }), HO_SO_TRONG);
});

test('gợi ý: thiếu bài nền thì đứng sau và nói thiếu bài nào, hồ sơ trống giữ thứ tự gốc', () => {
  const uv = (id, ma, can = canCuaBai(py(ma))) => ({ loai: 'bai', id, ten: id, can, luyen: [py(ma)] });
  const trong = xepHang(HO_SO_TRONG, [uv('a', 'PD14'), uv('b', 'PY01'), uv('c', 'PY01')]);
  assert.deepEqual(trong.map((g) => g.id), ['b', 'c', 'a']);
  assert.ok(trong[2].thieu.length > 0);
  assert.match(trong[2].lyDo, /^Nên học trước: /);
  assert.equal(trong[0].lyDo, 'Bắt đầu được ngay, không cần học bài nào trước.');
  assert.ok(trong.every((g) => g.nguon === 'luat' && g.diem >= 0 && g.diem <= 1));
});

test('gợi ý: bài từng làm sai lên trước bài đã nắm, và câu lý do nói đúng điều đó', () => {
  const bai = Object.fromEntries(['PY01', 'PY02', 'PY03'].map((m) => [`python_advanced:${m}`, { xong: true, dung: 3, sai: 0, lanDau: 'dung' }]));
  bai['python_advanced:PY02'] = { xong: true, dung: 0, sai: 3, lanDau: 'sai' };
  const hs = { ...HO_SO_TRONG, khaoSat: KS, daHoi: true, bai };
  const g = xepHang(hs, ['PY01', 'PY02', 'PY03'].map((m) => ({ loai: 'on-lai', id: m, ten: m, can: [], luyen: [py(m)] })), { tenBai: (b) => `«${b.ma}»` });
  assert.equal(g[0].id, 'PY02');
  assert.equal(g[0].lyDo, 'Bạn làm sai 3 trong 3 câu của bài «PY02». Mục này cho luyện lại đúng phần đó.');
  assert.equal(xepHang(hs, [{ loai: 'bai', id: 'x', ten: 'x', can: canCuaBai(py('PY03')), luyen: [py('PY03')] }])[0].thieu.length, 0, 'đã học xong thì làm sai cũng không bị khoá');
});

test('gợi ý: tự khai chỉ là lời khai, thua bằng chứng làm sai', () => {
  const khai = { ...HO_SO_TRONG, khaoSat: { ...KS, skill_detail: ['ham-vong-lap'] }, daHoi: true };
  assert.equal(uocLuongLuat(khai).nam(py('PY10')).vi, 'tu-khai');
  const hong = { ...khai, bai: { 'python_advanced:PY10': { xong: false, dung: 0, sai: 2, lanDau: 'sai' } } };
  assert.equal(uocLuongLuat(hong).nam(py('PY10')).vi, 'lam-sai');
  /* Đạt bài kiểm tra cuối phần: thắng mấy câu trắc nghiệm sai, nhưng thua một bài viết mã còn chưa chạy đúng. */
  const vung = { ...hong, phanVung: ['py-nen'] };
  const ma = (muc, ketQua, luc) => ({ nguon: 'dau-truong', muc: `viet/PY10-${muc}`, bai: [py('PY10')], kieu: 'chay-ma', ketQua, luc });
  const nam = (...bangChung) => uocLuongLuat({ ...vung, bangChung }).nam(py('PY10')).vi;
  assert.equal(nam(), 'da-vung');
  assert.equal(nam({ ...ma('a', 'chua-duoc', 1), kieu: 'tra-loi' }), 'da-vung');
  assert.equal(nam(ma('a', 'chua-duoc', 1)), 'lam-sai');
  assert.equal(nam(ma('a', 'chua-duoc', 1), ma('b', 'tu-lam', 2)), 'da-vung', 'viết được một đề khác thì hết vướng');
});

test('lý do nói thật: bỏ đúng lần làm được dẫn ra thì gợi ý hoặc câu lý do đổi, thêm lần làm không liên quan thì không', () => {
  /* 200 người học giả, kết quả đi qua đúng các hàm đọc thật (nháp bài và sổ Đấu trường), chọn ngẫu nhiên có hạt giống. */
  let hat = 20261223;
  const rd = (n) => { hat = (hat * 1103515245 + 12345) % 2147483648; return Math.floor((hat / 2147483648) * n); };
  const chu = { id: 7, that: true };
  let coDan = 0, doi = 0, lan = 0;
  for (let nguoi = 0; nguoi < 200; nguoi++) {
    const ks = { ...KS, career_target: ['du-lieu', 'ai', 'nhieu-mang'][rd(3)] };
    const duong = duongHoc(ks).bai.filter((b) => b.khoa === 'python_advanced').map((b) => b.ma);
    const so = {}, arena = {};
    for (let i = 0, n = 1 + rd(6); i < n; i++) {
      const ma = duong[rd(Math.min(duong.length, 40))];
      if (ma.startsWith('PY') && rd(2)) arena[`viet/${ma}-de-${rd(3)}`] = { k: KET_QUA[rd(4)], luc: 1 + rd(1000) };
      else (so[ma] ??= {})[`s2-mcq-${rd(4)}`] = rd(2) === 1;
    }
    const dung = (bo) => {
      const k = kho({
        ...Object.fromEntries(Object.entries(so).map(([ma, f]) => [khoaNhap(7, 'python_advanced', thuTu(ma)), nhap(Object.fromEntries(Object.entries(f).filter(([man]) => `bai-hoc:python_advanced/${ma}/${man}` !== bo)))])),
        'pe-dau-truong-v1:u7': JSON.stringify({ v: 1, muc: Object.fromEntries(Object.entries(arena).filter(([m]) => `dau-truong:${m}` !== bo)) }),
      });
      ghiKhaoSat(ks, chu, k, 5);
      const hs = ghepHoSo({ chu, kho: k, mayChu: null });
      return { hs, tiep: buocTiep(hs), goiY: xepHang(hs, duong.map((ma) => ({ loai: 'on-lai', id: ma, ten: ma, can: canCuaBai(py(ma)), luyen: [py(ma)] }))) };
    };
    const goc = dung(null);
    const co = new Set(goc.hs.bangChung.map(khoaBangChung));
    assert.equal(co.size, goc.hs.bangChung.length, 'mỗi lần làm một mã riêng');
    const rut = (x) => JSON.stringify([x.id ?? x.bai?.ma, x.lyDo]);
    for (const [g, lay] of [[goc.tiep, (d) => d.tiep], ...goc.goiY.slice(0, 5).map((g, i) => [g, (d) => d.goiY[i]])]) {
      lan++;
      assert.ok(g.vi.every((v) => co.has(v)), 'chỉ dẫn tới lần làm có thật trong hồ sơ');
      if (!g.vi.length) continue;
      coDan++;
      if (rut(lay(dung(g.vi[0]))) !== rut(g)) doi++;
    }
  }
  assert.ok(coDan > 200, `chỉ ${coDan}/${lan} gợi ý có dẫn chứng thì phép thử này không nói lên điều gì`);
  assert.equal(doi, coDan);

  const uv = [{ loai: 'on-lai', id: 'a', ten: 'a', can: [], luyen: [py('PY02')] }];
  const lam = (ma, ketQua, luc) => ({ nguon: 'bai-hoc', muc: `${ma}/${luc}`, bai: [py(ma)], kieu: 'tra-loi', ketQua, luc });
  const voi = (...bc) => ({ ...HO_SO_TRONG, bangChung: bc, bai: Object.fromEntries(['PY02', 'PY09'].map((m) => { const c = bc.filter((b) => b.bai[0].ma === m); const sai = c.filter((b) => b.ketQua !== 'tu-lam').length; return [`python_advanced:${m}`, { xong: false, dung: c.length - sai, sai, lanDau: !c.length ? null : sai * 2 >= c.length ? 'sai' : 'dung' }]; })) });
  const ba = [lam('PY02', 'chua-duoc', 1), lam('PY02', 'can-goi-y', 3), lam('PY02', 'tu-lam', 5)];
  const truoc = xepHang(voi(...ba), uv);
  assert.deepEqual(truoc[0].vi, ['bai-hoc:PY02/3', 'bai-hoc:PY02/1'], 'chỉ những lần sai, lần gần nhất đứng đầu');
  assert.deepEqual(xepHang(voi(...ba, lam('PY09', 'chua-duoc', 9)), uv), truoc);
});

test('một bài viết mã chưa chạy đúng là đủ để mục ôn lại và bước tiếp theo đổi, dù trắc nghiệm của bài đó đúng hết; sai một câu trắc nghiệm thì không', () => {
  /* 200 người học giả đi qua hàm đọc thật: học tuần tự, đúng hết, rồi vấp đúng một lần. */
  let hat = 77;
  const rd = (n) => { hat = (hat * 1103515245 + 12345) % 2147483648; return Math.floor((hat / 2147483648) * n); };
  const chu = { id: 7, that: true };
  const duong = duongHoc(KS).bai.map((b) => b.ma);
  const gan = (ma) => { const m = canCuaBai(py(ma)).map((b) => b.ma); return new Set([...m, ...m.flatMap((x) => canCuaBai(py(x)).map((b) => b.ma))]); };
  let can = 0, khongCan = 0, dangHoc = 0;
  for (let i = 0; i < 200; i++) {
    const n = 5 + rd(14), x = 1 + rd(n), kieu = ['arena', 'dang-hoc', 'trac-nghiem'][i % 3], cuoi = kieu === 'dang-hoc' ? n : x;
    const dung = (vap, qua = false) => {
      const o = {};
      for (let b = 1; b <= n; b++) {
        const hong = vap && kieu === 'dang-hoc' && b === n;
        o[khoaNhap(7, 'python_advanced', b)] = JSON.stringify({ code: '', done: { 's4-sandbox': !(kieu === 'dang-hoc' && b === n) }, submitted: hong, score: { firstTry: { 's2-mcq-0': true, 's2-mcq-1': true, 's3-mcq-0': !(vap && kieu === 'trac-nghiem' && b === x) } } });
      }
      if (vap && kieu === 'arena') o['pe-dau-truong-v1:u7'] = JSON.stringify({ v: 1, muc: { [`viet/${maBai('python_advanced', x)}-a`]: { k: 'chua-duoc', luc: 100 }, ...(qua ? { [`viet/${maBai('python_advanced', x)}-b`]: { k: 'tu-lam', luc: 200 } } : {}) } });
      const k = kho(o);
      ghiKhaoSat(KS, chu, k, 5);
      const hs = ghepHoSo({ chu, kho: k, mayChu: { chu: 7, xongPython: Array.from({ length: kieu === 'dang-hoc' ? n - 1 : n }, (_, j) => j + 1), phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0 } });
      const on = xepHang(hs, Array.from({ length: n }, (_, j) => maBai('python_advanced', j + 1)).map((ma) => ({ loai: 'on-lai', id: ma, ten: ma, can: canCuaBai(py(ma)), luyen: [py(ma)] })))[0];
      return { on, tiep: buocTiep(hs) };
    };
    const ma = maBai('python_advanced', cuoi), truoc = dung(false), sau = dung(true);
    if (kieu === 'trac-nghiem') {
      assert.deepEqual([sau.tiep, sau.on.id], [truoc.tiep, truoc.on.id], 'bấm nhầm một câu không làm lộ trình nhảy');
      continue;
    }
    const lan = kieu === 'arena' ? `dau-truong:viet/${ma}-a` : `bai-hoc:python_advanced/${ma}/s4-sandbox`;
    assert.deepEqual([sau.on.id, sau.on.vi, sau.on.lyDo], [ma, [lan], `Bạn còn 1 bài viết mã chưa chạy đúng ở bài ${ma}. Mục này cho luyện lại đúng phần đó.`]);
    const ke = truoc.tiep.bai.ma;
    if (kieu === 'dang-hoc' && !duong.includes(ma)) continue;
    if (kieu === 'dang-hoc') {
      dangHoc++;
      assert.deepEqual([sau.tiep.loai, sau.tiep.bai.ma, sau.tiep.vi], ['on-lai', ma, [lan]]);
      assert.ok(sau.tiep.ke && sau.tiep.ke.ma !== ma);
    } else if (gan(ke).has(ma)) {
      can++;
      assert.deepEqual([sau.tiep.loai, sau.tiep.bai.ma, sau.tiep.vi, sau.tiep.ke.ma], ['on-lai', ma, [lan], ke]);
      assert.equal(sau.tiep.lyDo, `Bạn còn 1 bài viết mã chưa chạy đúng ở bài ${ma}. Bài kế tiếp, ${ke}, dùng tới phần này.`);
      assert.deepEqual(dung(true, true).tiep, truoc.tiep, 'viết được một đề khác của bài đó thì hết vướng');
    } else {
      khongCan++;
      assert.deepEqual(sau.tiep, truoc.tiep, 'bài kế không cần tới thì cứ đi tiếp');
    }
  }
  assert.ok(can >= 8 && khongCan >= 15 && dangHoc >= 15, `${can} ${khongCan} ${dangHoc}`);

  /* Học hết phần Python nền, vướng một đề của phần đó: đạt bài kiểm tra trắc nghiệm cuối phần không xoá được mã chưa chạy đúng. */
  const mc = { chu: 7, xongPython: Array.from({ length: 18 }, (_, j) => j + 1), phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0 };
  const loai = (ma, phanVung) => {
    const k = kho({ 'pe-dau-truong-v1:u7': JSON.stringify({ v: 1, muc: { [`viet/${ma}-a`]: { k: 'chua-duoc', luc: 1 } } }) });
    ghiKhaoSat(KS, chu, k, 5);
    return buocTiep(ghepHoSo({ chu, kho: k, mayChu: { ...mc, phanVung } })).loai;
  };
  const nhac = mc.xongPython.map((n) => maBai('python_advanced', n)).filter((ma) => loai(ma, []) === 'on-lai');
  assert.ok(nhac.length > 0);
  assert.deepEqual(nhac.map((ma) => loai(ma, ['py-nen'])), nhac.map(() => 'on-lai'));
  /* Đạt bài kiểm tra mà chưa mở bài nào, rồi viết mã hỏng ở PY15: mời lại đúng PY15, và không nói là họ chưa học nó. */
  const hong = (...ma) => {
    const k = kho({ 'pe-dau-truong-v1:u7': JSON.stringify({ v: 1, muc: Object.fromEntries(ma.map((m) => [`viet/${m}-a`, { k: 'chua-duoc', luc: 1 }])) }) });
    return buocTiep(ghepHoSo({ chu, kho: k, mayChu: { ...mc, xongPython: [], phanVung: ['py-nen'] } }));
  };
  assert.deepEqual([hong('PY15').loai, hong('PY15').bai.ma], ['on-lai', 'PY15']);
  assert.deepEqual([hong('PY14', 'PY15').loai, hong('PY14', 'PY15').bai.ma], ['quay-lai', 'PY14']);
  assert.match(hong('PY14', 'PY15').lyDo, /PY14, bài bạn chưa học xong\.$/);
});

test('bản chụp cho trang tĩnh mang đúng mã bài và các lần làm chưa đúng; tắt gợi ý thì không mang gì ngoài bài đã xong', () => {
  const lam = (ketQua, luc) => ({ nguon: 'dau-truong', muc: `m${luc}`, bai: [], kieu: 'chay-ma', ketQua, luc });
  const hs = { ...HO_SO_TRONG, khaoSat: KS, daHoi: true, bai: { 'database:S07': { xong: true, dung: 0, sai: 1, lanDau: 'sai' } }, bangChung: [lam('chua-duoc', 1), lam('tu-lam', 2), lam('can-goi-y', 3)] };
  const chup = (h) => JSON.parse(JSON.stringify(dungBanChup(h, [], 9)));
  const xong = [{ khoa: 'database', ma: 'S07' }];
  assert.deepEqual(chup(hs), { v: 1, luc: 9, khaoSat: KS, daHoi: true, xong, sai: xong, phanVung: [], lanSai: [lam('can-goi-y', 3), lam('chua-duoc', 1)], goiY: [] });
  assert.deepEqual(chup({ ...hs, tatGoiY: true }), { v: 1, luc: 9, khaoSat: null, daHoi: true, xong, sai: [], phanVung: [], lanSai: [], goiY: [] });
  assert.equal(chup({ ...hs, bangChung: Array.from({ length: 90 }, (_, i) => lam('chua-duoc', i)) }).lanSai.length, 40);
});

test('chụp từ máy: không gọi mạng, giữ bài đã xong khi trang chưa đọc máy chủ, dùng lại số Góc học vừa đọc, không ghi gì cho người ghé xem', async () => {
  const cu = [globalThis.localStorage, globalThis.document, globalThis.fetch, globalThis.window];
  try {
    const k = kho();
    let goi = 0;
    globalThis.localStorage = k;
    globalThis.document = { cookie: '' };
    globalThis.window = { localStorage: k };
    globalThis.fetch = async () => (goi++, new Response(JSON.stringify({ ok: true, enrolled: [{ id: 'python_advanced', completedLessonNumbers: [1, 2, 3] }], mastered_units: { python_advanced: ['py-nen'] } })));
    const doc = () => JSON.parse(k.getItem(KHOA_CHUP) ?? 'null');
    ghiBanChup([], k, 1);
    assert.equal(doc(), null, 'người chỉ ghé xem thì máy không có thêm khoá nào');

    k.setItem('pe_access', token(7, 'an@x.vn'));
    k.setItem(khoaNhap(7, 'python_advanced', 4), nhap({ 's2-mcq-0': false }));
    k.setItem(KHOA_CHUP, JSON.stringify({ v: 1, xong: [py('PY01')], phanVung: ['py-nen'] }));
    ghiBanChup([], k, 2);
    assert.deepEqual([doc().xong, doc().phanVung, doc().sai, doc().lanSai.map((b) => b.muc)], [[py('PY01')], ['py-nen'], [py('PY04')], ['python_advanced/PY04/s2-mcq-0']]);
    assert.equal(goi, 0);

    await laySo('python_advanced', 179);
    assert.equal(goi, 1);
    assert.equal(phanMayChu().chu, 7);
    ghiBanChup([], k, 3);
    assert.deepEqual([doc().xong, goi], [['PY01', 'PY02', 'PY03'].map(py), 1], 'dùng lại số Góc học vừa đọc, không gọi thêm lượt nào');

    k.setItem('pe_access', token(8, 'binh@x.vn'));
    k.removeItem(KHOA_CHUP); // như api.ts làm khi đổi phiên
    ghiBanChup([], k, 4);
    assert.equal(doc(), null, 'người vừa đăng nhập không thấy bài của người trước');
  } finally {
    [globalThis.localStorage, globalThis.document, globalThis.fetch, globalThis.window] = cu;
  }
});
