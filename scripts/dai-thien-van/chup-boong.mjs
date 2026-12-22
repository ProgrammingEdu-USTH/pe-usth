/**
 * CHỤP bản ảnh của Boong quan sát (ảnh toàn cảnh + ảnh nhìn gần từng khoá) từ chính bộ vẽ đang chạy trên trang, để điện
 * thoại và máy yếu thấy cùng một bầu trời với máy mạnh. Chạy lại mỗi khi đổi `boong/dia-ly.ts`, `shader-boong.ts`,
 * `ve.ts` hoặc số chặng của một khoá:
 *
 *   node scripts/dai-thien-van/chup-boong.mjs            # ghi vào frontend/public/dai-thien-van/boong/
 *   node scripts/dai-thien-van/chup-boong.mjs --ra /tmp/x  # ghi ra chỗ khác để xem trước
 *
 * Toàn cảnh là ảnh TRỤ ghép từ các dải 5 độ: mỗi dải chỉ lấy phần giữa một khung hẹp nên không méo ở mép.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { dauBoong } from './boong-anh.mjs';
import { cuaFrontend, mayChuTs, soBaiThat } from './may-chu-ts.mjs';

const i = process.argv.indexOf('--ra');
const RA = i > 0 ? path.resolve(process.argv[i + 1]) : fileURLToPath(new URL('../../frontend/public/dai-thien-van/boong', import.meta.url));
const RONG = 2400;
const DAI = 5;

const TRANG = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c style="display:block"></canvas>
<script type=module>
import { taoBoVe, MUC } from '/boong/ve.ts';
import * as D from '/boong/dia-ly.ts';
import { TOAN_CANH as T, TI_LE_TOAN_CANH, TI_LE_GAN } from '/boong/toan-canh.ts';
import { RAD, huong } from '/troi/khong-gian.ts';
const so = ${JSON.stringify(soBaiThat())};
const bai = D.MOC.map((m) => so[m.ma]);
const c = document.getElementById('c');
const TT = { xong: D.MOC.map(() => null), tro: null };
const co = (w, h) => { c.style.width = w + 'px'; c.style.height = h + 'px'; };
try {
  const b = await taoBoVe(c, bai, { ...MUC.day }, () => { window.__loi = 'mất card'; });
  while (!b.buoc()) await new Promise((r) => setTimeout(r));
  window.chup = (tam, rong, chat) => {
    const o = document.createElement('canvas');
    const cao = Math.round(rong / (tam < 0 ? TI_LE_TOAN_CANH : TI_LE_GAN));
    o.width = rong; o.height = cao;
    const g = o.getContext('2d');
    if (tam >= 0) {
      co(rong, cao);
      b.ve(D.mayMoc(D.MOC[tam], b.hinh[tam], 0, 0, TI_LE_GAN), 20, 1, [0, 0], { ...TT, gan: D.MOC.map((_, k) => +(k === tam)) });
      g.drawImage(c, 0, 0);
    } else {
      // Khung nhìn thẳng ngang (độ cao 0): tang độ cao là trục dọc của cả ảnh, nên các dải khớp nhau từng hàng điểm.
      const tan = (d) => Math.tan(d * RAD);
      const pxDoc = cao / (tan(T.tren) - tan(T.duoi));
      const nua = Math.max(tan(T.tren), -tan(T.duoi));
      const caoKhung = Math.round(2 * nua * pxDoc);
      const pxDo = rong / (T.phai - T.trai);
      const le = 1.15;
      const rongKhung = Math.ceil(2 * tan(${DAI} / 2) * pxDoc * le);
      co(rongKhung, caoKhung);
      const goc = 2 * Math.atan(nua) / RAD;
      for (let a = T.trai; a < T.phai; a += ${DAI}) {
        const may = { o: [0, 0, 0], f: huong(a + ${DAI} / 2, 0), goc };
        b.ve(may, 20, 1, [0, 0], { ...TT, gan: D.MOC.map(() => 0) });
        const w = 2 * tan(${DAI} / 2) * pxDoc;
        g.drawImage(c, (rongKhung - w) / 2, caoKhung / 2 - tan(T.tren) * pxDoc, w, cao, (a - T.trai) * pxDo, 0, ${DAI} * pxDo + 0.5, cao);
      }
    }
    return o.toDataURL('image/webp', chat).split(',')[1];
  };
  window.__xong = D.MOC.map((m) => m.ma);
} catch (e) { window.__loi = String((e && e.stack) || e); }
</script>`;

const { chromium } = cuaFrontend('playwright');
const may = await mayChuTs(TRANG);
const br = await chromium.launch();
const p = await br.newPage({ viewport: { width: 1300, height: 1300 } });
p.on('console', (m) => console.log(m.text()));
await p.goto(may.url);
await p.waitForFunction(() => window.__xong || window.__loi, null, { timeout: 240000 });
const loi = await p.evaluate(() => window.__loi);
if (loi) {
  console.error(loi);
  process.exit(2);
}
const ma = await p.evaluate(() => window.__xong);
await mkdir(RA, { recursive: true });
for (const [ten, k, rong, chat] of [['toan-canh', -1, RONG, 0.8], ...ma.map((m, k) => [m, k, 1000, 0.82])]) {
  const du = Buffer.from(await p.evaluate(([a, b, c]) => window.chup(a, b, c), [k, rong, chat]), 'base64');
  await writeFile(path.join(RA, `${ten}.webp`), du);
  console.log(`${ten}.webp ${(du.length / 1024).toFixed(0)} KB`);
}
if (i < 0) await writeFile(new URL('./boong-anh.json', import.meta.url), `${JSON.stringify({ dau: dauBoong() })}\n`);
await br.close();
may.dong();
