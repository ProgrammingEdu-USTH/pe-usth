#!/usr/bin/env node
import { run } from 'node:test';
import { glob } from 'node:fs/promises';
import { basename } from 'node:path';
import process from 'node:process';

const GOC = new URL('../frontend/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const JSON_RA = process.argv.includes('--json');

const files = [];
for await (const f of glob('e2e/unit/*.test.mjs', { cwd: GOC })) files.push(GOC + f);
files.sort();

if (files.length < 20) {
  console.error(`LỖI: chỉ tìm thấy ${files.length} tệp test trong ${GOC}e2e/unit/ — phép duyệt trượt.`);
  process.exit(1);
}

const dat = new Map();
const truot = [];
const s = run({ files, concurrency: true });
s.on('test:pass', (d) => {
  if (!d.file) return;
  const t = basename(d.file, '.test.mjs');
  dat.set(t, (dat.get(t) || 0) + 1);
});
s.on('test:fail', (d) => {
  truot.push(`${d.file ? basename(d.file, '.test.mjs') : '?'}: ${d.name}`);
});
await new Promise((ok, loi) => { s.on('end', ok); s.on('error', loi); s.resume(); });

const muc = [...dat].sort(([a], [b]) => a.localeCompare(b));
const tong = muc.reduce((n, [, c]) => n + c, 0);

if (JSON_RA) {
  console.log(JSON.stringify({ tong, soTep: files.length, truot: truot.length, muc: Object.fromEntries(muc) }));
} else {
  let dong = '';
  const ra = [];
  for (const [t, c] of muc) {
    const moi = dong ? `${dong} · ${t} ${c}` : `${t} ${c}`;
    if (moi.length > 96) { ra.push(`${dong} ·`); dong = `${t} ${c}`; } else dong = moi;
  }
  ra.push(`${dong} = ${tong}.`);
  console.log(ra.join('\n'));
  console.log(`\n${files.length} tệp · ${tong} ca đạt · ${truot.length} trượt`);
  for (const t of truot) console.log(`  TRƯỢT: ${t}`);
}
process.exitCode = truot.length ? 1 : 0;
