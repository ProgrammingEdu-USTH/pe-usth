/**
 * GÕ MÃ TRÊN ĐIỆN THOẠI (22/12/2026): thụt dòng tự động, hàng phím ký hiệu, và ô gõ thường thay cho Monaco.
 *
 * Bàn phím điện thoại không có phím Tab. Trước bản này, thân một `if` là bốn dấu cách gõ tay ở từng dòng, và /ide bắt
 * chờ Monaco (thư viện tự ghi là không hỗ trợ trình duyệt di động).
 *
 * Chạy: cd frontend && npm run test:unit
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { backspaceSize, indentAfter } from '../../src/lib/code-typing.ts';
import { moiRule } from './_css-rule.mjs';

const GOC = fileURLToPath(new URL('../../', import.meta.url));
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');

test('xuống dòng: mở khối thì thụt vào, rời khối thì lùi ra, còn lại giữ nguyên bậc', () => {
  for (const [truoc, thut] of [
    ['x = 1', 0],
    ['if x > 0:', 4],
    ['if x > 0:   ', 4],
    ['if x % 2 == 0:  # số chẵn', 4], // chú thích cuối dòng vẫn là mở khối
    ['# lưu ý:', 0], // cả dòng là chú thích thì không
    ['for i in range(3):\n    print(i)', 4],
    ['for i in range(3):\n    if i:', 8],
    ['def f(n):\n    return n', 0],
    ['while True:\n    if x:\n        break', 4],
    ['return', 0], // đang ở mép trái thì không lùi được nữa
    ['def f():\n    returned = 1', 4], // `returned` không phải `return`
    ['d = {"a": 1}', 0],
    ['', 0],
  ]) {
    assert.equal(indentAfter(truoc), ' '.repeat(thut), JSON.stringify(truoc));
  }
});

test('Backspace: ngay sau phần thụt thì xoá về bậc trước, giữa chữ thì xoá đúng một ký tự', () => {
  for (const [truoc, xoa] of [
    ['if x:\n    ', 4],
    ['if x:\n        ', 4],
    ['if x:\n      ', 2], // lệch bậc thì về bậc gần nhất
    ['if x:\n    a', 1],
    ['a    ', 1], // dấu cách cuối dòng có chữ không phải phần thụt
    ['if x:\n', 1], // đầu dòng: nối với dòng trên như thường
    ['', 1],
  ]) {
    assert.equal(backspaceSize(truoc), xoa, JSON.stringify(truoc));
  }
});

test('/ide trên màn cảm ứng: dùng ô gõ thường và KHÔNG dựng Monaco', () => {
  const ide = doc('src/app/ide/IdeClient.tsx');
  assert.match(ide, /const TOUCH = '\(pointer: coarse\)';/, 'chọn theo con trỏ chính là ngón tay');
  const re = /\) : touch \? \(\s*<CodeField [^>]*label="Mã Python" \/>\s*\) : hydrated && \([^\n]*\n\s*<Editor/;
  assert.match(ide, re, '<Editor> phải nằm ở nhánh KHÔNG cảm ứng: dựng nó là tải Monaco');
  assert.match(ide, /const editorReady = editorMounted \|\| \(hydrated && touch\);/, 'nút Chạy không được chờ một Monaco sẽ không bao giờ tới');
});

test('bài tập trong bài học và /ide dùng chung một cách gõ; phím ký hiệu chỉ hiện trên màn cảm ứng', () => {
  const baiTap = doc('src/components/lesson-chrome/exercises/SandboxEditor.tsx');
  assert.match(baiTap, /useCodeTyping\(codeRef\)/);
  assert.match(baiTap, /<CodeKeys target=\{codeRef\}/);
  const field = doc('src/components/code-input/CodeField.tsx');
  assert.match(field, /useCodeTyping\(fieldRef\)/);
  assert.match(field, /<CodeKeys target=\{fieldRef\} \/>/);
  // Bấm phím ký hiệu mà ô mã mất tiêu điểm thì bàn phím ảo sập xuống sau mỗi lần bấm.
  assert.match(doc('src/components/code-input/CodeKeys.tsx'), /onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/);
  const luat = moiRule(doc('src/components/code-input/code-input.module.css'));
  assert.match(luat.find((r) => r.media === null && r.sels.includes('.keys')).than, /display: none;/);
  assert.match(luat.find((r) => r.media?.includes('pointer: coarse') && r.sels.includes('.keys')).than, /display: grid;/);
});
