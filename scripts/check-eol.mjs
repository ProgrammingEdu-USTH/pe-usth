#!/usr/bin/env node
/**
 * CỔNG XUỐNG DÒNG (T-02) — mọi tệp văn bản của repo là LF, trong blob VÀ trên đĩa.
 *
 * ── VÌ SAO ───────────────────────────────────────────────────────────────
 * Git for Windows đặt core.autocrlf=true ở cấp hệ thống. Blob là LF, nhưng
 * checkout đổi thành CRLF và `git status` không hiện gì, vì so sánh đã bỏ CR.
 * Đo ngày 20/12/2026 trên cây chính D:/pe_usth: 679 tệp `i/lf w/crlf`.
 * Hậu quả đã gặp: worktree mới đỏ 2 bộ jest ở `main` nguyên vẹn vì test cắt
 * theo "\n" (BAY-DA-GAP.md, bẫy #363). `.gitattributes` nay ép `eol=lf`;
 * cổng này canh để chính sách đó không bị gỡ và không ai commit CRLF mới.
 *
 * ── LUẬT ─────────────────────────────────────────────────────────────────
 * 1. Mọi tệp được theo dõi phải có luật trong .gitattributes (`attr/` rỗng là
 *    lỗi: dòng `* text=auto eol=lf` đã bị gỡ).
 * 2. Tệp văn bản (không mang `-text`) không được có CR trong BLOB.
 * 3. Tệp văn bản không được có CR trên ĐĨA. Trên CI checkout mới luôn sạch;
 *    luật này để máy dev biết cây của mình còn tệp CRLF cũ (cách sửa ở
 *    docs/git-eol.md). Bỏ qua bằng `--chi-blob`.
 * Tệp `-text` (vendor, bản chép Giao_Trinh_PE, nhị phân) giữ đúng từng byte.
 *
 * Thoát: 0 = sạch · 1 = vi phạm · 2 = không đo được (không chạy được git,
 * hoặc đọc ra 0 tệp: một phép đếm RỖNG là thứ phải nghi trước nhất).
 *
 * Chạy:  node scripts/check-eol.mjs [--chi-blob] [--json]
 */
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
