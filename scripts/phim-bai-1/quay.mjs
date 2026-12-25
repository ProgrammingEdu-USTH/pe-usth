import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';

import { moTrang } from './trang.mjs';

const [, , dsCanh, ra, dsGiay] = process.argv;
if (!dsCanh || !ra) {
  console.error('node quay.mjs <cảnh,cảnh> <thư mục> [giây,giây để chỉ chụp ảnh]');
  process.exit(2);
}
const HINH_GIAY = 30;
const [w, h] = dsGiay ? [540, 360] : [1080, 720];
const PHONG = '/r/frontend/public/static/fonts/be-vietnam-pro/be-vietnam-pro-';
const DAU =
  'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9,U+20AB';

fs.mkdirSync(ra, { recursive: true });
const { trinhDuyet, trang } = await moTrang(`
<style>
@font-face{font-family:'BVP';src:url(${PHONG}vietnamese-600-normal.woff2);unicode-range:${DAU}}
@font-face{font-family:'BVP';src:url(${PHONG}latin-600-normal.woff2)}
</style>
${['goi', 'nhan-vat', 'may', 'kich', 'lam'].map((x) => `<script src="/${x}.js"></script>`).join('')}`);
await trang.evaluate(
  async ([w, h]) => {
    await document.fonts.load("600 40px 'BVP'", 'Sáu cốc, cất vào hộp ấy ữ');
    window.xuong = await window.dungLam({ w, h });
  },
  [w, h],
);

for (const canh of dsCanh.split(',')) {
  const giay = await trang.evaluate((x) => {
    window.xuong.mo(x);
    return window.xuong.S.C.dai;
  }, canh);
  const soHinh = Math.round(giay * HINH_GIAY);
  const chup = dsGiay?.split(',').map((s) => Math.round(Number(s) * HINH_GIAY));
  const cuoi = chup ? Math.min(soHinh, Math.max(...chup)) : soHinh - 1;
  const ff =
    !chup &&
    spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(HINH_GIAY),
        '-c:v',
        'mjpeg',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '8',
        '-pix_fmt',
        'yuvj420p',
        path.join(ra, `${canh}.mp4`),
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
  const vet = [];
  for (let i = 0; i <= cuoi; i++) {
    const lay = !chup || chup.includes(i);
    const d = await trang.evaluate(([i, lay]) => window.xuong.khung(i, lay), [i, lay]);
    if (!lay) continue;
    const anh = Buffer.from(d.anh.split(',')[1], 'base64');
    if (chup) fs.writeFileSync(path.join(ra, `${canh}-${String(i).padStart(3, '0')}.jpg`), anh);
    else {
      if (d.theo) vet.push(d.theo);
      if (!ff.stdin.write(anh)) await once(ff.stdin, 'drain');
    }
  }
  if (ff) {
    ff.stdin.end();
    const [ma] = await once(ff, 'close');
    if (ma) throw new Error(`ffmpeg thoát ${ma} ở cảnh ${canh}`);
    if (vet.length) fs.writeFileSync(path.join(ra, `${canh}.json`), JSON.stringify(vet));
  }
  console.log(canh, chup ? 'đã chụp' : `${soHinh} hình`);
}
await trinhDuyet.close();
