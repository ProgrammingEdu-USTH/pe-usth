#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const GOI = join(GOC, 'scripts', 'pe-da', 'out', 'lessons.json');
const BIEN_NHAN = join(GOC, 'scripts', 'pe-da', 'da-nap.json');

const sapKhoa = (v) => {
  if (Array.isArray(v)) return v.map(sapKhoa);
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const ra = {};
    for (const k of Object.keys(v).sort()) ra[k] = sapKhoa(v[k]);
    return ra;
  }
  return v;
};
const dauVan = (v) =>
  createHash('sha256').update(JSON.stringify(sapKhoa(v)) ?? 'null').digest('hex');

const goi = JSON.parse(readFileSync(GOI, 'utf8'));
const bai = goi.lessons ?? goi;

if (!existsSync(BIEN_NHAN)) {
  const m =
    `CHƯA CÓ BIÊN NHẬN NẠP (${BIEN_NHAN}).\n` +
    `  Không biết được bài nào trong ${bai.length} bài đã tới người học.\n` +
    '  Đó là trạng thái THẬT, không phải lỗi của cổng: biên nhận chỉ ra đời ở\n' +
    '  lần `--apply` đầu tiên sau khi tính năng này tồn tại.\n' +
    '  Chạy:  npx ts-node scripts/update-lesson-content.ts --all --apply --backup=<file.json>\n' +
    '  rồi COMMIT scripts/pe-da/da-nap.json.';
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ coBienNhan: false, tong: bai.length }, null, 2));
  } else {
    console.log(m);
  }
  process.exit(0);
}

const bn = JSON.parse(readFileSync(BIEN_NHAN, 'utf8'));
const daNap = bn.bai ?? {};

const chuaNap = [];
const chuaTungNap = [];
for (const l of bai) {
  const ma = l.lesson_code;
  const nay = dauVan(l.content_json);
  if (!(ma in daNap)) chuaTungNap.push(ma);
  else if (daNap[ma] !== nay) chuaNap.push(ma);
}
const coTrongGoi = new Set(bai.map((l) => l.lesson_code));
const moCoi = Object.keys(daNap).filter((m) => !coTrongGoi.has(m));

const tong = chuaNap.length + chuaTungNap.length;
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(
    { coBienNhan: true, napLuc: bn.napLuc, tong: bai.length, chuaNap, chuaTungNap, moCoi },
    null, 2,
  ));
} else {
  console.log(`Biên nhận nạp lúc ${bn.napLuc ?? '(không ghi)'} · gói ${bai.length} bài`);
  if (chuaTungNap.length) {
    console.error(`\nCHƯA BAO GIỜ NẠP (${chuaTungNap.length}): ${chuaTungNap.join(', ')}`);
  }
  if (chuaNap.length) {
    console.error(`\nĐÃ ĐỔI TỪ LẦN NẠP CUỐI — người học vẫn đang đọc bản CŨ (${chuaNap.length}):`);
    console.error(`  ${chuaNap.join(', ')}`);
  }
  if (moCoi.length) {
    console.error(`\nMỒ CÔI — có trong biên nhận mà gói không còn (${moCoi.length}): ${moCoi.join(', ')}`);
    console.error('  Bỏ chúng khỏi da-nap.json, không thì biên nhận thành chỗ giấu rác.');
  }
  console.log(tong || moCoi.length
    ? `\n${tong} bài chưa tới người học${moCoi.length ? `, ${moCoi.length} mục mồ côi` : ''}`
    : '\n0 lỗi — mọi bài trong gói đều đã nạp đúng bản đang dựng');
}
process.exit(tong || moCoi.length ? 1 : 0);
