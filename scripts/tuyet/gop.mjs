// Sinh bản tuyết cho TRANG TĨNH (Quán Mây, phòng SQL, máy tính Góc học) từ chính mã của trang React:
//   src/lib/snow/{season,state,engine,typing}.ts + trang-tinh.js -> public/static/tuyet/tuyet.js
//   src/components/snow/snow.css                                 -> public/static/tuyet/tuyet.css
//
// Không để trong static/css: thư mục đó được cache một năm nhờ `?v=` của withAssetVersion, mà trang tĩnh gọi tên trần.
//
//   node scripts/tuyet/gop.mjs           ghi
//   node scripts/tuyet/gop.mjs --check   thoát 1 nếu bản đã ghi lệch nguồn
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8').replaceAll('\r\n', '\n');

/** Gỡ kiểu, bỏ import/export và chú thích: bốn tệp nằm chung một hàm nên không cần nạp nhau. Phần nối ở khối riêng, tên không đụng. */
const plain = (p) =>
  stripTypeScriptTypes(read(p))
    .replace(/^import[^;]*;\n/gm, '')
    .replace(/^export\s+/gm, '')
    .replace(/^[ \t]*\/\*\*?[\s\S]*?\*\/[ \t]*\n/gm, '')
    .replace(/^[ \t]*\/\/.*\n/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

const banner = (from) => `/* SINH bởi scripts/tuyet/gop.mjs từ ${from}. Đừng sửa ở đây: sửa nguồn rồi chạy lại. */\n`;
const parts = ['season', 'state', 'engine', 'typing'].map((n) => plain(`frontend/src/lib/snow/${n}.ts`));
const outputs = {
  'frontend/public/static/tuyet/tuyet.js': `${banner('frontend/src/lib/snow và scripts/tuyet/trang-tinh.js')}(() => {\n${parts.join('\n')}\n{\n${plain('scripts/tuyet/trang-tinh.js')}\n}\n})();\n`,
  'frontend/public/static/tuyet/tuyet.css': banner('frontend/src/components/snow/snow.css') + read('frontend/src/components/snow/snow.css'),
};

let off = 0;
for (const [path, text] of Object.entries(outputs)) {
  if (process.argv.includes('--check')) {
    let now = '';
    try {
      now = read(path);
    } catch {
      /* chưa sinh lần nào: tính là lệch */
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
