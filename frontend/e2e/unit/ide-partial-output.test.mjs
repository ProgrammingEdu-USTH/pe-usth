import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  IDE_LOAD_TIMEOUT_MS,
  IDE_OUTPUT_CAP_CHARS,
  IDE_RUN_TIMEOUT_MS,
  disposeIdeRunner,
  runInBrowser,
  stopInBrowser,
} from '../../src/lib/ide-runner.ts';

class WorkerGia {
  static tao = [];
  constructor() {
    this.onmessage = null;
    this.onerror = null;
    this.daTerminate = false;
    WorkerGia.tao.push(this);
  }
  postMessage(msg) {
    if (!msg || msg.type !== 'run') return;
    this.guiPartial({ stdout: 'dong 1\n', stderr: '' });
    this.guiPartial({ stdout: 'dong 1\ndong 2\n', stderr: 'canh bao\n', outputTruncated: true });
  }
  guiPartial(data) {
    this.onmessage?.({ data: { type: 'partial', ...data } });
  }
  guiResult(result) {
    this.onmessage?.({ data: { type: 'result', result } });
  }
  terminate() {
    this.daTerminate = true;
  }
}

function dungSan() {
  WorkerGia.tao = [];
  globalThis.Worker = WorkerGia;
  disposeIdeRunner();
}

test('bấm Dừng vẫn trả về phần đã in ra — đây là ca BẮT LỖI', async () => {
  dungSan();
  const dangChay = runInBrowser('while True:\n    print("dong")');
  assert.equal(stopInBrowser(), true, 'phải có lần chạy để dừng');
  const kq = await dangChay;
  assert.equal(kq.stdout, 'dong 1\ndong 2\n', 'mất đầu ra đã nhận được');
  assert.equal(kq.stderr, 'canh bao\n');
  assert.equal(kq.cutBy, 'user');
  assert.equal(kq.timedOut, true);
  assert.equal(kq.exitCode, null);
});

test('cờ "đã cắt đầu ra" của đợt cuối cũng phải đi theo', async () => {
  dungSan();
  const dangChay = runInBrowser('while True:\n    print("x")');
  stopInBrowser();
  const kq = await dangChay;
  assert.equal(kq.outputTruncated, true);
});

test('đợt sau GHI ĐÈ đợt trước, không nối thêm', async () => {
  dungSan();
  const dangChay = runInBrowser('x');
  stopInBrowser();
  const kq = await dangChay;
  assert.equal((kq.stdout.match(/dong 1/g) || []).length, 1);
});

test('chương trình tự xong thì KẾT QUẢ THẬT thắng mọi đợt partial', async () => {
  dungSan();
  const dangChay = runInBrowser('print("xong")');
  const w = WorkerGia.tao[0];
  w.guiResult({
    stdout: 'xong\n', stderr: '', exitCode: 0, timedOut: false,
    outputTruncated: false, durationMs: 3, queuedMs: 0,
  });
  const kq = await dangChay;
  assert.equal(kq.stdout, 'xong\n');
  assert.equal(kq.exitCode, 0);
  assert.equal(kq.timedOut, false);
  assert.equal(kq.cutBy, undefined);
});

test('lần chạy không in gì thì vẫn là chuỗi rỗng, không phải undefined', async () => {
  dungSan();
  globalThis.Worker = class extends WorkerGia {
    postMessage() {}
  };
  const dangChay = runInBrowser('while True:\n    pass');
  stopInBrowser();
  const kq = await dangChay;
  assert.equal(kq.stdout, '');
  assert.equal(kq.stderr, '');
  assert.equal(kq.outputTruncated, false);
});

test('worker bị cắt phải được terminate, không rò lại lần chạy sau', async () => {
  dungSan();
  const dangChay = runInBrowser('while True:\n    pass');
  const w = WorkerGia.tao[0];
  stopInBrowser();
  await dangChay;
  assert.equal(w.daTerminate, true);
});

test('trần đầu ra khai ở TS và trong worker phải trùng nhau', () => {
  const src = readFileSync(
    new URL('../../public/static/js/ide.worker.js', import.meta.url),
    'utf8',
  );
  const so = [...src.matchAll(/box\[khoa\]\.length < (\d+)/g)].map((m) => Number(m[1]));
  assert.equal(so.length, 1, `tìm thấy ${so.length} chỗ đặt trần, phải đúng 1`);
  assert.equal(so[0], IDE_OUTPUT_CAP_CHARS);
});

test('worker phải GỌI guiDanDan từ chính hook stdout', () => {
  const src = readFileSync(
    new URL('../../public/static/js/ide.worker.js', import.meta.url),
    'utf8',
  );
  const hook = /const them = \(khoa\) => \(dong\) => \{([\s\S]*?)\n  \};/.exec(src);
  assert.ok(hook, 'không tìm thấy hook stdout trong ide.worker.js');
  assert.ok(
    /guiDanDan\(/.test(hook[1]),
    'hook stdout không gọi guiDanDan() — worker sẽ không gửi đầu ra nào trong lúc chạy',
  );
  assert.ok(
    /type: 'partial'/.test(src),
    "worker không gửi thông điệp 'partial' nào",
  );
});

test('worker import sẵn thư viện trước khi bắt đầu đo thời gian', () => {
  const src = readFileSync(
    new URL('../../public/static/js/ide.worker.js', import.meta.url),
    'utf8',
  );
  const run = /async function run\(code, nhap\) \{([\s\S]*?)\n\}/.exec(src);
  assert.ok(run, 'không tìm thấy hàm run() trong ide.worker.js');
  const nap = /async function napGoi\(py, code\) \{([\s\S]*?)\n\}/.exec(src);
  assert.ok(nap, 'không tìm thấy hàm napGoi() trong ide.worker.js');
  const iNap = run[1].indexOf('napGoi(py, code)');
  const iGio = run[1].indexOf('performance.now()');
  assert.ok(iNap > -1, 'run() không gọi napGoi — không nạp gói nào');
  assert.ok(iGio > -1, 'run() không bấm giờ');
  assert.ok(iNap < iGio, 'napGoi (loadPackage + import sẵn) phải nằm TRƯỚC khi bấm giờ');
  const iLoad = nap[1].indexOf('loadPackage');
  const iImport = nap[1].indexOf('importlib.import_module');
  assert.ok(iLoad > -1, 'napGoi không gọi loadPackage');
  assert.ok(iImport > -1, 'napGoi không import sẵn thư viện nào');
  assert.ok(iLoad < iImport, 'import sẵn phải đứng SAU loadPackage (loadPackage chỉ bung wheel, chưa import)');
});

test('làm nóng matplotlib bằng pyplot, không phải gói ngoài', () => {
  const src = readFileSync(
    new URL('../../public/static/js/ide.worker.js', import.meta.url),
    'utf8',
  );
  const m = /const LAM_NONG = \{([^}]*)\}/.exec(src);
  assert.ok(m, 'không tìm thấy LAM_NONG');
  assert.match(m[1], /matplotlib:\s*'matplotlib\.pyplot'/);
});

function chayIm(t, onStarted) {
  dungSan();
  globalThis.Worker = class extends WorkerGia {
    postMessage() {}
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const lan = { xong: false };
  lan.p = runInBrowser('print(1)', onStarted);
  lan.p.then(() => (lan.xong = true), () => (lan.xong = true));
  lan.w = WorkerGia.tao[0];
  lan.gui = (data) => lan.w.onmessage({ data });
  lan.troi = async (ms) => {
    t.mock.timers.tick(ms);
    await new Promise((r) => setImmediate(r));
  };
  return lan;
}

test('đồng hồ cắt mã chỉ chạy từ lúc worker báo started, không từ lúc bấm Chạy', async (t) => {
  let goi = 0;
  const lan = chayIm(t, () => (goi += 1));
  await lan.troi(IDE_RUN_TIMEOUT_MS + 5_000);
  assert.equal(lan.xong, false, 'còn đang tải mà đã bị cắt như một vòng lặp');
  lan.gui({ type: 'started', loai: 'run' });
  assert.equal(goi, 1, 'giao diện không được báo để bắt đầu đếm ngược');
  await lan.troi(IDE_RUN_TIMEOUT_MS - 1);
  assert.equal(lan.xong, false);
  await lan.troi(1);
  assert.equal((await lan.p).cutBy, 'timeout');
});

test('tải đứng yên quá trần thì báo tải chậm; còn byte về thì chờ tiếp', async (t) => {
  const lan = chayIm(t);
  await lan.troi(IDE_LOAD_TIMEOUT_MS - 1);
  lan.gui({ type: 'progress', bytes: 1000 });
  await lan.troi(IDE_LOAD_TIMEOUT_MS - 1);
  assert.equal(lan.xong, false, 'byte vẫn về mà đã bỏ');
  await lan.troi(1);
  await assert.rejects(lan.p, (e) => e.taiCham === true);
  assert.equal(lan.w.daTerminate, true);
});

test('ide.worker.js báo started trước khi chạy mã, cho cả Chạy, Xem từng bước và Thử cho hỏng', () => {
  const van = readFileSync(new URL('../../public/static/js/ide.worker.js', import.meta.url), 'utf8');
  for (const [loai, truoc, sau] of [
    ['run', "type: 'progress', xong: true", 'runPythonAsync(BOC_PYTHON)'],
    ['trace', 'runPythonAsync(tracerSrc)', "py.globals.set('__ide_src', code);"],
    ['thu', 'runPythonAsync(thuSrc', "'_pe_thu(__ma, __tuy)'"],
  ]) {
    const i = van.indexOf(`self.postMessage({ type: 'started', loai: '${loai}' });`);
    assert.ok(i > 0, `${loai}: không ai gửi started, đồng hồ cắt mã không bao giờ chạy`);
    assert.ok(van.lastIndexOf(truoc, i) > 0 && van.indexOf(sau, i) > i, `${loai}: started đứng sai chỗ`);
  }
});
