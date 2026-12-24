#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const apply = process.argv.includes('--apply');
const git = (...a) =>
  execFileSync('git', a, { cwd: GOC, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const trangThai = () =>
  git('status', '--porcelain', '-z').split('\0').filter(Boolean).sort();

const blobCua = new Map();
for (const ban of git('ls-files', '-s', '-z').split('\0')) {
  const m = /^\d+ ([0-9a-f]+) \d\t(.*)$/s.exec(ban);
  if (m) blobCua.set(m[2], m[1]);
}
const bamBlob = (buf) =>
  createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const boCR = (buf) => Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');

const DONG = /^i\/(\S*)\s+w\/(\S*)\s+attr\/(.*?)\s*\t(.*)$/s;
const vanBan = [];
const giuByte = [];
let giuByteSuaThat = 0;
for (const ban of git('ls-files', '--eol', '-z').split('\0')) {
  if (!ban) continue;
  const m = DONG.exec(ban);
  if (!m) throw new Error(`Không đọc được dòng: ${JSON.stringify(ban)}`);
  const [, i, w, attr, duong] = m;
  if (i !== 'lf' && i !== 'none') continue;
  if (w !== 'crlf' && w !== 'mixed') continue;
  if (attr.split(/\s+/).includes('-text')) {
    if (bamBlob(boCR(readFileSync(join(GOC, duong)))) === blobCua.get(duong)) giuByte.push(duong);
    else giuByteSuaThat++;
  } else {
    vanBan.push(duong);
  }
}
const canDoi = [...vanBan, ...giuByte];

console.log(
  `${vanBan.length} tệp văn bản và ${giuByte.length} tệp giữ-byte còn CR trên đĩa` +
    (giuByteSuaThat ? `; ${giuByteSuaThat} tệp giữ-byte có sửa thật, để nguyên.` : '.'),
);
if (!apply) {
  for (const d of canDoi.slice(0, 10)) console.log(`    ${d}`);
  if (canDoi.length > 10) console.log(`    … và ${canDoi.length - 10} tệp nữa`);
  console.log('Chạy thử: không ghi gì. Thêm --apply để đổi.');
  process.exit(0);
}

const vonChiViCR = new Set(giuByte);
const truoc = trangThai().filter((d) => !vonChiViCR.has(d.slice(3)));

for (const d of canDoi) writeFileSync(join(GOC, d), boCR(readFileSync(join(GOC, d))));

const sach = canDoi.filter((d) => {
  try {
    git('diff', '--quiet', '--', d);
    return true;
  } catch {
    return false;
  }
});
for (let k = 0; k < sach.length; k += 200) git('add', '-f', '--', ...sach.slice(k, k + 200));
console.log(
  `Đã đổi ${canDoi.length} tệp; làm mới index cho ${sach.length} tệp không có thay đổi thật, ` +
    `${canDoi.length - sach.length} tệp đang sửa dở để nguyên.`,
);

const sau = trangThai();
const conLai = git('ls-files', '--eol')
  .split('\n')
  .filter((l) => /^i\/(lf|none)\s+w\/(crlf|mixed)\s/.test(l) && !/attr\/-text/.test(l));
console.log(`Còn ${conLai.length} tệp văn bản có CR trên đĩa.`);

if (truoc.join('\n') !== sau.join('\n')) {
  const a = new Set(truoc);
  const b = new Set(sau);
  console.error('✗ `git status` ĐỔI sau khi chuyển — xem lại trước khi làm gì tiếp:');
  for (const d of truoc) if (!b.has(d)) console.error(`  mất:  ${d}`);
  for (const d of sau) if (!a.has(d)) console.error(`  thêm: ${d}`);
  process.exit(1);
}
console.log(`✓ \`git status\` giữ nguyên ${sau.length} mục: không thay đổi chưa commit nào bị mất hay thêm.`);
process.exit(conLai.length ? 1 : 0);
