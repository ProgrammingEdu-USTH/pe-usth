import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { formatValue } from '../../src/lib/trace.ts';
import { boChuThich } from './_css-rule.mjs';

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const CSS = boChuThich(doc('../../src/components/code-visualizer/CodeVisualizer.module.css'));
const TSX = doc('../../src/components/code-visualizer/CodeVisualizer.tsx')
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
  .replace(/\/\/[^\n]*/g, ' ');

test('.varPre giữ khoảng trắng nguyên vẹn và cuộn ngang thay vì bẻ dòng', () => {
  const i = CSS.indexOf('.varPre {');
  assert.ok(i >= 0, 'không còn rule .varPre — ô giá trị nhiều dòng sẽ gộp cả bảng thành một dòng');
  const than = CSS.slice(i, CSS.indexOf('}', i));
  assert.match(than, /white-space:\s*pre\s*;/, '.varPre phải đặt white-space: pre (không phải pre-wrap: bẻ dòng giữa hàng bảng làm hai hàng dính nhau)');
  assert.match(than, /overflow-x:\s*auto\s*;/, 'bảng rộng hơn khung thì phải cuộn ngang được');
});

test('CodeVisualizer gắn .varPre đúng khi giá trị có xuống dòng', () => {
  assert.match(
    TSX,
    /text\.includes\('\\n'\)\s*\?\s*styles\.varPre\s*:\s*''/,
    'ô giá trị phải thêm lớp varPre khi `text` có ký tự xuống dòng',
  );
});

test('formatValue giữ nguyên xuống dòng và khoảng trắng của một giá trị opaque (bảng pandas, mảng numpy)', () => {
  const bang = '  store  amount\n0     A      10\n1     A      20\n2     B      40';
  assert.equal(formatValue({ t: 'opaque', cls: 'DataFrame', r: bang }), bang);
  const mang = 'array([[1, 2, 3],\n       [4, 5, 6]])';
  assert.equal(formatValue({ t: 'opaque', cls: 'ndarray', r: mang }), mang);
});
