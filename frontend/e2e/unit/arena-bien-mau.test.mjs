import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = (ten) =>
  readFileSync(new URL(`../../public/goc-hoc/may-tinh/arena/${ten}`, import.meta.url), 'utf8')
    .replace(/\r/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const CSS = `${doc('arena-base.css')}\n${doc('arena.css')}`;

const KHAI_BAO = /--[a-z0-9-]+\s*:[^;{}]*(?=[;}]|\n)/g;

test('màu cứng chỉ nằm ở chỗ khai báo biến', () => {
  const dung = CSS.replace(KHAI_BAO, '').replace(/var\(--ar-backdrop,rgba\([^)]*\)\)/, '');
  const MAU_CUNG = /#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\(\s*\d[^)]*\)|(?<![\w-])(?:white|black)(?![\w-])/g;
  assert.deepEqual(dung.match(MAU_CUNG), null);
  assert.equal('a{color:white;b:black;c:hsla(0,0%,0%,.5);d:#fff;e:rgb(1,2,3)}'.match(MAU_CUNG).length, 5);
  assert.equal('a{white-space:pre;--ar-black-rgb:0,0,0;c:rgba(var(--ar-black-rgb),.5)}'.replace(KHAI_BAO, '').match(MAU_CUNG), null);
});

test('mọi biến được dùng đều được khai trong hai tệp của Đấu trường', () => {
  const khai = new Set([...CSS.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const dung = [...CSS.matchAll(/var\(\s*(--[a-z0-9-]+)\s*(,?)/g)];
  assert.ok(dung.length > 150, `chỉ thấy ${dung.length} lời gọi var()`);
  const thieu = dung.filter(([, ten, duPhong]) => !duPhong && !khai.has(ten)).map(([, ten]) => ten);
  assert.deepEqual([...new Set(thieu)], []);
});
