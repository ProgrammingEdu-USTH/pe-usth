import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PYTHON_SLIPS } from '../../../frontend/src/components/bookshelf/stage-slips.ts';

const goc = path.dirname(fileURLToPath(import.meta.url));
const ra = path.join(goc, 'ra');
const { chromium } = createRequire(path.join(goc, '../../../frontend/package.json'))('@playwright/test');
const phong = (ten, tep, dam) =>
  `@font-face{font-family:${ten};font-weight:${dam};src:url(data:font/ttf;base64,${readFileSync(path.join(goc, '../phong', tep)).toString('base64')})}`;

mkdirSync(ra, { recursive: true });
const trinhDuyet = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const trang = await trinhDuyet.newPage();
trang.on('pageerror', (e) => console.error(e.message));
await trang.setContent(
  `<style>${phong('BVP', 'BeVietnamPro.ttf', '100 900')}${phong('JBM', 'JetBrainsMono.ttf', '100 800')}</style>` +
    '<svg width="0" height="0"><filter id="net" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="4" result="n"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></svg>',
);
for (const tep of ['nguoi.js', 'quan.js', 'canh.js', 've.js']) await trang.addScriptTag({ path: path.join(goc, tep) });
await trang.evaluate(() => Promise.all(['700 20px BVP', '800 20px BVP', '700 20px JBM'].map((p) => document.fonts.load(p, 'Trà đào ữ ạ 1'))));
const chon = process.argv.slice(2);
for (const [i, slip] of PYTHON_SLIPS.entries()) {
  if (chon.length && !chon.includes(slip.lesson)) continue;
  for (const sau of [false, true]) {
    const anh = await trang.evaluate(([s, k]) => veCanh(s.lesson, s, k), [slip, sau]);
    writeFileSync(path.join(ra, `chuyen-${i + 1}-${sau ? 'sau' : 'truoc'}.png`), Buffer.from(anh.split(',')[1], 'base64'));
  }
  console.log(i + 1, slip.lesson);
}
await trinhDuyet.close();
