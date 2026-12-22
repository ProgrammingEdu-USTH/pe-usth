// Vì sao có file này: hạn chờ tải Python của Ô CHẠY TRONG BÀI từng là 60 giây tính từ lúc bắt đầu, không nhìn xem
// byte còn về hay không. Cả lớp mở bài cùng lúc trên một Wi-Fi thì mỗi máy phải kéo ~6 MB; quá 60 giây là worker bị
// giết giữa chừng, lượt sau tải lại từ đầu và lại bị giết. /ide đã sửa ngày 09/12/2026, chỗ này thì sót.
//
// Chạy đúng mã của PyodideRunner với đồng hồ giả và worker giả, không đọc chữ trong nguồn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import ts from 'typescript';

const THU_MUC = new URL('../../src/components/python-studio/runner/', import.meta.url);
const TAI_PYTHON = new URL('../../src/lib/tai-python.ts', import.meta.url).href;

/** Node tự bỏ kiểu được nhưng không hiểu bí danh `@/` và `constructor(private …)`, nên dịch rồi nạp qua data URL. */
async function napRunner() {
  const { outputText } = ts.transpileModule(readFileSync(new URL('pyodide-runner.ts', THU_MUC), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const ma = outputText
    .replace("'@/lib/tai-python'", `'${TAI_PYTHON}'`)
    .replace("'./types'", `'${new URL('types.ts', THU_MUC).href}'`);
  return (await import(`data:text/javascript;base64,${Buffer.from(ma).toString('base64')}`)).PyodideRunner;
}
const PyodideRunner = await napRunner();

function dungSan(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const worker = [];
  globalThis.Worker = class {
    song = true;
    constructor() { worker.push(this); }
    nhan = [];
    postMessage(m) { this.nhan.push(m); }
    terminate() { this.song = false; }
  };
  t.after(() => { delete globalThis.Worker; });
  const cho = (giay) => t.mock.timers.tick(giay * 1000);
  /** `giay` giây tải, mỗi 5 giây về thêm 200 KB. */
  const taiCham = (w, giay) => {
    for (let s = 5; s <= giay; s += 5) {
      cho(5);
      w.onmessage({ data: { type: 'progress', bytes: (w.byte = (w.byte ?? 0) + 200_000) } });
    }
  };
  return { worker, cho, taiCham };
}
const YEU_CAU = { code: 'x=1', tests: [], forbid: [], files: [], stdin: [], packages: [] };

test('mạng chậm mà byte vẫn về: tải quá 60 giây không bị giết, và bấm Chạy dùng tiếp đúng worker đó', async (t) => {
  const { worker, taiCham } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm();
  taiCham(worker[0], 150);
  assert.equal(worker[0].song, true, 'worker nạp sẵn bị giết trong lúc vẫn đang tải');
  const kq = r.run(YEU_CAU);
  taiCham(worker[0], 150);
  assert.equal(worker.length, 1, 'đã dựng worker mới, tức tải lại từ đầu');
  worker[0].onmessage({ data: { type: 'ready' } });
  worker[0].onmessage({ data: { type: 'result', tests: [], output: '1', error: '', duration: 1, version: '3.14' } });
  assert.equal((await kq).output, '1');
});

test('mạng đứng hẳn 60 giây thì vẫn cắt và nói là do mạng', async (t) => {
  const { worker, cho, taiCham } = dungSan(t);
  const kq = new PyodideRunner().run(YEU_CAU);
  taiCham(worker[0], 30);
  // Worker còn gửi tín hiệu nhưng không thêm byte nào: đó không phải là đang tải.
  for (let s = 0; s < 60; s += 10) {
    cho(10);
    worker[0].onmessage?.({ data: { type: 'progress', bytes: worker[0].byte } });
  }
  assert.equal(worker[0].song, false);
  assert.match((await kq).error, /Tải Python quá lâu/);
});

test('mã đã chạy thì tín hiệu tải không nới hạn 5 giây: vòng lặp vô hạn vẫn bị cắt', async (t) => {
  const { worker, cho } = dungSan(t);
  const kq = new PyodideRunner().run(YEU_CAU);
  worker[0].onmessage({ data: { type: 'ready' } });
  cho(4);
  worker[0].onmessage({ data: { type: 'progress', bytes: 9e6 } });
  cho(1);
  assert.equal(worker[0].song, false);
  assert.match((await kq).error, /vượt giới hạn 5 giây/);
});

test('nội dung bài về trong lúc Python còn nạp: worker rỗi là tải thư viện của bài ngay, không đợi bấm Chạy', async (t) => {
  const { worker } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm([]);
  r.prewarm(['pandas']);
  assert.equal(worker[0].nhan.length, 1, 'gửi sớm thì lượt idle đầu bị đọc nhầm là đã xong thư viện');
  worker[0].onmessage({ data: { type: 'idle' } });
  assert.deepEqual(worker[0].nhan.map((m) => [m.type, m.packages]), [['warmup', []], ['warmup', ['pandas']]]);
  worker[0].onmessage({ data: { type: 'idle' } });
  assert.equal(worker[0].nhan.length, 2, 'đã tải rồi mà còn nhờ tải lại');
  const trangThai = [];
  r.run({ ...YEU_CAU, packages: ['pandas'] }, (s) => trangThai.push(s));
  assert.equal(worker.length, 1);
  assert.deepEqual(trangThai, ['Đang chạy và kiểm tra…']);
});

test('bấm Chạy giữa lúc đang tải thư viện: dùng tiếp worker đó, hạn 5 giây chỉ tính từ lúc mã chạy', async (t) => {
  const { worker, cho } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm([]);
  r.prewarm(['pandas']);
  worker[0].onmessage({ data: { type: 'idle' } });
  const kq = r.run({ ...YEU_CAU, packages: ['pandas'] });
  cho(20);
  worker[0].onmessage({ data: { type: 'idle' } });
  cho(20);
  assert.equal(worker[0].song, true, 'bị cắt trong lúc còn import thư viện');
  worker[0].onmessage({ data: { type: 'ready' } });
  worker[0].onmessage({ data: { type: 'result', tests: [], output: '1', error: '', duration: 1, version: '3.14' } });
  assert.equal((await kq).output, '1');
});

const xong = (w, them = {}) => {
  w.onmessage({ data: { type: 'ready' } });
  w.onmessage({ data: { type: 'result', tests: [], output: '1', error: '', duration: 1, version: '3.14', ...them } });
  w.onmessage?.({ data: { type: 'idle' } });
};

test('tải sẵn thư viện mà rớt mạng: bỏ worker đó, lần Chạy sau dựng worker mới rồi giữ lại dùng tiếp', async (t) => {
  const { worker } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm(['pandas']);
  worker[0].onmessage({ data: { type: 'result', tests: [], output: '', error: 'chưa tải được thư viện pandas', boWorker: true } });
  assert.equal(worker[0].song, false, 'giữ worker có pandas dở dang thì lần Chạy nào cũng No module named pandas');
  const yeuCau = { ...YEU_CAU, packages: ['pandas'] };
  const lan1 = r.run(yeuCau);
  xong(worker[1]);
  assert.equal((await lan1).output, '1');
  const lan2 = r.run(yeuCau);
  assert.equal(worker.length, 2, 'một lần rớt mạng làm mọi lần Chạy sau khởi động lại Python từ đầu');
  xong(worker[1]);
  assert.equal((await lan2).output, '1');
});

test('rớt mạng lúc tải thư viện SAU khi bấm Chạy: báo lỗi rồi bỏ worker, bấm lại là tải lại', async (t) => {
  const { worker } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm([]);
  worker[0].onmessage({ data: { type: 'idle' } });
  const kq = r.run({ ...YEU_CAU, packages: ['pandas'] });
  worker[0].onmessage({ data: { type: 'loading', packages: ['pandas'] } });
  worker[0].onmessage({ data: { type: 'result', tests: [], output: '', error: 'chưa tải được thư viện pandas', version: '', boWorker: true } });
  assert.match((await kq).error, /chưa tải được thư viện/);
  assert.equal(worker[0].song, false);
  r.run({ ...YEU_CAU, packages: ['pandas'] });
  assert.equal(worker.length, 2);
});

test('bài có file dữ liệu: tải file chậm không bị tính vào 5 giây, vòng lặp vô hạn vẫn bị cắt', async (t) => {
  const { worker, cho } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm([]);
  worker[0].onmessage({ data: { type: 'idle' } });
  const kq = r.run({ ...YEU_CAU, dataFiles: ['don_hang.csv'] });
  cho(20);
  assert.equal(worker[0].song, true, 'mạng chậm bị báo nhầm là vòng lặp vô hạn');
  worker[0].onmessage({ data: { type: 'ready' } });
  cho(5);
  assert.match((await kq).error, /vượt giới hạn 5 giây/);
});

test('bấm Chạy đúng lúc lượt nạp sẵn sắp xong: tin muộn của lượt đó không được tính cho lượt Chạy', async (t) => {
  const { worker, cho } = dungSan(t);
  const r = new PyodideRunner();
  r.prewarm(['pandas']);
  const kq = r.run({ ...YEU_CAU, packages: ['pandas'], dataFiles: ['don_hang.csv'] });
  const [nap, chay] = worker[0].nhan.map((m) => m.viec);
  worker[0].onmessage({ data: { type: 'ready', viec: nap } });
  worker[0].onmessage({ data: { type: 'result', viec: nap, error: 'lỗi của lượt nạp sẵn' } });
  cho(20); // còn đang tải file dữ liệu
  assert.equal(worker[0].song, true, 'ready của lượt nạp sẵn bấm giờ 5 giây hộ, hoặc lỗi của nó thành kết quả');
  worker[0].onmessage({ data: { type: 'ready', viec: chay } });
  worker[0].onmessage({ data: { type: 'result', viec: chay, tests: [], output: '1', error: '', duration: 1, version: '3.14' } });
  assert.equal((await kq).output, '1');
});

test('worker nhờ được gói nào thì bộ chấm phải biết thử import gói đó', () => {
  const doc = (ten) => readFileSync(new URL(`../../public/static/js/${ten}`, import.meta.url), 'utf8');
  const goi = [...doc('studio-lesson.worker.js').match(/^const PACKAGES = \{(.*)\};$/m)[1].matchAll(/(\w+): '/g)].map((m) => m[1]);
  const thu = doc('studio-harness.py').match(/^_PRELOAD = \{[\s\S]*?\)\}$/m)[0];
  assert.ok(goi.length >= 4, `chỉ đọc được ${goi}`);
  assert.deepEqual(goi.filter((ten) => !thu.includes(`'${ten}': (`)), [], 'gói này rớt mạng vẫn bị coi là đã tải');
});

test('worker thật: thư viện tải hỏng thì báo bỏ worker, không đánh dấu là đã có', async (t) => {
  const nguon = readFileSync(new URL('../../public/static/js/studio-lesson.worker.js', import.meta.url), 'utf8')
    .replace("import { dem, demTai } from './dem-tai.js';", 'const dem = {}; const demTai = () => {};')
    .replace("import(PYODIDE_DIR + 'pyodide.mjs')", 'globalThis.pyodideGia');
  let rot = true;
  const ham = { // thứ `py.globals.get` trả về trong Pyodide
    _studio_preload: () => JSON.stringify(rot ? ["pandas: No module named 'numpy'"] : []),
    _studio_main: () => JSON.stringify({ tests: [], output: 'ok', error: '', version: '3.14' }),
  };
  const tin = [];
  const cu = { self: globalThis.self, fetch: globalThis.fetch };
  globalThis.self = { postMessage: (m) => tin.push(m) };
  globalThis.fetch = async (u) => new Response('', { status: String(u).endsWith('.csv') ? 503 : 200 });
  globalThis.pyodideGia = {
    loadPyodide: async () => ({
      runPythonAsync: async () => {},
      loadPackage: async () => {}, // rớt mạng mà vẫn không ném, đúng nếp của Pyodide
      globals: { get: (ten) => Object.assign((...a) => ham[ten](...a), { destroy() {} }) },
      pyodide_py: { code: { find_imports: () => ({ toJs: () => ['pandas'], destroy() {} }) } },
    }),
  };
  t.after(() => { Object.assign(globalThis, cu); delete globalThis.pyodideGia; });
  await import(`data:text/javascript;base64,${Buffer.from(nguon).toString('base64')}`);
  const goi = async (data) => { tin.length = 0; await globalThis.self.onmessage({ data }); return tin.at(-1); };

  const nap = await goi({ type: 'warmup', packages: ['pandas'], viec: 7 });
  assert.match(nap.error, /chưa tải được thư viện pandas/, 'nạp sẵn hỏng mà vẫn báo rảnh');
  assert.equal(nap.viec, 7, 'không trả kèm số thì React không biết tin này của lượt nào');
  const chay = await goi({ ...YEU_CAU, packages: ['pandas'] });
  assert.equal(chay.boWorker, true);
  assert.match(chay.error, /chưa tải được thư viện pandas/);
  rot = false;
  await goi({ ...YEU_CAU, packages: ['pandas'], viec: 8 });
  assert.deepEqual(tin.map((m) => [m.type, m.viec]), [['loading', 8], ['ready', 8], ['result', 8], ['idle', 8]]);
  assert.equal(tin[2].output, 'ok');
  const csv = await goi({ ...YEU_CAU, dataFiles: ['don_hang.csv'], viec: 9 });
  assert.deepEqual([csv.boWorker, /don_hang\.csv/.test(csv.error)], [false, true], 'CSV hỏng mà bắt khởi động lại Python');
  // Thẻ mở từ trước lúc deploy không biết `viec`: lượt Chạy đã tới thì lượt nạp sẵn phải tự im, chỉ được báo rảnh.
  tin.length = 0;
  await Promise.all([{ type: 'warmup', packages: [], viec: 10 }, { ...YEU_CAU, viec: 11 }].map((data) => globalThis.self.onmessage({ data })));
  assert.deepEqual(tin.filter((m) => m.viec === 10).map((m) => m.type), ['idle']);
});
