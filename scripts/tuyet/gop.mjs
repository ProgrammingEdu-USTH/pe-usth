import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8').replaceAll('\r\n', '\n');

const plain = (p) =>
  stripTypeScriptTypes(read(p))
    .replace(/^import[^;]*;\n/gm, '')
    .replace(/^export\s+/gm, '')
    .replace(/^[ \t]*\/\*\*?[\s\S]*?\*\/[ \t]*\n/gm, '')
    .replace(/^[ \t]*\/\/.*\n/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

const parts = ['season', 'state', 'engine', 'typing'].map((n) => plain(`frontend/src/lib/snow/${n}.ts`));
const outputs = {
  'frontend/public/static/tuyet/tuyet.js': `(() => {\n${parts.join('\n')}\n{\n${plain('scripts/tuyet/trang-tinh.js')}\n}\n})();\n`,
  'frontend/public/static/tuyet/tuyet.css': read('frontend/src/components/snow/snow.css'),
};

let off = 0;
for (const [path, text] of Object.entries(outputs)) {
  if (process.argv.includes('--check')) {
    let now = '';
    try {
      now = read(path);
    } catch {
    }
    if (now !== text) {
      off += 1;
      console.error(`LỆCH ${path}: chạy node scripts/tuyet/gop.mjs`);
    }
  } else {
    writeFileSync(new URL(path, root), text);
    console.log(`${fileURLToPath(new URL(path, root))} ${Buffer.byteLength(text)} byte`);
  }
}
process.exit(off ? 1 : 0);
