/**
 * Khuôn in của bốn bìa: mỗi bìa hai mặt nạ đen trắng, `tranh` (mực cùng tông) và `nhu` (khung, tên khoá, ép nhũ vàng).
 * Tranh vẽ bằng ĐÚNG hàm mà trang web dùng để khoanh mảnh dát vàng (cover-art.ts), nên hai bên không lệch nhau được.
 * Chạy từ dung.sh.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { COVER_H, COVER_W, FRAME, PRINTED_STAGES, coverArt } from '../../frontend/src/components/bookshelf/cover-art.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const KHUON = fileURLToPath(new URL('./khuon/', import.meta.url));

/** Tên in trên bìa, mỗi phần tử một dòng, và cỡ chữ. */
const TEN = {
  python: { dong: ['Python'], co: 104 },
  sql: { dong: ['Database'], co: 88 },
  'database-advanced': { dong: ['Database', 'Advanced'], co: 66 },
  'machine-learning': { dong: ['Machine', 'Learning'], co: 66 },
};

/** Viền khoét góc, lùi vào `o` đơn vị. */
const vien = (o, r) => {
  const [l, t, p, d] = [FRAME.left + o, FRAME.top + o, FRAME.right - o, FRAME.bottom - o];
  return `M${l + r} ${t}H${p - r}A${r} ${r} 0 0 0 ${p} ${t + r}V${d - r}A${r} ${r} 0 0 0 ${p - r} ${d}H${l + r}A${r} ${r} 0 0 0 ${l} ${d - r}V${t + r}A${r} ${r} 0 0 0 ${l + r} ${t}z`;
};

function ve(slug, { tranh, nhu }) {
  const { dong, co } = TEN[slug];
  const giua = (FRAME.left + FRAME.right) / 2;
  const net = coverArt(slug, PRINTED_STAGES[slug])
    .pieces.flat()
    .map((m) => {
      const mau = m.cut ? '#000' : tranh;
      return m.w
        ? `<path d="${m.d}" fill="none" stroke="${mau}" stroke-width="${m.w}" stroke-linejoin="round"/>`
        : `<path d="${m.d}" fill="${mau}"/>`;
    });
  const y = dong.length > 1 ? 116 : 152;
  const chu = dong.map((t, i) => `<text x="${giua}" y="${y + i * co * 0.98}" text-anchor="middle" font-family="Gloock" font-weight="700" font-size="${co}">${t}</text>`);
  return `<svg width="${COVER_W}" height="${COVER_H}" viewBox="0 0 ${COVER_W} ${COVER_H}">
    <rect width="100%" height="100%" fill="#000"/>${net.join('')}
    <g fill="none" stroke="${nhu}"><path d="${vien(0, 26)}" stroke-width="5"/><path d="${vien(11, 24)}" stroke-width="2"/></g>
    <g fill="${nhu}">${chu.join('')}</g>
    <path d="M${giua - 170} 210H${giua - 18}M${giua + 18} 210H${giua + 170}" stroke="${nhu}" stroke-width="2.4"/>
    <path d="M${giua} 201l9 9l-9 9l-9-9z" fill="${nhu}"/>
  </svg>`;
}

mkdirSync(KHUON, { recursive: true });
const phong = readFileSync(`${KHUON}Gloock.ttf`).toString('base64');
const trinhDuyet = await chromium.launch();
const trang = await trinhDuyet.newPage({ viewport: { width: COVER_W, height: COVER_H }, deviceScaleFactor: 3 });
for (const slug of Object.keys(TEN)) {
  for (const [ten, muc] of [['tranh', { tranh: '#fff', nhu: '#000' }], ['nhu', { tranh: '#000', nhu: '#fff' }]]) {
    await trang.setContent(
      `<style>@font-face{font-family:Gloock;src:url(data:font/ttf;base64,${phong})}body{margin:0}</style>${ve(slug, muc)}`,
    );
    await trang.evaluate(() => document.fonts.ready);
    await trang.screenshot({ path: `${KHUON}${slug}-${ten}.png` });
  }
}
await trinhDuyet.close();
