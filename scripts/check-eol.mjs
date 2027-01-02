#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const chiBlob = process.argv.includes('--chi-blob');
const json = process.argv.includes('--json');

let raw;
try {
  raw = execFileSync('git', ['ls-files', '--eol', '-z'], {
    cwd: GOC,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
} catch (e) {
  console.error(`Không chạy được "git ls-files --eol": ${e.message}`);
  process.exit(2);
}

const DONG = /^i\/(\S*)\s+w\/(\S*)\s+attr\/(.*?)\s*\t(.*)$/s;
const tep = [];
for (const ban of raw.split('\0')) {
  if (!ban) continue;
  const m = DONG.exec(ban);
  if (!m) {
    console.error(`Không đọc được dòng: ${JSON.stringify(ban)}`);
    process.exit(2);
  }
  const [, i, w, attr, duong] = m;
  tep.push({ i, w, attr, duong });
}
if (tep.length === 0) {
  console.error('git ls-files trả về 0 tệp: không đo được.');
  process.exit(2);
}

const coCR = (eol) => eol === 'crlf' || eol === 'mixed';
const loi = { khongLuat: [], blobCR: [], diaCR: [] };
let vanBan = 0;
let giuByte = 0;
for (const t of tep) {
  if (t.attr === '') {
    loi.khongLuat.push(t.duong);
    continue;
  }
  const laVanBan = !t.attr.split(/\s+/).includes('-text');
  if (!laVanBan) {
    giuByte++;
    continue;
  }
  vanBan++;
  if (coCR(t.i)) loi.blobCR.push(t.duong);
  if (!chiBlob && coCR(t.w)) loi.diaCR.push(t.duong);
}

const tong = loi.khongLuat.length + loi.blobCR.length + loi.diaCR.length;
if (json) {
  console.log(JSON.stringify({ tep: tep.length, vanBan, giuByte, loi }, null, 2));
  process.exit(tong ? 1 : 0);
}

const inMau = (ten, ds, cach) => {
  if (!ds.length) return;
  console.log(`\n✗ ${ten}: ${ds.length} tệp`);
  for (const d of ds.slice(0, 10)) console.log(`    ${d}`);
  if (ds.length > 10) console.log(`    … và ${ds.length - 10} tệp nữa`);
  console.log(`  Sửa: ${cach}`);
};
inMau(
  'Không có luật xuống dòng trong .gitattributes',
  loi.khongLuat,
  'trả lại dòng `* text=auto eol=lf` ở đầu .gitattributes.',
);
inMau(
  'Tệp văn bản có CR trong blob',
  loi.blobCR,
  '`git add --renormalize <tệp>`; nếu tệp phải giữ từng byte thì khai `-text` có lý do.',
);
inMau(
  'Tệp văn bản có CR trên đĩa (cây làm việc cũ)',
  loi.diaCR,
  'xem docs/git-eol.md mục "Chuyển một cây làm việc cũ"; hoặc chạy với --chi-blob.',
);

console.log(
  `\nXuống dòng: ${tep.length} tệp · ${vanBan} văn bản LF · ${giuByte} giữ nguyên byte (-text) · ${tong} lỗi${chiBlob ? ' (chỉ xét blob)' : ''}`,
);
process.exit(tong ? 1 : 0);
