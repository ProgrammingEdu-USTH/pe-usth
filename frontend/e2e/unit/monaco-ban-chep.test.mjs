import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const goc = fileURLToPath(new URL('../../', import.meta.url));
const doc = (tep) => readFileSync(join(goc, tep), 'utf8');
const ban = JSON.parse(doc('package-lock.json')).packages['node_modules/monaco-editor'].version;
const CAI = join(goc, 'node_modules/monaco-editor/min/vs');
const CHEP = join(goc, `public/monaco/v${ban}/vs`);

const liet = (d) =>
  readdirSync(d, { recursive: true })
    .filter((t) => statSync(join(d, t)).isFile())
    .map((t) => t.replaceAll('\\', '/'));
const noiDung = (p) => readFileSync(p, 'latin1').replaceAll('\r\n', '\n');
const BO_CO_Y = /^(assets\/ts\.worker-|language\/typescript\/|nls\/lang\/)/;

test('web nạp đúng bản Monaco đã khoá, và public/monaco chỉ có bản đó', () => {
  assert.deepEqual(readdirSync(join(goc, 'public/monaco')), [`v${ban}`]);
  const m = /const MONACO_VS_PATH = '([^']+)'/.exec(doc('src/app/ide/IdeClient.tsx'));
  assert.equal(m?.[1], `/monaco/v${ban}/vs`);
});

test('mọi tệp trong bản chép giống hệt bản đã cài', () => {
  const caiCo = new Set(liet(CAI));
  const lech = liet(CHEP).filter(
    (t) => !caiCo.has(t) || noiDung(join(CHEP, t)) !== noiDung(join(CAI, t)),
  );
  assert.deepEqual(lech, []);
});

test('bản chép không thiếu tệp nào ngoài phần cố ý bỏ', () => {
  const co = new Set(liet(CHEP));
  assert.deepEqual(liet(CAI).filter((t) => !co.has(t) && !BO_CO_Y.test(t)), []);
});

test('CSS của Monaco được xin trước, đúng tệp mà Monaco sẽ gắn', () => {
  assert.match(doc('src/app/ide/IdeClient.tsx'), /preload\(`\$\{MONACO_VS_PATH\}\/editor\/editor\.main\.css`, \{ as: 'style' \}\)/);
  assert.ok(liet(CHEP).includes('editor/editor.main.css'));
  assert.match(noiDung(join(CHEP, 'editor/editor.main.js')), /editor\.main\.css"\),c=document\.createElement\("link"\);c\.rel="stylesheet"/);
});
