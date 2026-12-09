// Thanh tiến trình lúc tải Python (#11): bảng byte phải khớp tệp thật, mạng yếu thì không tự tải,
// và bộ đếm trong worker đếm đúng mà không đổi header (đổi là `instantiateStreaming` từ chối wasm).
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

import { byteCanTai, mangYeu, tienTrinh } from '../../src/lib/tai-python.ts';

const THU_MUC = new URL('../../public/pyodide/v314.0.7/', import.meta.url);
const co = (ten) => statSync(new URL(ten, THU_MUC)).size;
const lock = JSON.parse(readFileSync(new URL('pyodide-lock.json', THU_MUC), 'utf8')).packages;

function dong(ten, thay = new Set()) {
  if (!thay.has(ten)) {
    thay.add(ten);
    for (const phu of lock[ten].depends) dong(phu, thay);
  }
  return thay;
}

test('bảng byte khớp tệp tự lưu trữ trong public/pyodide', () => {
  const runtime = co('pyodide.asm.wasm') + co('python_stdlib.zip') + co('pyodide-lock.json');
  assert.equal(byteCanTai([]), runtime);
  for (const goi of ['numpy', 'pandas', 'matplotlib', 'tzdata']) {
    const nang = [...dong(goi)].reduce((tong, n) => tong + co(lock[n].file_name), 0);
    assert.equal(byteCanTai([goi]), runtime + nang, goi);
  }
});

test('phần trăm không chạm 100 khi code chưa chạy; dung lượng theo gói', () => {
  assert.deepEqual(tienTrinh(0, []), { phanTram: 0, mb: 6 });
  assert.deepEqual(tienTrinh(1e9, ['pandas']), { phanTram: 99, mb: 14 });
});

test('Save-Data hoặc 2G/3G là mạng yếu; 4G hay không biết thì không', () => {
  assert.equal(mangYeu({ saveData: true, effectiveType: '4g' }), true);
  for (const effectiveType of ['slow-2g', '2g', '3g']) assert.equal(mangYeu({ effectiveType }), true, effectiveType);
  assert.equal(mangYeu({ effectiveType: '4g' }), false);
  assert.equal(mangYeu(undefined), false);
});

test('worker đếm byte của Pyodide, chỉ báo khi được xin, trả nguyên phản hồi gốc', async () => {
  const gui = [];
  let goc;
  const gia = {
    fetch: async () => (goc = new Response(new Uint8Array(100))),
    postMessage: (m) => gui.push(m),
  };
  Object.defineProperty(globalThis, 'self', { value: gia, configurable: true });
  const { dem, demTai } = await import('../../public/static/js/dem-tai.js');
  demTai('/pyodide/');
  const tai = async (url) => {
    const res = await gia.fetch(url);
    assert.equal(res, goc); // phản hồi dựng lại mất `url`, Chrome thôi lưu mã wasm đã biên dịch
    assert.equal((await res.arrayBuffer()).byteLength, 100);
    await new Promise((ok) => setTimeout(ok, 10));
  };

  await tai('/pyodide/a.wasm');
  assert.deepEqual(gui, []);

  dem.bat = true;
  await tai('/pyodide/b.wasm');
  await tai('/static/khac.py');
  assert.deepEqual(gui.at(-1), { type: 'progress', bytes: 200 });
});
