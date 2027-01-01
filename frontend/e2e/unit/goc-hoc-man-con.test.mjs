import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(HERE, '..', '..', 'src', 'components', 'goc-hoc', 'scene.css'), 'utf8')
  .replace(/\r/g, '').replace(/\/\*[\s\S]*?\*\//g, '');

test('scene.css KHÔNG có lưới một cột `1fr` trần — phải là minmax(0,1fr)', () => {
  const tran = [...CSS.matchAll(/([.#][\w.#-]+)\{[^}]*grid-template-columns:\s*1fr\s*[;}]/g)].map((m) => m[1]);
  assert.deepEqual(tran, [],
    `lưới 1fr trần ở: ${tran.join(', ')} — 1fr = minmax(auto,1fr), cột không co dưới min-content và `
      + 'overflow:hidden của thẻ sẽ CẮT nội dung (đo: màn học cũ ở 390px cắt 6 phần tử).');
});
