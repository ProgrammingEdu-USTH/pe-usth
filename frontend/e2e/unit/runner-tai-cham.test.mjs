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
    postMessage() {}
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
