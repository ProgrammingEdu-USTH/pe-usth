#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SO = join(GOC, 'scripts', 'nguong-mot-chieu.json');
const so = JSON.parse(readFileSync(SO, 'utf8'));

const loi = [];
const nhac = [];
const bang = [];

for (const n of so.nguong) {
  let van;
  try {
    van = readFileSync(join(GOC, n.tep), 'utf8');
  } catch {
    loi.push(`KHÔNG ĐỌC ĐƯỢC TỆP: ${n.ten} trỏ tới ${n.tep} — tệp đã bị dời hoặc xoá.`);
    continue;
  }
  const m = van.match(new RegExp(n.re));
  if (!m) {
    loi.push(
      `KHÔNG CÒN KHỚP: ${n.ten} — không tìm thấy /${n.re}/ trong ${n.tep}. Hằng đã đổi ` +
        `tên hoặc bị xoá. Sửa sổ cho khớp, đừng để cổng im lặng bỏ qua một ngưỡng.`,
    );
    continue;
  }
  const soLanKhop = (van.match(new RegExp(n.re, 'g')) ?? []).length;
  if (soLanKhop !== 1) {
    loi.push(
      `REGEX MƠ HỒ: ${n.ten} — /${n.re}/ khớp ${soLanKhop} chỗ trong ${n.tep}, cổng không ` +
        `biết con số nào là ngưỡng. Neo thêm chữ xung quanh cho duy nhất.`,
    );
    continue;
  }
  const nay = Number(m[1]);
  const moc = Number(n.moc);
  const saiHuong = n.chieu === 'ha' ? nay > moc : nay < moc;
  const dungHuong = n.chieu === 'ha' ? nay < moc : nay > moc;
  bang.push([n.ten, n.chieu, moc, nay]);

  if (saiHuong) {
    loi.push(
      `NỚI NGƯỢC CHIỀU: ${n.ten} (${n.tep}) ${n.chieu === 'ha' ? 'là TRẦN' : 'là SÀN'}, ` +
        `sổ ghi ${moc}, nay là ${nay}. ${n.vi} ` +
        `Muốn nới thật thì phải là một quyết định CÓ NGƯỜI ĐỌC: sửa sổ trong cùng ` +
        `commit và nói vì sao trong mô tả commit.`,
    );
  } else if (dungHuong) {
    nhac.push(`${n.ten}: ${moc} → ${nay} (siết lại, tốt) — chạy \`--ghi-so\` để cập nhật sổ.`);
  }
}

if (process.argv.includes('--ghi-so')) {
  if (loi.length) {
    console.error('Có lỗi — KHÔNG ghi sổ. Sửa trước đã.');
    for (const m of loi) console.error(`LỖI: ${m}`);
    process.exit(1);
  }
  const doiMuc = [];
  for (const n of so.nguong) {
    const h = bang.find((b) => b[0] === n.ten);
    if (h && h[3] !== Number(n.moc)) doiMuc.push([n.ten, n.moc, h[3]]);
  }
  const doi = doiMuc.length;
  if (doi === 0) {
    console.log('Sổ đã đúng — không ghi gì.');
    process.exit(0);
  }
  let van = readFileSync(SO, 'utf8');
  for (const [ten, truoc, nay] of doiMuc) {
    const re = new RegExp(
      '("ten":\\s*"' +
        ten.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
        '"[\\s\\S]*?"moc":\\s*)(-?[\\d.]+)',
    );
    const m = van.match(re);
    if (!m || Number(m[2]) !== Number(truoc)) {
      console.error(
        `LỖI: không đặt được \`moc\` mới cho "${ten}" — sổ không còn hình dạng ` +
          'mà phép thay này biết đọc. Sửa bằng tay rồi chạy lại.',
      );
      process.exit(1);
    }
    van = van.replace(re, `$1${nay}`);
  }
  writeFileSync(SO, van, 'utf8');
  console.log(`Đã ghi sổ: ${doi} ngưỡng cập nhật.`);
  process.exit(0);
}

  try {
    const MD = readFileSync(join(GOC, 'AGENTS.md'), 'utf8');
    const m = MD.match(/check-nguong\.mjs` → \*\*(\d+) ngưỡng\*\*/);
    if (!m) {
      loi.push(
        'AGENTS.md KHÔNG CÒN DÒNG nào khai SỐ MỤC của sổ ("N ngưỡng"). Đổi chữ '
        + 'hàng đó thì phải sửa cổng này — im lặng xanh ở đây là cách con số 204 '
        + 'sống sót.',
      );
    } else if (Number(m[1]) !== so.nguong.length) {
      loi.push(
        `số mục của sổ: bảng mốc nền ghi ${m[1]}, sổ có ${so.nguong.length}. `
        + 'Thêm/bớt một ngưỡng thì sửa hàng "Ngưỡng một chiều" TRONG CÙNG commit.',
      );
    }
  } catch (e) {
    loi.push(`không đọc được AGENTS.md để đối chiếu số mục: ${e.message}`);
  }

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ bang, loi, nhac }, null, 2));
} else {
  console.log(`Ngưỡng một chiều: ${bang.length}/${so.nguong.length} mục đọc được`);
  for (const [ten, chieu, moc, nay] of bang) {
    const dau = nay === moc ? '·' : (chieu === 'ha' ? nay < moc : nay > moc) ? '↑' : '✗';
    console.log(
      `   ${dau} ${ten.padEnd(26)} ${chieu === 'ha' ? 'trần' : 'sàn '} ` +
        `sổ ${String(moc).padStart(5)} / nay ${String(nay).padStart(5)}`,
    );
  }
  for (const m of nhac) console.log(`GHI SỔ: ${m}`);
  for (const m of loi) console.error(`LỖI: ${m}`);
  console.log(loi.length ? `\n${loi.length} lỗi` : '\n0 lỗi');
}
process.exit(loi.length ? 1 : 0);
