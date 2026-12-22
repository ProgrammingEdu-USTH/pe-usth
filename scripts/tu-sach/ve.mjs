/**
 * Vẽ SVG của Tủ sách ra PNG bằng Chromium. Dùng: node --experimental-strip-types ve.mjs [tên ảnh ...]   (không ghi tên thì vẽ hết)
 *
 * Vì sao qua trình duyệt: nét vẽ dùng phông chữ và chuyển màu mà chỉ trình duyệt vẽ đúng như trang web sẽ vẽ.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFS } from './but.mjs';
import { CANH } from './canh.mjs';
import { BIA, ban, bia, muTuyet, sachMo } from './sach.mjs';

const goc = path.dirname(fileURLToPath(import.meta.url));
const ra = path.join(goc, 'ra');
// Playwright của frontend, để không ai phải cài thêm.
const { chromium } = createRequire(path.join(goc, '../../frontend/package.json'))('@playwright/test');
const phong = ['Gloock', 'YesevaOne']
  .map((ten) => `@font-face{font-family:${ten};src:url(data:font/ttf;base64,${readFileSync(path.join(goc, `phong/${ten}.ttf`)).toString('base64')})}`)
  .join('');

/** Mỗi ảnh: tên → khổ, độ nét (điểm ảnh trên một đơn vị cảnh), nét vẽ, và nền trong hay kín. */
const anh = new Map();
for (const [ten, ham] of Object.entries(CANH)) {
  for (const noel of [false, true]) {
    const { W, H, xa, gan } = ham(noel);
    const net = W > 1000 ? 1.5 : 1.7;
    const id = `${ten}${noel ? '-noel' : ''}`;
    anh.set(`${id}-xa`, { W, H, net, ve: () => xa, kin: true });
    anh.set(`${id}-gan`, { W, H, net, ve: () => gan });
  }
}
Object.keys(BIA).forEach((khoa, i) => {
  anh.set(`sach-${khoa}`, { W: 750, H: 1000, net: 1.2, ve: () => bia(khoa) });
  anh.set(`mu-${khoa}`, { W: 750, H: 170, net: 1.2, ve: () => muTuyet(41 + i) });
  anh.set(`mo-${khoa}`, { W: 1600, H: 800, net: 1.2, ve: () => sachMo(khoa) });
});
anh.set('ban', { W: 1920, H: 1080, net: 1.2, ve: ban, kin: true });

const chon = process.argv.slice(2);
const la = chon.filter((ten) => !anh.has(ten));
if (la.length) throw new Error(`không có ảnh tên ${la.join(', ')}; có: ${[...anh.keys()].join(', ')}`);

mkdirSync(ra, { recursive: true });
const trinhDuyet = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
for (const [ten, { W, H, net, ve, kin }] of anh) {
  if (chon.length && !chon.includes(ten)) continue;
  const trang = await trinhDuyet.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: net });
  await trang.setContent(
    `<style>${phong}body{margin:0;background:transparent}svg{display:block}</style>` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${DEFS}</defs><g>${ve().flat(9).join('')}</g></svg>`,
  );
  await trang.evaluate(() => document.fonts.ready);
  await trang.screenshot({ path: path.join(ra, `${ten}.png`), omitBackground: !kin });
  await trang.close();
  console.log(ten);
}
await trinhDuyet.close();
