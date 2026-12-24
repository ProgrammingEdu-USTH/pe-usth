#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const RUNTIME = join(GOC, 'frontend', 'public', 'pyodide', 'v314.0.7');

const chuan = (s) => s.toLowerCase().replace(/_/g, '-');

const lock = JSON.parse(readFileSync(join(RUNTIME, 'pyodide-lock.json'), 'utf8')).packages;
const khoaLock = new Map(Object.keys(lock).map((k) => [chuan(k), k]));

const GOI = JSON.parse(readFileSync(join(GOC, 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'));
const BAI = GOI.lessons ?? GOI;

const khai = new Map();
for (const x of BAI) {
  for (const g of (x.content_json ?? x).step_4?.packages ?? []) {
    if (!khai.has(chuan(g))) khai.set(chuan(g), x.lesson_code);
  }
}

const can = new Set();
const thieuTrongLock = [];
const them = (ten) => {
  const k = khoaLock.get(chuan(ten));
  if (!k) {
    thieuTrongLock.push(ten);
    return;
  }
  if (can.has(chuan(k))) return;
  can.add(chuan(k));
  for (const d of lock[k].depends ?? []) them(d);
};
for (const g of khai.keys()) them(g);

const tren_dia = readdirSync(RUNTIME).filter((f) => f.endsWith('.whl'));
const tenCuaFile = new Map(tren_dia.map((f) => [chuan(f.split('-')[0]), f]));

const loi = [];

for (const [ten, f] of tenCuaFile) {
  if (!can.has(ten)) {
    const kb = Math.round(statSync(join(RUNTIME, f)).size / 1024);
    loi.push(
      `WHEEL KHÔNG AI DÙNG: ${f} (${kb} KB) — không bài nào khai ` +
        `${ten} trong step_4.packages, và nó cũng không là phụ thuộc của gói nào được khai. ` +
        `Xoá nó, hoặc nối một bài vào nó. (Một phép thử gọi loadPackage với indexURL trỏ vào ` +
        `thư mục này SẼ tự thả wheel vào đây — đó là cách 3,5 MB từng lọt vào.)`,
    );
  }
}

for (const ten of can) {
  const k = khoaLock.get(ten);
  const p = lock[k];
  if (!p.file_name || !p.file_name.endsWith('.whl')) continue;
  if (!tren_dia.includes(p.file_name)) {
    loi.push(
      `THIẾU WHEEL: ${p.file_name} — cần cho ${khai.get(ten) ? `bài ${khai.get(ten)}` : 'một phụ thuộc'}, ` +
        `nhưng không có trên đĩa. loadPackage KHÔNG ném: nó lặng lẽ tải từ cdn.jsdelivr.net, ` +
        `nên CI vẫn xanh — còn trong trình duyệt thì CSP connect-src 'self' chặn, tức hỏng cứng.`,
    );
  }
}

for (const ten of thieuTrongLock) {
  loi.push(`KHÔNG CÓ TRONG LOCK: "${ten}" được một bài khai nhưng Pyodide 314 không biết gói này.`);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ khai: [...khai], can: [...can], tren_dia, loi }, null, 2));
} else {
  console.log(
    `Wheel: ${tren_dia.length} trên đĩa · ${khai.size} gói bài khai · ` +
      `${can.size} gói sau khi đóng bao phụ thuộc`,
  );
  console.log(`   bài khai: ${[...khai.keys()].join(', ')}`);
  for (const m of loi) console.error(`LỖI: ${m}`);
  console.log(loi.length ? `\n${loi.length} lỗi` : '\n0 lỗi');
}
process.exitCode = loi.length ? 1 : 0;
