// Phòng luyện của Đấu trường · LUẬT, không cần Python: chọn đề theo bài đã học, sổ kết quả, đồng hồ trận, đường dẫn thách.
//
// VÌ SAO CÓ TỆP NÀY. Lời hứa của phòng luyện là "đề chỉ dùng những gì bạn đã học", và nó hỏng im lặng: đề PY14 rơi vào tay
// người mới học tới PY05 thì trang vẫn chạy, chỉ có người học tưởng mình dốt. Phần chấm bằng Python thật ở arena-grader.test.mjs.
//
// ARENA_DIR (tuỳ chọn) trỏ sang BẢN SAO thư mục arena để ablate mà không sửa mã nguồn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const DIR = resolve(process.env.ARENA_DIR || join(FE, 'public', 'goc-hoc', 'may-tinh', 'arena'));
const nap = (f) => import(pathToFileURL(join(DIR, f)).href);

const kho = new Map();
globalThis.localStorage = { getItem: (k) => kho.get(k) ?? null, setItem: (k, v) => kho.set(k, String(v)), removeItem: (k) => kho.delete(k) };
globalThis.sessionStorage = globalThis.localStorage;

const { BAI, DE, CAU } = await nap('de-theo-bai.js');
const C = await nap('chon-de.js');
const S = await nap('soi.js');
const N = await nap('nhat-ky.js');
const T = await nap('tran.js');
const D = await nap('doi-thu.js');
const H = await nap('thach.js');
const { BANG_LOI, dienLoi } = await nap('cham.js');

/** Người đã học tới bài thứ n (1..16). */
const toiBai = (n) => C.daHoc({ tuChon: BAI[n - 1].ma });
const token = (o) => `h.${Buffer.from(JSON.stringify(o)).toString('base64url')}.s`;

test('mọi mã bài trong kho đề là bài thật của khoá Python, đúng số thứ tự và đúng tên', () => {
  const that = JSON.parse(readFileSync(join(FE, '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8')).lessons;
  for (const b of BAI) {
    const l = that.find((x) => x.lesson_code === b.ma);
    assert.ok(l, `${b.ma} không có trong giáo trình`);
    assert.equal(l.sort_order, b.so, b.ma);
    assert.equal(l.title, `${b.ma} · ${b.ten}`);
  }
  const co = new Set(BAI.map((b) => b.ma));
  const dung = [...DE.flatMap((d) => [d.bai, ...d.can, ...d.loi.map((l) => l.on)]), ...CAU.map((c) => c.bai)];
  assert.deepEqual(dung.filter((m) => !co.has(m)), []);
  assert.ok(DE.length >= 30 && CAU.length >= 40, `${DE.length} đề, ${CAU.length} câu`);
  assert.equal(new Set([...DE, ...CAU].map((x) => x.ma)).size, DE.length + CAU.length, 'mã trùng thì sổ kết quả ghi đè nhau');
});

test('học tới bài nào cũng có đề ở cả ba kiểu trận, và không đề nào đòi bài chưa học', () => {
  for (let n = 1; n <= BAI.length; n++) {
    const h = toiBai(n);
    for (const loai of ['viet', 'bat']) {
      const ds = C.xepDe(loai, h);
      assert.ok(ds.length, `học tới ${BAI[n - 1].ma}, ${loai}: không có đề nào`);
      for (const { de, lyDo } of ds) {
        assert.deepEqual(de.can.filter((b) => !h.ma.has(b)), [], `${de.ma} đưa cho người học tới ${BAI[n - 1].ma}`);
        assert.ok(lyDo.endsWith('.'), `${de.ma}: đề nào cũng phải nói vì sao được chọn`);
        if (loai === 'bat') assert.ok(de.loi[C.chonLoi(de)].code);
      }
    }
    const { cau } = C.chonCau(h);
    assert.equal(new Set(cau.map((c) => c.ma)).size, 5, `học tới ${BAI[n - 1].ma}: ${cau.length} câu`);
    assert.deepEqual(cau.filter((c) => !h.ma.has(c.bai)), []);
  }
});

test('đề ra trước: chưa xong lần trước, rồi bài gần nhất, rồi bài từng sai; đề đã tự làm được đứng cuối', () => {
  const h = toiBai(14), dau = (o) => C.xepDe('viet', { ...h, ...o })[0];
  assert.equal(dau({}).de.bai, 'PY14');
  assert.match(dau({}).lyDo, /bài 14, bài gần nhất/);
  const x = dau({ so: { 'viet/PY09-qua-mon': { k: 'chua-duoc', luc: 1, lan: 1 } } });
  assert.equal(x.de.ma, 'PY09-qua-mon');
  assert.match(x.lyDo, /chưa xong/);
  const xong = Object.fromEntries(DE.filter((d) => d.bai === 'PY14').map((d) => [`viet/${d.ma}`, { k: 'tu-lam', luc: 1, lan: 1 }]));
  const y = dau({ so: xong, sai: new Set(['PY06']) });
  assert.equal(y.de.bai, 'PY06');
  assert.match(y.lyDo, /từng trả lời sai ở bài 6/);
  assert.equal(C.xepDe('viet', { ...h, so: xong }).at(-1).de.bai, 'PY14');
  // Kết quả của kiểu trận này không lẫn sang kiểu khác
  assert.equal(C.xepDe('bat', { ...h, so: xong })[0].de.bai, 'PY14');
  // Bài mới nhất chưa có đề thì không được gọi đề của bài trước là "bài gần nhất"
  const chuaCoDe = BAI.findIndex((b, i) => i && !DE.some((d) => d.bai === b.ma)) + 1;
  assert.ok(chuaCoDe > 1);
  assert.doesNotMatch(C.xepDe('viet', toiBai(chuaCoDe))[0].lyDo, /gần nhất/);
  // Làm hết đề vừa sức thì phải nói ra, không lặng lẽ đưa lại đề cũ
  const het = Object.fromEntries(DE.map((d) => [`viet/${d.ma}`, { k: 'tu-lam', luc: 1, lan: 1, xong: 1 }]));
  assert.deepEqual([C.xepDe('viet', { ...h, so: xong })[0].xong, C.xepDe('viet', { ...h, so: het })[0].xong], [false, true]);
});

test('mục tiêu trong khảo sát chỉ chọn giữa các đề của cùng một bài: không đưa đề chưa học, không vượt một lần làm sai', () => {
  const chup = (n, mucTieu, areas = [], them = {}) => ({ v: 1, khaoSat: { career_target: mucTieu, areas }, sai: [], lanSai: [],
    xong: BAI.slice(0, n).map((b) => ({ khoa: 'python_advanced', ma: b.ma })), ...them });
  const MANG = [[], ['du-lieu'], ['ai', 'database'], ['database', 'du-lieu', 'ai'], ['la', 'ai']];
  const doi = { 1: 0, 3: 0, 9: 0, 15: 0 };
  for (let n = 1; n <= BAI.length; n++) {
    for (const loai of ['viet', 'bat']) {
      const goc = C.xepDe(loai, C.daHoc({ chup: chup(n, null) }));
      const dau = new Set();
      for (const mt of ['du-lieu', 'ai', 'database', 'mon-hoc', 'nhieu-mang', 'la', undefined]) {
        for (const areas of MANG) {
          const h = C.daHoc({ chup: chup(n, mt, areas) }), ds = C.xepDe(loai, h);
          assert.deepEqual(ds.map((x) => x.de.bai), goc.map((x) => x.de.bai), `${n} bài, ${mt}: mục tiêu đổi thứ tự BÀI`);
          assert.deepEqual(ds.map((x) => x.de.ma).sort(), goc.map((x) => x.de.ma).sort());
          assert.ok(ds.every((x) => x.de.can.every((b) => h.ma.has(b))));
          if (loai === 'viet' && !areas.length) dau.add(ds[0].de.ma);
        }
      }
      if (loai === 'viet' && n in doi) doi[n] = dau.size;
    }
  }
  assert.ok(Object.values(doi).every((x) => x >= 2), `đề đầu tiên theo mục tiêu: ${JSON.stringify(doi)}`);

  const ds = (mt, areas, them) => C.xepDe('viet', C.daHoc({ chup: chup(9, mt, areas, them) }));
  assert.equal(ds('ai')[0].de.ma, 'PY09-qua-mon');
  assert.match(ds('ai')[0].lyDo, /Gần với mục tiêu hiểu và xây mô hình AI của bạn: .+\(bài \d+ khoá .+\)\.$/);
  assert.equal(ds('nhieu-mang', ['database', 'ai'])[0].de.ma, 'PY09-tu-lanh', 'mảng bấm trước được ưu tiên');
  assert.ok(!ds('mon-hoc')[0].lyDo.includes('mục tiêu'));
  const vuong = ds('database', [], { lanSai: [{ kieu: 'chay-ma', nguon: 'bai-hoc', muc: 'm', ketQua: 'chua-duoc', luc: 0, bai: [{ khoa: 'python_advanced', ma: 'PY06' }] }] });
  assert.equal(vuong[0].de.bai, 'PY06');
  assert.ok(!vuong[0].lyDo.includes('mục tiêu'), 'lý do của lần làm sai không bị chen câu khác');
});

test('đề nói "gặp lại ở bài X" thì bài X nằm trong lộ trình của đúng mục tiêu đó', async () => {
  const { ghepLoTrinh } = await import(pathToFileURL(join(FE, 'src', 'lib', 'lo-trinh', 'ghep.ts')).href);
  let dem = 0;
  for (const mt of ['du-lieu', 'ai', 'database']) {
    const co = new Set(ghepLoTrinh({ mucTieu: mt }).nhom.flatMap((g) => g.bai.map((b) => b.ma)));
    for (const d of DE.filter((x) => x.mucTieu?.[mt])) { dem++; assert.ok(co.has(d.mucTieu[mt][0]), `${d.ma}: ${d.mucTieu[mt][0]} không có trong lộ trình ${mt}`); }
  }
  assert.ok(dem >= 20, `${dem} đề có câu mục tiêu`);
});

test('đấu với người thật: máy chủ nói gì thì màn hình nói đúng thế, máy chủ cũ không gửi thì không đoán', async () => {
  const V = await nap('vua-bai.js');
  const de = { id: 'x', lessons: ['PY16', 'PY09'] }, dai = { id: 'y', lessons: ['PY16', 'PY09', 'PY10', 'PY11'] };
  assert.equal(V.noiSanh(null, [de]), '');
  assert.equal(V.noiSanh([], [{ id: 'x' }]), '', 'máy chủ cũ gửi đề không kèm bài');
  assert.match(V.noiSanh(['PY09'], [de, dai]), /bài 16.*Đoán kết quả/);
  assert.match(V.noiSanh(['PY09', 'PY16'], [de, dai]), /cả hai đã hoàn thành.* 1 trong 2 đề/);
  assert.equal(V.noiDe(de, ['PY16', 'PY09']), 'vừa bài bạn đã học');
  assert.equal(V.noiDe(dai, ['PY16', 'PY09']), 'còn thiếu bài 10, 11');
  assert.equal(V.noiDe(dai, []), 'cần học tới bài 16');
  assert.equal(V.noiDe({ id: 'x' }, []), '');
  assert.equal(V.noiDe(de, null), '');
  assert.equal(V.noiTran(null, true), null);
  assert.deepEqual(V.noiTran({ shared: true, lessons: [], missing: [] }, true), { vua: true, chu: 'Cả hai đã học đủ bài cho đề này.' });
  assert.equal(V.noiTran({ shared: false, missing: ['PY13', 'PY09'] }, false).chu, 'Đề này dùng bài 9, 13 mà bạn chưa hoàn thành.');
  assert.match(V.noiTran({ shared: false, missing: BAI.slice(0, 7).map((b) => b.ma) }, true).chu, /^Hai bạn chưa có đề nào cùng đủ bài\. .*bài 1, 2, 3 và 4 bài nữa/);
  assert.equal(V.noiTran({ shared: false, missing: [] }, false).chu, 'Bạn đã học đủ bài cho đề này, đối thủ thì chưa.');
  assert.equal(V.noiSanhDoan(undefined), '');
  assert.match(V.noiSanhDoan(3), /đủ bài cho 3 câu.*ghi rõ/);
  assert.equal(V.noiTranDoan(null, 5), '');
  assert.match(V.noiTranDoan(0, 5), /^Cả 5 câu/);
  assert.match(V.noiTranDoan(2, 5), /^3 câu .*2 câu cuối/);
  assert.match(V.noiTranDoan(5, 5), /chưa có bài học chung/);
});

test('một bài viết mã chưa chạy đúng là đủ để đề của bài đó đứng đầu, kèm câu nói đúng lần đó; luyện xong thì thôi', () => {
  const bai = (n) => ({ khoa: 'python_advanced', ma: `PY${String(n).padStart(2, '0')}` });
  const lan = (n, o = {}) => ({ nguon: 'bai-hoc', muc: 'x', bai: [bai(n)], kieu: 'chay-ma', ketQua: 'chua-duoc', luc: 0, ...o });
  const chup = (lanSai) => ({ v: 1, xong: Array.from({ length: 14 }, (_, i) => bai(i + 1)), sai: [], lanSai });
  const dau = (lanSai, so = {}, loai = 'viet') => C.xepDe(loai, { ...C.daHoc({ chup: chup(lanSai) }), so })[0];
  assert.equal(dau([]).de.bai, 'PY14');
  for (const loai of ['viet', 'bat']) assert.equal(dau([lan(6)], {}, loai).de.bai, 'PY06', loai);
  assert.equal(dau([lan(6)]).lyDo, 'Bạn chưa làm được bài tập viết mã của bài 6. Đề này luyện lại đúng bài đó.');
  assert.deepEqual([dau([lan(6)]).vi, dau([]).vi, C.chonCau(C.daHoc({ chup: chup([lan(6)]) })).vi], ['bai-hoc:x', '', 'bai-hoc:x']); // mã của đúng lần đó, máy đo T1 đọc
  // Danh sách bài đã xong chưa về tới máy: vừa nộp sai bài 14 thì ra đề bài 14, không phải đề của người mới
  const thieu = { v: 1, xong: [], sai: [], lanSai: [lan(14)] }, dauThieu = (o) => C.xepDe('viet', C.daHoc({ chup: thieu, ...o }))[0].de.bai;
  assert.deepEqual([dauThieu(), dauThieu({ soBai: Array.from({ length: 13 }, (_, i) => i + 1) }), C.coBaiXong(thieu), C.coBaiXong(chup([]))], ['PY14', 'PY14', false, true]);
  assert.match(dau([lan(9, { nguon: 'quan-may', ketQua: 'can-goi-y', luc: 5 })]).lyDo, /^Bạn cần gợi ý khi làm phần viết mã về bài 9 ở Quán Mây\./);
  assert.match(dau([lan(9, { nguon: 'dau-truong', luc: 5 })]).lyDo, /^Bạn chưa làm được một đề của bài 9 ở Đấu trường\./);
  // Bài tập trong bài học còn dở thì đứng trước; còn lại lần gần nhất trước
  assert.equal(dau([lan(6, { nguon: 'quan-may', luc: 9 }), lan(9, { nguon: 'playground', luc: 5 })]).de.bai, 'PY06');
  assert.equal(dau([lan(6, { nguon: 'quan-may', luc: 9 }), lan(9)]).de.bai, 'PY09');
  // Đã tự làm được một đề của bài đó SAU lần sai: sang lần sai kế, hết thì về thứ tự cũ
  const roi = (k, luc) => ({ 'bat/PY06-gach-chan': { k, luc, lan: 1 } }), quan = lan(6, { nguon: 'quan-may', luc: 5 });
  assert.equal(dau([quan], roi('tu-lam', 7)).de.bai, 'PY14');
  assert.equal(dau([quan], roi('tu-lam', 3)).de.bai, 'PY06');
  assert.equal(dau([quan], roi('can-goi-y', 7)).de.bai, 'PY06');
  assert.equal(dau([quan, lan(5, { nguon: 'quan-may', luc: 2 })], roi('tu-lam', 7)).de.bai, 'PY05');
  // Nộp bài tập của bài 15 chưa qua nên bài 15 chưa "xong": vẫn được đưa đề của bài 15
  assert.equal(dau([lan(15)]).de.bai, 'PY15');
  assert.equal(dau([lan(15, { nguon: 'quan-may' })]).de.bai, 'PY14', 'Quán Mây dùng tới bài 15 không có nghĩa là đã học bài 15');
  // Trả lời nhầm một câu, bài không có đề, bài của khoá khác, dữ liệu lạ: thứ tự giữ nguyên
  for (const la of [lan(6, { kieu: 'tra-loi' }), lan(2), lan(6, { bai: [{ khoa: 'database', ma: 'S04' }] }), lan(6, { nguon: 'dau-truong', ketQua: 'sai-lan-dau' }), lan(6, { ketQua: 'x' }), lan(6, { nguon: 'toString' }), lan(6, { bai: null }), null, 3]) assert.equal(dau([la]).de.bai, 'PY14', JSON.stringify(la));
  const { cau, lyDo } = C.chonCau(C.daHoc({ chup: chup([lan(6)]) }));
  assert.ok(cau.some((c) => c.bai === 'PY06') && cau.length === 5);
  assert.match(lyDo, /bài 6\. Trong 5 câu có câu của bài đó/);
});

test('đã học tới đâu: tự chọn > hồ sơ người học > máy chủ > mới bắt đầu; dữ liệu lạ hay hỏng thì bỏ qua', () => {
  const chup = { v: 1, xong: [{ khoa: 'python_advanced', ma: 'PY03' }, { khoa: 'database', ma: 'DB01' }, { khoa: 'python_advanced', ma: 'XX99' }], sai: [{ khoa: 'python_advanced', ma: 'PY03' }] };
  assert.deepEqual([...C.daHoc({ chup, soBai: [9] }).ma].sort(), ['PY01', 'PY03']);
  assert.deepEqual([...C.daHoc({ chup: { ...chup, v: 2 }, soBai: [2, 9, 170] }).ma].sort(), ['PY01', 'PY02', 'PY09']);
  assert.equal(C.daHoc({ tuChon: 'PY05', chup }).ma.size, 5);
  for (const hong of [null, {}, { v: 1 }, { v: 1, xong: 'x' }, { v: 1, xong: [null, 3] }]) {
    const h = C.daHoc({ chup: hong });
    assert.deepEqual([h.nguon, [...h.ma], h.sai.size, h.lanSai], ['chua-biet', ['PY01'], 0, []]);
  }
  assert.deepEqual([...C.daHoc({ chup }).sai], ['PY03']);
  assert.equal(C.duongBai('PY14'), '/lesson/python_advanced?lesson=13');
});

test('sổ kết quả: thua vì chậm hay bỏ dở mà chưa nộp sai thì KHÔNG ghi, làm lại được không xoá dấu lần đầu sai', () => {
  assert.equal(N.ketQuaCua({ xong: true, soLanSai: 0, goiY: false }), 'tu-lam');
  assert.equal(N.ketQuaCua({ xong: true, soLanSai: 2, goiY: false }), 'sai-lan-dau');
  assert.equal(N.ketQuaCua({ xong: true, soLanSai: 0, goiY: true }), 'can-goi-y');
  assert.equal(N.ketQuaCua({ xong: false, soLanSai: 1 }), 'chua-duoc');
  assert.equal(N.ketQuaCua({ xong: false, soLanSai: 0, goiY: true }), null);
  kho.clear();
  N.ghi('viet/a', null);
  assert.equal(kho.size, 0);
  N.ghi('viet/a', 'chua-duoc', 1); N.ghi('viet/a', 'tu-lam', 2);
  assert.deepEqual(JSON.parse(kho.get('pe-dau-truong-v1')).muc, { 'viet/a': { k: 'sai-lan-dau', luc: 2, lan: 2, xong: 1 } });
  N.ghi('viet/b', 'tu-lam', 3); N.ghi('viet/b', 'tu-lam', 4);
  assert.equal(N.docSo().muc['viet/b'].k, 'tu-lam');
  N.ghi('viet/b', 'chua-duoc', 5); N.ghi('viet/c', 'chua-duoc', 5);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((x) => N.daLam(N.docSo().muc[`viet/${x}`])), [true, true, false, false], 'làm lại mà bỏ dở thì đề vẫn là đề đã xong');
  N.ghi('viet/d', 'chua-duoc', 6, 'so-sanh'); N.ghi('viet/d', 'tu-lam', 7);
  assert.deepEqual(N.docSo().muc['viet/d'], { k: 'sai-lan-dau', luc: 7, lan: 2, xong: 1, loi: 'so-sanh' }, 'hồ sơ người học đọc `loi`');
  N.ghiLuot('viet/a', [[500, 3], [900, 12]]); N.ghiLuot('viet/a', [[1200, 12]]);
  assert.deepEqual(N.docSo().luot['viet/a'], [[500, 3], [900, 12]], 'chỉ giữ lượt nhanh nhất');
  kho.set('pe-dau-truong-v1', '{"v":1,"muc":');
  assert.deepEqual(N.docSo(), { v: 1, muc: {}, luot: {} });
});

test('hai tài khoản trên một máy có hai sổ; khách và người chưa đăng nhập dùng chung sổ không đuôi', () => {
  kho.clear();
  assert.equal(N.duoiTaiKhoan(token({ sub: 7, email: 'a@example.com' })), ':u7');
  assert.equal(N.duoiTaiKhoan(token({ sub: 7, email: 'guest_x@guest.local' })), '');
  for (const t of ['', 'x', 'a.b.c', token({ sub: 'x', email: 'a@b.c' }), token({ sub: 7 })]) assert.equal(N.duoiTaiKhoan(t), '');
  kho.set('pe_access', token({ sub: 7, email: 'a@example.com' }));
  N.ghi('viet/a', 'tu-lam');
  kho.set('pe_access', token({ sub: 8, email: 'b@example.com' }));
  assert.deepEqual(N.docSo().muc, {});
  kho.clear();
});

test('đồng hồ: đứng khi đọc lời giải thích hay rời trang, và tính từ lúc BẤM nộp chứ không phải lúc Python chạy xong', () => {
  const lich = [[10_000, 6], [20_000, 12]];
  const M = T.tao({ loai: 'viet', de: 'PY14-di-tre', doi: { kieu: 'may', ten: 'Máy dễ', lich } }, 0);
  T.nghi(M, 5_000); assert.equal(T.daQua(M, 60_000), 5_000);
  T.choiTiep(M, 65_000); assert.equal(T.daQua(M, 70_000), 10_000);
  assert.equal(T.doiDaXong(M, 70_000), 6);
  assert.equal(T.doiXongTruoc(M, 70_000), false);
  assert.equal(T.doiXongTruoc(M, 81_000), true, 'đối thủ xong rồi mà trận vẫn mở');
  T.toiMoc(M, 4, 72_000); T.toiMoc(M, 3, 74_000); T.toiMoc(M, 12, 76_000); // nộp lại ít bài đúng hơn thì không tụt
  T.ketThuc(M, {}, 90_000);
  assert.deepEqual([M.moc, M.het.luc, T.ketCuc(M)], [[[12_000, 4], [16_000, 12]], 16_000, 'thang']);
});

test('kết cục: Đoán kết quả chỉ so số câu đúng, nhanh hơn không thắng; bỏ cuộc không gọi là thua', () => {
  const cau = CAU.slice(0, 5).map((c) => c.ma);
  const choi = (dung, moi, lich) => {
    const M = T.tao({ loai: 'doan', cau, doi: lich && { kieu: 'ban', ten: 'An', lich } }, 0);
    for (let i = 0; i < 5; i++) {
      M.i = i;
      const c = T.cauCua(M), luc = M.batDau + M.nghi + moi * (i + 1);
      T.traLoi(M, i < dung ? c.dung : c.nham[0].ra, luc);
      T.choiTiep(M, luc + 30_000); // đọc lời giải thích 30 giây
    }
    T.ketThuc(M);
    return [T.ketCuc(M), M.het.luc];
  };
  const an = [[1000, 1], [2000, 2], [3000, 3], [4000, 3], [5000, 3]];
  assert.deepEqual(choi(4, 9000, an), ['thang', 45_000]);
  assert.deepEqual(choi(2, 100, an), ['sau', 500]);
  assert.deepEqual(choi(3, 900, an), ['hoa', 4500]);
  assert.deepEqual(choi(3, 9000, an), ['hoa', 45_000]);
  assert.deepEqual(choi(1, 1000, null), ['mot-minh', 5000]);
  const M = T.tao({ loai: 'viet', de: DE[0].ma, doi: { ten: 'x', lich: an } }, 0);
  T.ketThuc(M, { boCuoc: true }, 9000);
  assert.equal(T.ketCuc(M), 'bo');
});

test('trận cất ở sessionStorage: đọc lại nguyên vẹn, đề đã đổi hay dữ liệu hỏng thì bỏ', () => {
  kho.clear();
  const M = T.tao({ loai: 'bat', de: 'PY14-di-tre', loi: 1 }, 5);
  T.cat(M); assert.deepEqual(T.lay(), M);
  T.cat({ ...M, de: 'PY99-khong-co' }); assert.equal(T.lay(), null);
  T.cat({ ...M, loi: 99 }); assert.equal(T.lay(), null);
  T.cat({ ...M, doi: { ten: 'x', lich: [] } }); assert.equal(T.lay(), null, 'đối thủ không có mốc nào thì màn trận vỡ ở mỗi nhịp đồng hồ');
  kho.set('pe-dau-truong-tran', '{'); assert.equal(T.lay(), null);
  T.cat(null); assert.equal(kho.has('pe-dau-truong-tran'), false);
});

test('máy: mốc tăng dần, tới đúng việc cuối, dễ chậm hơn khó, và mã của máy không gọi mạng hay AI', () => {
  const r = S.rng(3);
  const tb = (muc, loai, o) => { let s = 0; for (let i = 0; i < 200; i++) s += D.lucXong(D.lichMay(muc, loai, o, r)); return s / 200; };
  for (const [loai, o] of [['viet', { soDong: 4, tong: 12 }], ['bat', { soDong: 4, tong: 2 }], ['doan', { tong: 5 }]]) {
    for (const m of D.MUC) {
      const l = D.lichMay(m.id, loai, o, r);
      assert.ok(l.every(([t, n], i) => Number.isInteger(t) && t > 0 && (!i || (t >= l[i - 1][0] && n >= l[i - 1][1]))), JSON.stringify(l));
      if (loai !== 'doan') assert.equal(l.at(-1)[1], o.tong);
    }
    assert.ok(tb('de', loai, o) > tb('vua', loai, o) && tb('vua', loai, o) > tb('kho', loai, o), loai);
  }
  assert.equal(D.xongLuc([[10, 1], [20, 3]], 15), 1);
  assert.doesNotMatch(readFileSync(join(DIR, 'doi-thu.js'), 'utf8'), /^\s*import\s|fetch\(|https?:/m);
  assert.match(readFileSync(join(DIR, 'luyen.js'), 'utf8'), /Máy là lịch chạy mô phỏng, không phải AI/);
});

test('đường dẫn thách: đi về nguyên vẹn, không kèm mã nguồn, và sửa một chỗ là bị từ chối', () => {
  const viet = { loai: 'viet', de: 'PY09-qua-mon', ten: 'Ân <b>', lich: [[30_000, 3], [95_000, T.tongCua({ loai: 'viet', de: 'PY09-qua-mon' })]] };
  const doan = { loai: 'doan', cau: CAU.slice(3, 8).map((c) => c.ma), ten: '', lich: [1, 2, 3, 4, 5].map((i) => [i * 900, Math.min(i, 3)]) };
  const bat = { loai: 'bat', de: 'PY14-di-tre', loi: 1, ten: 'Bình', lich: [[8000, 1], [20_000, 2]] };
  for (const t of [viet, doan, bat]) assert.deepEqual(H.giaiMa(`#${H.maHoa(t)}`), t);
  const ruot = JSON.parse(Buffer.from(H.maHoa({ ...viet, code: 'bi mat' }).slice(6), 'base64url'));
  assert.deepEqual(Object.keys(ruot).sort(), ['d', 'k', 'r', 't', 'v']);
  const cua = (o) => H.giaiMa(`#thach=${Buffer.from(JSON.stringify({ ...ruot, ...o })).toString('base64url')}`);
  assert.ok(cua({}));
  for (const o of [{ v: 2 }, { k: 'x' }, { d: 'PY99' }, { t: 5 }, { t: 'x'.repeat(21) }, { r: [] }, { r: 'x' }, { r: [[5, 1]] }, { r: [[5, 99]] }, { r: [[9, 3], [5, 12]] }, { r: [[-1, 12]] },
    { r: [[1e12, 12]] }, { r: [[1.5, 12]] }, { r: [[1, 12, 3]] }, { k: 'bat', l: 99 }, { k: 'doan', c: ['x'] }, { k: 'doan', c: Array(5).fill(CAU[0].ma) }]) assert.equal(cua(o), null, JSON.stringify(o));
  assert.equal(H.giaiMa(`#${H.maHoa({ ...doan, lich: [1, 2, 3, 4, 9].map((n, i) => [i * 900, n]) })}`), null, 'đúng 9 câu trên 5');
  for (const h of [null, '', '#', '#thach=', '#thach=!!', '#thach=e30', `#thach=${'A'.repeat(5000)}`, '#khac=1']) assert.equal(H.giaiMa(h), null);
});

test('đầu vào gõ tay: đọc được cách viết Python (kể cả nháy cong của bàn phím điện thoại), sai khuôn thì có câu tiếng Việt', () => {
  for (const [chu, v] of [['[3, 5,]', [3, 5]], ['("An", 7)', ['An', 7]], ['{"trà": 2}', { trà: 2 }], [' -4 ', -4], ['2.5', 2.5], ['[]', []], ['True', true], ['None', null], ['“trà đá”', 'trà đá'], ["['a','b']", ['a', 'b']]]) {
    assert.deepEqual(S.docPy(chu), v, chu);
  }
  for (const chu of ['', '[3', '3 4', 'abc', '"a', '__import__("os")', '1+1', '[1,,2]', '0x10']) assert.throws(() => S.docPy(chu), /Chưa đọc được/, chu);
  const r = S.rng(11);
  for (const de of DE) {
    for (let i = 0; i < 40; i++) {
      const v = S.sinh(de, r);
      assert.deepEqual(de.vao.map((k, j) => S.saiKhuon(k, v[j])).filter(Boolean), [], `${de.ma} tự sinh đầu vào sai khuôn: ${JSON.stringify(v)}`);
      de.vao.forEach((k, j) => assert.deepEqual(S.docPy(S.hienPy(v[j], k)), v[j], `${de.ma}: viết ra rồi đọc lại khác nhau`));
    }
    de.thu.forEach(([v]) => assert.deepEqual(de.vao.map((k, j) => S.saiKhuon(k, v[j])).filter(Boolean), [], de.ma));
  }
  assert.match(S.saiKhuon({ kieu: 'nguyen', tu: 0, den: 5, ten: 'so_ly' }, 9), /`so_ly` phải là số nguyên từ 0 tới 5/);
});

test('thu nhỏ đầu vào: kết quả vẫn làm mã sai, đúng khuôn, và không bước thu nhỏ nào đi tiếp được', async () => {
  const de = DE.find((d) => d.ma === 'PY14-di-tre');
  const sai = async (ds) => ds.map(([den]) => den.filter((x) => x > 15).length >= 2); // "chỉ đếm được một người"
  const nho = await S.thuNho(de, [[28, 3, 16, 40, 0, 7]], sai);
  assert.deepEqual(nho, [[16, 16]]);
  assert.equal(await S.timNhoNhat(de, [], async (ds) => ds.map(() => false)), null);
});

test('bảng giải nghĩa lỗi Python khớp từng chữ với bảng của bài học', async () => {
  const goc = (await import(pathToFileURL(join(FE, 'src', 'lib', 'loi-python.ts')).href)).BANG_LOI;
  for (const [ten, cau] of Object.entries(BANG_LOI)) assert.equal(cau, goc[ten], ten);
  assert.deepEqual(Object.keys(goc).filter((k) => !(k in BANG_LOI)), ['FileNotFoundError'], 'đề của Đấu trường không mở tệp');
  const noi = (loi, bai = 'PY05') => dienLoi({ loi }, { ra: 'tre', bai }).cau;
  assert.match(noi('ChuaGan: tre'), /chưa có biến `tre`.*`tre = …`/);
  assert.match(noi('ChuaGan: tre', 'PY14'), /bỏ sót trường hợp.*`else`/); // đã có gán, chỉ là không nhánh nào chạy
  assert.match(noi("IndentationError: expected an indented block after function definition on line 1"), /Viết tiếp dưới dòng `def`/);
  assert.equal(dienLoi({ message: 'Không được import module "os"' }, {}).cau, 'Không được import module `os` ở Đấu trường. Bỏ dòng đó rồi chạy lại.');
  assert.deepEqual(dienLoi({ loi: "NameError: name 'x' is not defined", dong: 3 }, {}), { goc: "NameError: name 'x' is not defined ở dòng 3", cau: BANG_LOI.NameError });
});

test('phòng luyện không kéo phần online: chỉ index.js được nạp ui.js, và chỉ khi người chơi bấm "Đấu với người thật"', () => {
  const doc = (f) => readFileSync(join(DIR, f), 'utf8');
  const cua = (f) => [...doc(f).matchAll(/^import [^;]*?from '\.\/([\w-]+\.js)'/gm)].map((m) => m[1]);
  const toi = new Set(), di = (f) => { if (toi.has(f)) return; toi.add(f); cua(f).forEach(di); };
  di('index.js');
  assert.ok(toi.has('luyen.js') && toi.has('grader.js'), [...toi].join(' '));
  assert.deepEqual(['ui.js', 'quiz.js', 'engine.js'].filter((f) => toi.has(f)), []);
  assert.match(doc('index.js'), /import\('\.\/ui\.js'\)/);
  // Hàm duy nhất phòng luyện lấy từ api.js là hàm không tạo tài khoản khách (đo ở arena-api.test.mjs)
  assert.match(doc('luyen.js'), /^import \{ baiDaHocTrenMayChu \} from '\.\/api\.js';$/m);
  assert.ok(!readdirSync(DIR).some((f) => /^(offline|bot-levels)/.test(f)), 'kho đề cũ không gắn bài học');
});
