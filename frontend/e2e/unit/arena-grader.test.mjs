// Đấu trường · CHẤM bằng Pyodide THẬT, chạy đúng các tệp trình duyệt dùng: arena/grader.js (đếm giờ, dựng lại worker) →
// arena/grader.worker.js → arena/harness.js + harness-bai.js (luật cấm import, trần số bước).
//
// VÌ SAO CÓ TỆP NÀY. Phòng luyện chấm hoàn toàn ở trình duyệt: đề, lời giải mẫu và bài thử nằm ở de-theo-bai.js, bộ jest của
// backend không đụng tới chúng. Hỏng ở đây là người học viết đúng mà máy bảo sai, viết sai mà máy bảo đúng, hoặc máy chỉ ra
// một "đầu vào làm sai" mà thật ra không sai. `soi` là đường của phòng luyện, `grade` là nút "Chạy thử" của trận online.
//
// CÁCH CHẠY. `Worker` của trình duyệt được giả bằng worker_threads (tệp worker THẬT chạy trong luồng riêng,
// `self.postMessage`/`self.onmessage` nối qua parentPort). Chỗ duy nhất bị nắn là `indexURL`: trình duyệt
// tải http://…/pyodide/v314.0.7/, ở đây trỏ vào chính thư mục frontend/public/pyodide/v314.0.7/.
// Trên Windows đường dẫn bỏ ký tự ổ đĩa ("D:"): import("D:/…") là lỗi scheme, còn "/EDU/…" được Node giải
// theo URL file của grader.worker.js nên giữ đúng ổ — và loadPyodide đọc nó theo ổ của thư mục đang chạy.
//
// GIỚI HẠN PHẢI NÓI RA: đây là Node, không phải Chrome. Nó KHÔNG chứng minh CSP của trang cho nạp worker
// module, cũng không chứng minh `delete self.Worker` (worker_threads không có Worker toàn cục). Hai thứ đó
// chỉ đo được trên trình duyệt thật.
//
// ARENA_DIR (tuỳ chọn) trỏ sang một BẢN SAO của thư mục arena — dùng để ablate mà không sửa mã nguồn.
// ARENA_PYODIDE_DIR (tuỳ chọn) trỏ sang bản sao Pyodide. Trên Windows ba thư mục (arena, Pyodide, thư mục đang
// chạy) phải cùng một ổ, vì đường dẫn Pyodide đưa cho worker đã bỏ ký tự ổ — ca đầu tiên kiểm điều đó.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Worker as NodeWorker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = resolve(process.env.ARENA_DIR || join(HERE, '..', '..', 'public', 'goc-hoc', 'may-tinh', 'arena'));
const PYO = resolve(process.env.ARENA_PYODIDE_DIR || join(HERE, '..', '..', 'public', 'pyodide', 'v314.0.7'));
const PYO_URL = (process.platform === 'win32' ? PYO.replace(/^[A-Za-z]:/, '') : PYO).replace(/\\/g, '/') + '/';

// Worker của trình duyệt → worker_threads. Tin nhắn đến trước khi tệp worker nạp xong thì xếp hàng
// (trình duyệt cũng giữ tin nhắn tới khi script worker chạy xong).
const BOOT = `
const { parentPort, workerData } = require('node:worker_threads');
globalThis.self = globalThis;
self.postMessage = (d) => parentPort.postMessage(d);
const q = [];
let ready = false;
const deliver = (d) => {
  if (d && d.type === 'init') d = { ...d, indexURL: workerData.indexURL };
  if (typeof self.onmessage === 'function') self.onmessage({ data: d });
};
parentPort.on('message', (d) => (ready ? deliver(d) : q.push(d)));
import(workerData.url).then(() => { ready = true; q.splice(0).forEach(deliver); },
  (e) => parentPort.postMessage({ type: 'fatal', message: String(e && e.message || e) }));
`;
const live = new Set();
class WebWorker extends EventTarget {
  constructor(url) {
    super();
    this.w = new NodeWorker(BOOT, { eval: true, workerData: { url: String(url), indexURL: PYO_URL } });
    live.add(this.w);
    this.w.on('message', (data) => this.dispatchEvent(Object.assign(new Event('message'), { data })));
    this.w.on('error', (error) => this.dispatchEvent(Object.assign(new Event('error'), { error })));
    this.w.on('exit', () => live.delete(this.w));
  }
  postMessage(d) { this.w.postMessage(d); }
  terminate() { void this.w.terminate(); }
}
globalThis.Worker = WebWorker;
globalThis.location = { origin: 'http://localhost:3000', hostname: 'localhost' };

const haveFiles = existsSync(join(PYO, 'pyodide.mjs')) && existsSync(join(DIR, 'grader.js'));
const G = haveFiles ? await import(pathToFileURL(join(DIR, 'grader.js')).href) : null;
const { DE } = await import(pathToFileURL(join(DIR, 'de-theo-bai.js')).href);
const C = await import(pathToFileURL(join(DIR, 'cham.js')).href);
const S = await import(pathToFileURL(join(DIR, 'soi.js')).href);

after(async () => {
  await new Promise((r) => setTimeout(r, 300)); // grader.js dựng worker dự phòng sau 50 ms
  await Promise.all([...live].map((w) => w.terminate()));
});

const de = (ma) => DE.find((d) => d.ma === ma);
/** Nộp một bài ở phòng luyện, với đầu vào ngẫu nhiên lặp lại được. */
const nộp = (ma, code) => C.chamBai(de(ma), code, G.soi, 7);

// Đề kiểu trận online: hàm solve, vài test công khai rồi tới test ẩn
const CỘNG = { ct: [[1, 2, 3], [10, 5, 15]], ẩn: [[-4, 4, 0], [100, 250, 350], [0, 0, 0], [7, -9, -2]] };
const chấm = (o, code, perTestMs = 2000) =>
  G.grade(code, [...o.ct, ...o.ẩn].map((t) => ({ args: t.slice(0, -1), expected: t.at(-1) })), { perTestMs, publicCount: o.ct.length });

test('Pyodide tự host có mặt (không có thì mọi ca dưới đây không đo được gì)', { skip: false }, () => {
  assert.ok(haveFiles, `thiếu ${join(PYO, 'pyodide.mjs')} hoặc ${join(DIR, 'grader.js')}`);
  if (process.platform === 'win32') {
    const ổ = (p) => p.slice(0, 2).toUpperCase();
    assert.ok(ổ(PYO) === ổ(DIR) && ổ(PYO) === ổ(process.cwd()), `Pyodide (${PYO}), arena (${DIR}) và thư mục chạy (${process.cwd()}) phải cùng ổ`);
  }
});

/* ================= phòng luyện: soi ================= */

test('lời giải mẫu của MỌI đề đạt hết, và số đầu vào báo cho người chơi là số đầu vào KHÁC NHAU đã chạy thật', { skip: !haveFiles }, async () => {
  for (const d of DE) {
    let đãChạy = null;
    const r = await C.chamBai(d, d.giai, (ma, khuon, ds) => { đãChạy ??= ds; return G.soi(ma, khuon, ds); }, 7);
    assert.deepEqual([r.loai, r.dung], ['dat', d.thu.length], `${d.ma}: ${JSON.stringify(r)}`);
    assert.equal(r.daThu, new Set(đãChạy.map((v) => JSON.stringify(v))).size, d.ma);
    assert.ok(r.daThu >= d.thu.length, d.ma);
  }
});

test('mọi bản sai của mọi đề đều bị bắt, đầu vào chỉ ra THẬT SỰ làm nó sai, và nói đúng kiểu sai', { skip: !haveFiles }, async () => {
  let n = 0;
  for (const d of DE) {
    for (const l of d.loi.filter((x) => x.code)) {
      const r = await nộp(d.ma, l.code);
      assert.equal(r.loai, 'sai', `${d.ma}/${l.ma}`);
      const [x] = await G.soi([l.code, d.giai], { kieu: d.kieu, vao: d.vao, ra: d.ra }, [r.ca.vao]).then(([a, b]) => [[a.kq[0], b.kq[0]]]);
      assert.ok(!S.nhuNhau(...x), `${d.ma}/${l.ma}: ${JSON.stringify(r.ca)} không làm mã sai`);
      assert.deepEqual(d.vao.map((k, i) => S.saiKhuon(k, r.ca.vao[i])).filter(Boolean), [], `${d.ma}/${l.ma}: đầu vào đề không cho phép`);
      assert.ok(S.coLon(r.ca.vao) <= S.coLon(l.ca.vao) * 1.5 + 6, `${d.ma}/${l.ma}: ${JSON.stringify(r.ca.vao)} lớn hơn hẳn ${JSON.stringify(l.ca.vao)}`);
      assert.equal(r.vi?.giang, l.giang, `${d.ma}/${l.ma}`);
      // Ví dụ hiện ở bước 1 của Bắt lỗi phải là chỗ mã có lỗi vẫn ĐÚNG, nếu không thì đề tự lộ đáp án
      const ví = await G.soi([l.code], { kieu: d.kieu, vao: d.vao, ra: d.ra }, l.viDu.map((v) => v[0]));
      ví[0].kq.forEach((k, i) => assert.ok(S.nhuNhau(k, { json: JSON.stringify(l.viDu[i][1]) }), `${d.ma}/${l.ma}: ví dụ ${i + 1} đã sai sẵn`));
      n++;
    }
  }
  assert.ok(n >= 70, `chỉ thử ${n} bản sai`);
});

test('viết riêng cho từng bài thử, hoặc in thẳng đáp án của ví dụ, thì không đạt', { skip: !haveFiles }, async () => {
  const d = de('PY14-di-tre');
  const thuộc = `bang = {${d.thu.map(([v, r]) => `${JSON.stringify(JSON.stringify(v[0]))}: ${r}`).join(', ')}}\ntre = bang.get(str(den).replace(" ", ""), 0)\n`.replace(/, (?=\d)/g, ',');
  const r = await nộp(d.ma, thuộc);
  assert.equal(r.loai, 'sai');
  assert.equal(r.dung, d.thu.length - 1, 'qua hết bài thử nhưng hỏng ở đầu vào mới: vẫn là chưa xong');
  assert.equal(r.vi, null, 'không khớp kiểu sai nào đã biết thì đừng đoán');
  assert.equal((await nộp(d.ma, 'tre = 2\n')).loai, 'sai');
});

test('sai giống nhau nhưng viết khác nhau: không giảng về thứ không có trong mã người học', { skip: !haveFiles }, async () => {
  const viết = async (ma, code) => (await nộp(ma, code)).vi?.giang ?? null;
  assert.match(await viết('PY14-di-tre', 'tre = 0\nfor x in den:\n    if x >= 15:\n        tre += 1\n'), /^`>=` tính cả/);
  assert.equal(await viết('PY14-di-tre', 'tre = 0\nfor x in den:\n    if x > 14:\n        tre += 1\n'), null);
  assert.match(await viết('PY15-heo-dat', 'so_ngay = 0\nwhile dang_co <= muc_tieu:\n    dang_co += moi_ngay\n    so_ngay += 1\n'), /^`<=` tính cả/);
  assert.match(await viết('PY15-heo-dat', 'so_ngay = (muc_tieu - dang_co) // moi_ngay + 1\n'), /^Khi chia hết, `\/\/` rồi cộng 1/);
  // Sai kiểu ở mọi bài thử thì nói được dù không bản sai nào khớp; có lần đúng kiểu, hoặc có lần báo lỗi, thì thôi
  assert.equal(await viết('PY14-di-tre', 'tre = str(len([x for x in den if x > 15]))\n'), 'Kết quả đang là chuỗi, còn đề cần một con số. Giá trị thì đúng rồi.');
  assert.equal(await viết('PY14-di-tre', 'tre = "a"\n'), 'Kết quả đang là chuỗi, còn đề cần một con số.');
  assert.equal(await viết('PY14-di-tre', 'tre = len(den)\nif tre > 1:\n    tre = str(tre)\n'), null);
  assert.match(await viết('PY16-chenh-lech', 'def solve(do):\n    print(max(do) - min(do))\n'), /^Hàm chạy xong mà không trả gì về\. `print` chỉ in/);
});

/* "Vì sao?" lớp thứ hai: sửa thử từng chỗ. Hứa đúng một điều: dòng nào máy nêu ra thì đã có một cách sửa ở dòng đó chạy đúng hết. */
const thửSửa = async (ma, code) => {
  const d = de(ma), bản = [];
  const kq = await C.timChoSua(d, code, G.soi, async (...a) => { const r = await G.suaMotCho(...a); bản.push(...r.ban); return r; }, 7);
  return { ...kq, bản };
};

test('sửa thử từng chỗ: giấu kiểu sai đã biết đi thì vẫn không lần nào chỉ nhầm dòng, và chỉ đúng dòng ở gần nửa số bản sai', { skip: !haveFiles }, async () => {
  let đúng = 0, n = 0;
  for (const d of DE) {
    for (const l of d.loi.filter((x) => x.code)) {
      const { dong } = await thửSửa(d.ma, l.code);
      n++;
      if (dong.length) { assert.ok(dong.includes(l.dong), `${d.ma}/${l.ma}: lỗi ở dòng ${l.dong}, máy nói ${dong}\n${l.code}`); đúng++; }
    }
  }
  assert.ok(đúng / n >= 0.45, `${đúng}/${n}`);
});

test('sửa thử từng chỗ: mã người học tự viết thì chỉ đúng dòng; hai lỗi một lúc thì nói chưa chắc', { skip: !haveFiles }, async () => {
  for (const [ma, code, dòng, loi = null] of [
    ['PY14-di-tre', 'tre = 0\nfor x in den:\n    if x > 14:\n        tre += 1\n', [3], 'con-so'],
    ['PY14-di-tre', 'tre = 0\nfor x in den:\n    if x > 15:\n        tre = tre + x\n', [4], 'dem'],
    ['PY14-tong-don', 'tổng = 0\ntong = 0\nfor lý, giá in don:\n    tong -= lý * giá\n', [4], 'gan'], // cột của ast đếm bằng byte: tên có dấu không được làm lệch chỗ sửa
    ['PY16-chenh-lech', 'def solve(do):\n    cao = do[0]\n    for x in do:\n        if x > cao:\n            cao = x\n        return cao - min(do)\n', [6], 'thut-le'],
    ['PY04-cong-gia', 'tong = int(gia_a) + float(gia_b)\n', [1], 'ep-kieu'],
    ['PY14-di-tre', 'tre = 0\nfor x in den:\n    if x >= 15:\n        tre += 1\n', [3]], // `> 15` hay `>= 16` đều đúng: chỉ được dòng, không đặt tên kiểu lỗi
    ['PY14-di-tre', 'tre = 1\nfor x in den:\n    if x > 14:\n        tre += 1\n', []],
    ['PY14-tong-don', 'tong = 0\nfor a, b in don:\n    tong += a + b\n', []],
    ['PY14-di-tre', 'tre = len(den)\n', []],
  ]) {
    const r = await thửSửa(ma, code);
    assert.deepEqual([r.dong, r.loi], [dòng, loi], code);
    assert.match(r.loi ?? 'a', /^[a-z][a-z0-9-]{1,39}$|^a$/); // khuôn mà hồ sơ người học nhận
    assert.equal(!!r.nhin, dòng.length > 0);
    assert.ok(r.soCach > 0 && r.daThu >= de(ma).thu.length, JSON.stringify(r));
  }
});

test('sửa thử từng chỗ: bản sửa qua được bài thử mà hỏng ở đầu vào mới thì không được tính', { skip: !haveFiles }, async () => {
  const d = de('PY14-di-tre'), code = 'tre = 0\nfor x in den:\n    if x > 14:\n        tre += 1\n';
  const nóiDối = async () => ({ ban: [{ loai: 'con-so', dong: 1, code: `${d.giai}\nif len(den) == 1 and den[0] > 30:\n    tre = 0\n` }], soCach: 1 });
  assert.deepEqual((await C.timChoSua(d, code, G.soi, nóiDối, 7)).dong, []);
  assert.deepEqual((await C.timChoSua(d, code, G.soi, async () => ({ ban: [{ loai: 'con-so', dong: 3, code: d.giai }], soCach: 1 }), 7)).dong, [3]);
});

test('mỗi đầu vào chạy trong một môi trường mới: biến toàn cục và danh sách mặc định của lần trước không dính sang lần sau', { skip: !haveFiles }, async () => {
  const thân = 'dem = 0\ndef solve(do, cu=[]):\n    global dem\n    dem += 1\n    cu.append(1)\n    return max(do) - min(do) + (dem - 1) + (len(cu) - 1)\n';
  assert.equal((await nộp('PY16-chenh-lech', thân)).loai, 'dat');
});

test('số khổng lồ và số vô cực: không coi là đúng; nạp statistics không bị báo là chạy mãi', { skip: !haveFiles }, async () => {
  const r = await nộp('PY16-chenh-lech', 'def solve(do):\n    return 10 ** 400\n');
  assert.equal(r.loai, 'sai');
  assert.equal((await nộp('PY16-chenh-lech', 'def solve(do):\n    return float("inf")\n')).loai, 'sai');
  assert.equal((await nộp('PY14-di-tre', 'import statistics\ntre = len([x for x in den if x > 15])\n')).loai, 'dat');
});

test('rời trận lúc Python đang chạy: lượt đó dừng ngay, lượt sau không phải chờ', { skip: !haveFiles }, async () => {
  const kẹt = nộp('PY14-di-tre', 'tre = 0\nwhile True:\n    try:\n        tre += 1\n    except:\n        pass\n');
  const hỏng = assert.rejects(kẹt, (e) => e.code === 'NGAT');
  await new Promise((r) => setTimeout(r, 400));
  const t = Date.now();
  G.boSoi();
  await hỏng;
  assert.ok(Date.now() - t < 200, `${Date.now() - t} ms`);
  assert.equal((await nộp('PY14-di-tre', de('PY14-di-tre').giai)).loai, 'dat');
});

test('viết cách khác mà vẫn đúng thì đạt', { skip: !haveFiles }, async () => {
  assert.equal((await nộp('PY14-di-tre', 'tre = len([x for x in den if not x <= 15])\n')).loai, 'dat');
  assert.equal((await nộp('PY14-di-tre', 'def dem(ds):\n    return sum(1 for x in ds if x >= 16)\ntre = dem(den)\n')).loai, 'dat');
});

test('mã chạy mãi: báo không dừng trong vài giây, không treo trang, và lượt sau vẫn chấm được', { skip: !haveFiles }, async () => {
  const t = Date.now(), d = de('PY14-di-tre');
  const r = await nộp(d.ma, 'tre = 0\nwhile True:\n    tre += 1\n');
  assert.equal(r.loai, 'sai');
  assert.match(C.dienLoi(r.ca.cua, d).cau, /không dừng/);
  // Nuốt cả trần bước bằng except trần: worker bị cắt, người chơi nhận một câu chứ không phải trang đứng im
  await assert.rejects(nộp(d.ma, 'tre = 0\nwhile True:\n    try:\n        tre += 1\n    except:\n        pass\n'), (e) => e.code === 'LAU');
  assert.ok(Date.now() - t < 30_000, `${Date.now() - t} ms`);
  assert.equal((await nộp(d.ma, d.giai)).loai, 'dat');
});

test('sai cú pháp và thứ bị cấm: chưa tính là nộp sai; quên gán biến thì nói tên biến', { skip: !haveFiles }, async () => {
  const d = de('PY14-di-tre');
  const a = await nộp(d.ma, 'for x in den\n    tre = 1\n');
  assert.equal(a.loai, 'khong-chay');
  assert.match(C.dienLoi(a.loi, d).goc, /^SyntaxError.* ở dòng 1$/);
  assert.equal((await nộp(d.ma, 'import os\ntre = 1\n')).loai, 'khong-chay');
  const b = await nộp(d.ma, 'dem = 0\n');
  assert.deepEqual([b.loai, b.ca.vao], ['sai', [[]]]);
  assert.match(C.dienLoi(b.ca.cua, d).cau, /chưa có biến `tre`/);
  const c = await nộp(d.ma, 'tre = 0\nfor x in den:\n    if x > 15:\n        tre += y\n');
  assert.match(C.dienLoi(c.ca.cua, d).goc, /NameError.* ở dòng 4$/);
});

test('bước 1 của Bắt lỗi: đầu vào chưa lộ lỗi thì nói chưa, đúng mốc thì lộ', { skip: !haveFiles }, async () => {
  const d = de('PY14-di-tre'), l = d.loi.find((x) => x.ma === 'moc-thua');
  assert.equal((await C.thuDauVao(d, l.code, [[3, 40]], G.soi)).lo, false);
  const r = await C.thuDauVao(d, l.code, [[15]], G.soi);
  assert.deepEqual([r.lo, r.cua.json, r.can.json], [true, '1', '0']);
});

/* ================= nút "Chạy thử" của trận online: grade ================= */

test('so kết quả NGHIÊM theo kiểu JSON: trả 0/1 cho đề True/False là sai, không "gần đúng"', { skip: !haveFiles }, async () => {
  const r = await chấm({ ct: [[4, true], [7, false]], ẩn: [[0, true]] }, 'def solve(n):\n    return 1 - n % 2\n');
  assert.equal(r.status, 'graded');
  assert.equal(r.passed, 0, 'True ≠ 1, bản máy chủ so cùng luật này');
  assert.equal(G.jsonEqual(true, 1), false);
  assert.equal(G.jsonEqual([1, 2], [2, 1]), false);
  assert.equal(G.jsonEqual({ a: [1] }, { a: [1] }), true);
});

test('lời giải sai một phần: đếm đúng số test qua, test công khai báo "got" để người chơi sửa', { skip: !haveFiles }, async () => {
  const r = await chấm({ ct: [['banana', 'a', 3], ['Hello', 'h', 0]], ẩn: [['', 'x', 0]] }, 'def solve(text, letter):\n    return text.lower().count(letter.lower())\n');
  assert.equal(r.status, 'graded');
  assert.equal(r.passed, 2);
  const hỏng = r.publicResults.find((x) => !x.passed);
  assert.ok(hỏng && typeof hỏng.got === 'string', JSON.stringify(r.publicResults));
});

test('luật cấm của harness: import os / import js / open() bị TỪ CHỐI trước khi chạy', { skip: !haveFiles }, async () => {
  for (const [code, chữ] of [
    ['import os\ndef solve(a, b):\n    return len(os.listdir("/"))\n', 'os'],
    ['import js\ndef solve(a, b):\n    return a + b\n', 'js'],
    ['def solve(a, b):\n    return open("/etc/passwd").read()\n', 'open'],
    // ast.walk gặp thuộc tính NGOÀI CÙNG trước (__subclasses__), nên chỉ đòi tên dunder bất kỳ
    ['def solve(a, b):\n    return ().__class__.__bases__[0].__subclasses__()\n', '"__'],
  ]) {
    const r = await chấm(CỘNG, code);
    assert.equal(r.status, 'rejected', `${chữ}: ${r.status} ${r.message}`);
    assert.equal(r.passed, 0);
    assert.ok(r.message.includes(chữ), r.message);
  }
});

test('một test chạy vô hạn bị cắt ở perTestMs, worker được dựng lại và các test SAU vẫn được chấm', { skip: !haveFiles }, async () => {
  const code = 'def solve(a, b):\n    while a == 0 and b == 0:\n        pass\n    return a + b\n';
  const t = Date.now();
  const r = await chấm(CỘNG, code, 400);
  assert.equal(r.status, 'graded');
  assert.equal(r.passed, r.total - 1, `${r.passed}/${r.total}`);
  assert.ok(Date.now() - t < 20_000, 'không được chờ tới hạn tổng 30 s');
});

test('lỗi cú pháp → status error, không tính test nào', { skip: !haveFiles }, async () => {
  const r = await chấm(CỘNG, 'def solve(a, b)\n    return a + b\n');
  assert.equal(r.status, 'error');
  assert.equal(r.passed, 0);
  assert.match(r.message, /SyntaxError/);
});
