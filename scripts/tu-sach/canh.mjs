import { readFileSync } from 'node:fs';
import * as B from './but.mjs';

const { ke, bia } = JSON.parse(readFileSync(new URL('../../frontend/src/components/bookshelf/scene-layout.json', import.meta.url)));

/** Mỗi cảnh hai lớp: `xa` (tường, cửa sổ; kín) và `gan` (ván, đèn, cây; trong suốt). Hai lớp trượt lệch nhau thành chiều sâu 2.5D. */
export function keMt(noel) {
  const [W, H] = [ke.mt.rong, ke.mt.cao];
  const y = ke.mt.van;
  const den = [72, y + 2, 0.94];
  const m = B.miengDen(...den);
  const xa = [
    B.tuong(W, H, m),
    B.cuaSo(1112, -70, 372, 412),
    B.rem(1478, -30, 500, 1),
    noel ? '' : B.dayDen([[770, 84], [930, 80], [1084, 84]], 14),
    B.phu(W, H),
  ];
  const gan = [
    duoi(W, H, y + 20),
    B.keDo(70, y + ke.mt.mep - 2), B.keDo(1530, y + ke.mt.mep - 2),
    B.van(-20, W + 20, y, ke.mt.mep),
    B.chongSach(1206, y + 2, 1.02),
    B.cay(1318, y - 121, 0.98, { roi: [[[[36, -92], [78, -104], [96, -60], [92, -6]], 5, 0.62], [[[-34, -88], [-62, -84], [-74, -46], [-66, -14]], 4, 0.56]] }),
    B.den(...den),
    noel ? [B.vongThong([[772, 92], [930, 88], [1084, 92]], 12, [[0.1, 11, 'vang'], [0.3, 15, 'do'], [0.52, 11, 'kem'], [0.7, 15, 'do'], [0.9, 12, 'vang']]), B.nhanhThong(1462, y + 6, 1, 1), B.nhanhThong(26, y + 8, 0.72, -1, 14)] : '',
    `<circle cx="${m[0]}" cy="${m[1]}" r="190" fill="url(#quang)" opacity=".34"/>`,
  ];
  return { W, H, xa, gan };
}

/** Bóng tối dưới ván. Thuộc lớp gần: nằm ở lớp tường thì lúc hai lớp trượt lệch nhau, mép trên của nó thò ra khỏi ván. */
const duoi = (W, H, y, id = 'duoi') => `<defs>${B.dai(id, [[0, '#1a0f1e', 0.5], [0.3, '#1a0f1e', 0.72], [1, '#130a16', 0.94]])}</defs><rect y="${y}" width="${W}" height="${H - y}" fill="url(#${id})"/>`;
const quangDen = ([x, y], r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#quang)" opacity=".34"/>`;

export function biaMt(noel) {
  const [W, H] = [bia.mt.rong, bia.mt.cao];
  const y = bia.mt.van;
  const den = [112, y + 3, 1.36];
  const m = B.miengDen(...den);
  return {
    W, H,
    xa: [
      B.tuong(W, H, m, { sang: 1.25 }),
      B.cuaSo(1296, -90, 420, 536, { u: 1.3 }),
      noel ? '' : B.dayDen([[770, 66], [1020, 58], [1262, 64]], 20, 46, 5.4),
      B.phu(W, H),
    ],
    gan: [
      duoi(W, H, y + 26),
      B.van(-20, W + 20, y, bia.mt.mep, { sau: 28, truoc: 18, seed: 6 }),
      B.cay(1410, y - 2, 1.36, { seed: 8, roi: [[[[36, -92], [70, -100], [88, -60], [86, -10]], 5, 0.62], [[[-34, -88], [-70, -84], [-84, -46], [-78, -8]], 5, 0.58]] }),
      B.den(...den),
      noel ? [B.vongThong([[790, 70], [1016, 62], [1240, 70]], 17, [[0.1, 13, 'vang'], [0.32, 17, 'do'], [0.53, 13, 'kem'], [0.72, 17, 'do'], [0.92, 13, 'vang']], 5), B.nhanhThong(1140, y + 8, 1.2, 1, 12)] : '',
      quangDen(m, 260),
    ],
  };
}
export function keDt(noel) {
  const [W, H] = [ke.dt.rong, ke.dt.cao];
  const [y1, y2, y3] = ke.dt.van;
  const mep = ke.dt.mep;
  const o = { sau: 13, truoc: 9 };
  const sang = [150, 210];
  const den = [512, y3 + 1, 0.68];
  const md = B.miengDen(...den);
  const m = [2 * den[0] - md[0], md[1]];
  return {
    W, H,
    xa: [
      B.tuong(W, H, sang, { sang: 0.9 }),
      B.cuaSo(410, -70, 250, 206, { u: 0.7 }),
      `<defs>${B.dai('toiDan', [[0, '#1a0f1e', 0], [0.34, '#1a0f1e', 0.1], [0.42, '#1a0f1e', 0.3], [1, '#1a0f1e', 0.72]])}</defs><rect width="${W}" height="${H}" fill="url(#toiDan)"/>`,
      `<circle cx="${m[0]}" cy="${m[1] + 30}" r="230" fill="url(#quang)" opacity=".6"/>`,
      B.phu(W, H, 0.35),
    ],
    gan: [
      B.van(-20, W + 20, y1, mep, { ...o, seed: 2 }), B.van(-20, W + 20, y2, mep, { ...o, seed: 3 }), B.van(-20, W + 20, y3, mep, { ...o, seed: 5 }),
      B.chongSach(180, y3 + 1, 0.82),
      B.cay(268, y3 - 98, 0.74, { roi: [[[[36, -92], [78, -104], [96, -60], [92, -6]], 5, 0.62]] }),
      B.nhomLat(den[0], B.den(0, den[1], den[2])),
      noel ? [B.nhanhThong(505, y1 + 3, 0.6, 1, 4), B.nhanhThong(520, y2 + 3, 0.5, 1, 15)] : '',
      quangDen(m, 130),
    ],
  };
}
export function biaDt(noel) {
  const [W, H] = [bia.dt.rong, bia.dt.cao];
  const y = bia.dt.van;
  const den = [172, y + 1, 0.62];
  const m = B.miengDen(...den);
  return {
    W, H,
    xa: [
      B.tuong(W, H, m, { sang: 0.8 }),
      B.cuaSo(438, -70, 250, 262, { u: 0.75 }),
      B.phu(W, H, 0.35),
    ],
    gan: [
      duoi(W, H, y + 12),
      B.van(-20, W + 20, y, bia.dt.mep, { sau: 17, truoc: 12, seed: 6 }),
      B.cay(516, y - 1, 0.82, { seed: 8, roi: [[[[36, -92], [70, -100], [88, -60], [86, -10]], 5, 0.62]] }),
      B.den(...den),
      noel ? [B.nhanhThong(540, y + 4, 0.55, 1, 12), B.nhanhThong(138, y + 5, 0.5, -1, 3)] : '',
      quangDen(m, 120),
    ],
  };
}
/** Chân tường tan vào màu nền trang (--bs-canh), để màn cao hơn cảnh không thấy đường cắt. */
const chan = (ham) => (noel) => {
  const c = ham(noel);
  c.xa.push(`<defs>${B.dai('chan', [[0, '#1a0f1d', 0], [1, '#1a0f1d', 1]])}</defs><rect y="${c.H * 0.8}" width="${c.W}" height="${c.H * 0.2 + 1}" fill="url(#chan)"/>`);
  return c;
};
export const CANH = { 'ke-mt': chan(keMt), 'bia-mt': chan(biaMt), 'ke-dt': chan(keDt), 'bia-dt': chan(biaDt) };
