import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const O_DAY = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(O_DAY, '../..');
const KHO = path.resolve(process.env.PHIM_KHO ?? path.join(O_DAY, 'kho'));
const { chromium } = createRequire(path.join(REPO, 'frontend/package.json'))('playwright');

const GOC = [
  ['/m/', KHO],
  ['/a/', path.join(KHO, 'glTF')],
  ['/r/', REPO],
  ['/', O_DAY],
];
const CO_GPU_GIA = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export async function moTrang(html) {
  if (!fs.existsSync(path.join(KHO, 'Sendagaya_Shino.vrm'))) throw new Error(`Chưa có nhân vật trong ${KHO}, xem README.md`);
  const trinhDuyet = await chromium.launch({ args: CO_GPU_GIA });
  const trang = await trinhDuyet.newPage({ viewport: { width: 100, height: 100 } });
  trang.on('pageerror', (e) => console.error(e.stack ?? e.message));
  await trang.route('http://phim/**', (route) => {
    const duong = decodeURIComponent(new URL(route.request().url()).pathname);
    if (duong === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    const [dau, goc] = GOC.find(([x]) => duong.startsWith(x));
    const tep = path.join(goc, duong.slice(dau.length));
    return fs.existsSync(tep) ? route.fulfill({ path: tep }) : route.fulfill({ status: 404, body: '' });
  });
  await trang.goto('http://phim/');
  return { trinhDuyet, trang };
}
