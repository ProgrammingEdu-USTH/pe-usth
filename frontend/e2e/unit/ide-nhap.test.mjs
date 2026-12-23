/**
 * `input()` ở /ide: chương trình dừng ở câu hỏi chưa có trả lời, trang hiện ô để gõ, rồi chạy lại với các câu đã gõ.
 *
 * Chạy đúng BOC_PYTHON mà ide.worker.js gửi cho Python, bằng Pyodide THẬT của trang. Trước 23/12/2026 input() ở /ide luôn báo
 * EOFError, mà "Tên của bạn là gì?" là chương trình thứ hai của mọi người mới học.
 *
 * ABLATE 23/12/2026: bỏ hạt ngẫu nhiên, bỏ hiện lại chữ đã gõ, bỏ settrace, bỏ fsync, bỏ nhánh hết câu trả lời: mỗi phép đỏ 1 tới 3 ca.
 */
import assert from 'node:assert/strict';
import { test, before } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BOC_PYTHON } from '../../public/static/js/ide-boc.js';

let py;
let out = '';
let err = '';
before(async () => {
  const goc = fileURLToPath(new URL('../../public/pyodide/v314.0.7/', import.meta.url));
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  py = await loadPyodide({ indexURL: goc, stdout: (d) => { out += `${d}\n`; }, stderr: (d) => { err += `${d}\n`; } });
});

async function chay(ma, nhap) {
  out = '';
  err = '';
  py.globals.set('__ide_src', ma);
  py.globals.set('__ide_nhap_json', JSON.stringify(nhap));
  await py.runPythonAsync(BOC_PYTHON);
  return { out, err, cho: Boolean(py.runPython('_ide["cho"]')), ma: py.runPython('import sys; sys.__ide_exit') };
}
const go = (...dong) => ({ dong, hat: 7, het: false });

test('dừng ở câu hỏi đầu tiên, gõ rồi thì chạy tiếp và hiện lại chữ vừa gõ', async () => {
  const ma = 'ten = input("Tên: ")\ntuoi = int(input("Tuổi: "))\nprint(ten, tuoi + 1)\n';
  const mot = await chay(ma, go());
  assert.deepEqual([mot.cho, mot.out, mot.err], [true, 'Tên: \n', '']);
  const hai = await chay(ma, go('Hoa'));
  assert.deepEqual([hai.cho, hai.out, hai.err], [true, 'Tên: Hoa\nTuổi: \n', '']);
  const ba = await chay(ma, go('Hoa', '19'));
  assert.deepEqual([ba.cho, ba.out, ba.err, ba.ma], [false, 'Tên: Hoa\nTuổi: 19\nHoa 20\n', '', 0]);
});

test('`except:` trần quanh input() không biến câu hỏi thành vòng lặp vô hạn', async () => {
  for (const ma of [
    'while True:\n    try:\n        n = int(input("Số: "))\n        break\n    except:\n        print("Nhập lại")\nprint(n)\n',
    'def hoi():\n    while True:\n        try:\n            return int(input("Số: "))\n        except:\n            pass\nprint(hoi())\n',
  ]) {
    const mot = await chay(ma, go());
    assert.deepEqual([mot.cho, mot.err], [true, ''], ma);
    assert.ok(!mot.out.includes('Nhập lại'), 'chưa gõ gì thì chưa có gì để chê');
    const hai = await chay(ma, go('abc'));
    assert.ok(hai.cho, 'gõ sai thì chương trình hỏi lại, và lại chờ');
    const ba = await chay(ma, go('abc', '5'));
    assert.deepEqual([ba.cho, ba.out.trimEnd().split('\n').at(-1)], [false, '5']);
  }
  // Sau một lượt chờ, lượt chạy khác không còn bị móc theo dõi dòng.
  assert.equal(py.runPython('import sys; sys.gettrace() is None'), true);
});

test('trò đoán số giữ nguyên số bí mật giữa các lần gõ', async () => {
  const ma = 'import random\nso = random.randint(1, 1000)\nprint("bí mật", so)\nwhile int(input("Đoán: ")) != so:\n    print("sai")\nprint("đúng")\n';
  const so = (await chay(ma, go())).out.match(/bí mật (\d+)/)[1];
  assert.equal((await chay(ma, go('0'))).out.match(/bí mật (\d+)/)[1], so);
  assert.match((await chay(ma, go('0', so))).out, /đúng\n$/);
});

test('chọn không gõ nữa thì input() báo EOFError như CPython, và chương trình tự bắt được', async () => {
  const doc = 'tong = 0\nwhile True:\n    try:\n        tong += int(input())\n    except EOFError:\n        break\nprint(tong)\n';
  assert.equal((await chay(doc, { ...go('2', '3'), het: true })).out, '2\n3\n5\n');
  const trut = await chay('input()\n', { ...go(), het: true });
  assert.match(trut.err, /EOFError: EOF when reading a line/);
  assert.match(trut.err, /còn hỏi mà không còn gì để đọc/);
  assert.equal(trut.ma, 1);
});

test('bên gọi không gửi `nhap` thì giữ luật cũ: EOFError kèm câu chỉ cách gán sẵn', async () => {
  const kq = await chay('ten = input("Tên: ")\n', { dong: [], hat: null, het: true });
  assert.equal(kq.cho, false);
  assert.match(kq.err, /Gán sẵn giá trị để thử/);
});

test('dòng cuối không xuống dòng vẫn hiện, và không rơi sang lần chạy sau', async () => {
  const nhap = { dong: [], hat: 1, het: false };
  assert.equal((await chay('for i in range(3):\n    print(i, end=" ")\n', nhap)).out, '0 1 2 \n');
  assert.equal((await chay('print("b")\n', nhap)).out, 'b\n');
});
