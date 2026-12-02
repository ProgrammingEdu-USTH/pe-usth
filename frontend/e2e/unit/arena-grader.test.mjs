// Đấu trường · ĐẤU VỚI MÁY chấm bằng Pyodide THẬT, chạy đúng ba tệp trình duyệt dùng:
// arena/grader.js (đếm giờ, dựng lại worker) → arena/grader.worker.js → arena/harness.js (luật cấm import).
//
// VÌ SAO CÓ TỆP NÀY. Chế độ đấu với máy là thứ DUY NHẤT của Arena còn chạy khi không có backend, và nó chấm
// hoàn toàn ở trình duyệt: đề + test ẩn + đáp án nằm ở offline-problems.js, bộ chấm ở grader.js. Khi port
// từ PE-3d sang trang tĩnh, cả ba tệp đều đổi (JSON → `export default`, importScripts → MODULE worker với
// pyodide.mjs 314, CDN → /pyodide/v314.0.7/ tự host) mà chưa ca nào chạy chúng — bộ jest của backend
// chấm ở MÁY CHỦ, không đụng tới mã này. Một đáp án gõ nhầm trong offline-problems.js làm người chơi trượt
// oan mà không cổng nào đỏ; một luật cấm import bị nới làm mã người chơi đọc được hệ thống tệp ảo.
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

// Date.now có thể "tua" để trận với máy qua màn chờ 1,5–3,5 s mà không phải ngồi chờ thật.
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;

const haveFiles = existsSync(join(PYO, 'pyodide.mjs')) && existsSync(join(DIR, 'grader.js'));
const G = haveFiles ? await import(pathToFileURL(join(DIR, 'grader.js')).href) : null;
const PROBLEMS = haveFiles ? (await import(pathToFileURL(join(DIR, 'offline-problems.js')).href)).default : [];
const O = haveFiles ? await import(pathToFileURL(join(DIR, 'offline.js')).href) : null;

after(async () => {
  Date.now = realNow;
  await new Promise((r) => setTimeout(r, 300)); // grader.js dựng worker dự phòng sau 50 ms
  await Promise.all([...live].map((w) => w.terminate()));
});

const byId = (id) => PROBLEMS.find((p) => p.id === id);
const chấm = (p, code, perTestMs = p.perTestMs) =>
  G.grade(code, [...p.publicTests, ...p.hiddenTests], { perTestMs, publicCount: p.publicTests.length });

// Lời giải mẫu viết TỪ ĐỀ BÀI (không chép từ đáp án): nếu chúng trượt thì đáp án trong
// offline-problems.js sai, hoặc bộ chấm so sai.
const MẪU = {
  'practice-add': 'def solve(a, b):\n    return a + b\n',
  'practice-is-even': 'def solve(n):\n    return n % 2 == 0\n',
  'practice-count-positive': 'def solve(nums):\n    return sum(1 for x in nums if x > 0)\n',
  'practice-count-letter': 'def solve(text, letter):\n    return text.count(letter)\n',
  'practice-double-list': 'def solve(nums):\n    return [x * 2 for x in nums]\n',
};

test('Pyodide tự host có mặt (không có thì mọi ca dưới đây không đo được gì)', { skip: false }, () => {
  assert.ok(haveFiles, `thiếu ${join(PYO, 'pyodide.mjs')} hoặc ${join(DIR, 'grader.js')}`);
  if (process.platform === 'win32') {
    const ổ = (p) => p.slice(0, 2).toUpperCase();
    assert.ok(ổ(PYO) === ổ(DIR) && ổ(PYO) === ổ(process.cwd()), `Pyodide (${PYO}), arena (${DIR}) và thư mục chạy (${process.cwd()}) phải cùng ổ`);
  }
});

test('mọi đề đấu với máy đều có lời giải mẫu, và lời giải mẫu đúng HẾT test (công khai + ẩn)', { skip: !haveFiles }, async () => {
  assert.deepEqual(PROBLEMS.map((p) => p.id).sort(), Object.keys(MẪU).sort(), 'thêm đề mới thì thêm lời giải mẫu vào MẪU');
  for (const p of PROBLEMS) {
    const r = await chấm(p, MẪU[p.id]);
    assert.equal(r.status, 'graded', `${p.id}: ${r.message}`);
    assert.equal(r.passed, r.total, `${p.id}: ${r.passed}/${r.total} — ${JSON.stringify(r.details.filter((d) => !d.passed))}`);
    assert.equal(r.hiddenPassed, p.hiddenTests.length, p.id);
  }
});

test('so kết quả NGHIÊM theo kiểu JSON: trả 0/1 cho đề True/False là sai, không "gần đúng"', { skip: !haveFiles }, async () => {
  const r = await chấm(byId('practice-is-even'), 'def solve(n):\n    return 1 - n % 2\n');
  assert.equal(r.status, 'graded');
  assert.equal(r.passed, 0, 'True ≠ 1 — bản demo_web và server so cùng luật này');
  assert.equal(G.jsonEqual(true, 1), false);
  assert.equal(G.jsonEqual([1, 2], [2, 1]), false);
  assert.equal(G.jsonEqual({ a: [1] }, { a: [1] }), true);
});

test('lời giải sai một phần: đếm đúng số test qua, test công khai báo "got" để người chơi sửa', { skip: !haveFiles }, async () => {
  const p = byId('practice-count-letter');
  const r = await chấm(p, 'def solve(text, letter):\n    return text.lower().count(letter.lower())\n');
  assert.equal(r.status, 'graded');
  assert.ok(r.passed > 0 && r.passed < r.total, `${r.passed}/${r.total}`);
  const hỏng = r.publicResults.find((x) => !x.passed);
  assert.ok(hỏng && typeof hỏng.got === 'string', JSON.stringify(r.publicResults));
});

test('luật cấm của harness: import os / import js / open() bị TỪ CHỐI trước khi chạy', { skip: !haveFiles }, async () => {
  const p = byId('practice-add');
  for (const [code, chữ] of [
    ['import os\ndef solve(a, b):\n    return len(os.listdir("/"))\n', 'os'],
    ['import js\ndef solve(a, b):\n    return a + b\n', 'js'],
    ['def solve(a, b):\n    return open("/etc/passwd").read()\n', 'open'],
    // ast.walk gặp thuộc tính NGOÀI CÙNG trước (__subclasses__), nên chỉ đòi tên dunder bất kỳ
    ['def solve(a, b):\n    return ().__class__.__bases__[0].__subclasses__()\n', '"__'],
  ]) {
    const r = await chấm(p, code);
    assert.equal(r.status, 'rejected', `${chữ}: ${r.status} ${r.message}`);
    assert.equal(r.passed, 0);
    assert.ok(r.message.includes(chữ), r.message);
  }
});

test('một test chạy vô hạn bị cắt ở perTestMs, worker được dựng lại và các test SAU vẫn được chấm', { skip: !haveFiles }, async () => {
  const p = byId('practice-add'); // test ẩn (0, 0) là test thứ 5/6
  const code = 'def solve(a, b):\n    while a == 0 and b == 0:\n        pass\n    return a + b\n';
  const t = realNow();
  const r = await chấm(p, code, 400);
  assert.equal(r.status, 'graded');
  assert.equal(r.passed, r.total - 1, `${r.passed}/${r.total}`);
  assert.ok(realNow() - t < 20_000, 'không được chờ tới hạn tổng 30 s');
});

test('lỗi cú pháp → status error, không tính test nào', { skip: !haveFiles }, async () => {
  const r = await chấm(byId('practice-add'), 'def solve(a, b)\n    return a + b\n');
  assert.equal(r.status, 'error');
  assert.equal(r.passed, 0);
  assert.match(r.message, /SyntaxError/);
});

test('trận với máy: sai → vẫn đấu; nộp lại <10 s bị chặn; đúng hết → THẮNG ngay, không đổi Elo', { skip: !haveFiles }, async () => {
  O.start('practice-double-list', { rating: 1000, name: 'Bạn' });
  assert.equal(O.snapshot().match.status, 'waiting');
  skew += 4000; // qua màn chờ ghép (1,5–3,5 s)
  assert.equal(O.poll().match.status, 'active');
  const sai = await O.submit('def solve(nums):\n    return nums\n');
  assert.equal(sai.submission.status, 'graded');
  assert.ok(sai.submission.passed < sai.submission.total);
  assert.equal(sai.match.status, 'active', 'bài sai không kết thúc trận');
  await assert.rejects(O.submit(MẪU['practice-double-list']), (e) => e.code === 'SUBMIT_TOO_FAST');
  skew += 10_500; // bot sớm nhất nộp ở giây 12 và chưa thể đúng hết trước giây 66
  const đúng = await O.submit(MẪU['practice-double-list']);
  const m = đúng.match;
  assert.equal(m.status, 'finished');
  assert.equal(m.result.winnerId, 'me');
  assert.equal(m.result.endReason, 'solved');
  assert.equal(m.result.myRatingDelta, 0, 'trận với máy là luyện tập');
  assert.equal(m.result.practice, true);
  O.dismiss();
});
