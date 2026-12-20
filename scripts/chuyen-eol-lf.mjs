#!/usr/bin/env node
/**
 * CHUYỂN MỘT CÂY LÀM VIỆC CŨ SANG LF (T-02) — không mất thay đổi chưa commit.
 *
 * Sau khi .gitattributes ép `eol=lf`, một cây đã checkout bằng core.autocrlf=true
 * vẫn giữ tệp CRLF trên đĩa: git chỉ ghi lại tệp khi nó đổi. Các cách "hiển nhiên"
 * đều hỏng (BAY-DA-GAP.md, bẫy #363): `git reset --hard` không ghi vì git thấy cây
 * sạch, `checkout-index -a -f` cũng không, còn `git rm --cached -r . && git reset
 * --hard` thì XOÁ thay đổi chưa commit.
 *
 * Script này đổi CRLF -> LF TẠI CHỖ ở tệp có blob LF (`i/lf`) mà đĩa còn CR:
 *   - tệp văn bản: đổi luôn. Tệp chưa sửa thì ra trùng blob; tệp đang sửa dở thì
 *     giữ nguyên phần sửa, chỉ bỏ CR;
 *   - tệp `-text` (vendor, bản chép Giao_Trinh_PE): CHỈ đổi khi bản đổi xong trùng
 *     từng byte với blob. Không trùng tức là có người sửa thật: để nguyên.
 *     Nhánh này cần vì trước T-02 các tệp này được checkout qua autocrlf; khi
 *     chúng thành `-text`, bản CRLF trên đĩa hiện ra như một thay đổi thật.
 * Tệp có CR ngay trong blob (`i/crlf`, `i/mixed`) không đụng tới.
 *
 * Đổi xong, git vẫn báo " M" cho tệp vừa đổi dù `git diff` rỗng, và
 * `update-index --refresh` chỉ in "needs update" (tái hiện được trên repo hai
 * commit). Cách làm sạch: `git add` lại CHÍNH tệp đó, CHỈ khi nội dung khớp index
 * (`git diff --quiet`): blob ghi vào trùng blob cũ nên không stage thêm gì.
 * Tệp đang sửa dở thì để nguyên, không stage hộ ai.
 *
 * Cuối cùng so `git status --porcelain` trước và sau; khác nhau thì thoát 1.
 *
 * Mặc định CHẠY THỬ (chỉ đếm). `--apply` mới ghi.
 *   node scripts/chuyen-eol-lf.mjs
 *   node scripts/chuyen-eol-lf.mjs --apply
 */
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
  if (i !== 'lf' && i !== 'none') continue; // blob có CR hoặc nhị phân: không đụng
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

// Tệp vốn đã " M" chỉ vì CR (bản chép `-text`) sẽ hết " M" sau khi đổi: đó là
// đúng ý, nên chúng được loại khỏi phép so trước/sau.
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
// -f: vài tệp được theo dõi nằm dưới thư mục bị .gitignore (docs/); chỉ đường
// dẫn ĐÃ theo dõi được đưa vào đây nên -f không kéo tệp lạ vào index.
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
