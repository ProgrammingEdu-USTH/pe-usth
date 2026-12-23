/** Bìa sách, tuyết đọng, sách mở và mặt bàn. Khung ảnh bìa 750×1000, mặt bìa 651×900 đặt ở (20, 80): trùng cover.module.css. */
import { ART, COVER_H, COVER_W, coverArt, FRAME, PRINTED_STAGES } from '../../frontend/src/components/bookshelf/cover-art.ts';
import { MUC, dai, mang, muc, r1, xucXac, toa } from './but.mjs';

export const BIA = {
  python: { dong: ['Python'], co: 112, nen: ['#4678ad', '#2f5788', '#213f68'], tranh: ['#b5d9ee', '#7fb2d6'] },
  sql: { dong: ['Database'], co: 92, nen: ['#4f9170', '#356e54', '#234c3e'], tranh: ['#cfe8ba', '#93c49a'] },
  'database-advanced': { dong: ['Database', 'Advanced'], co: 74, nen: ['#bd5a4f', '#93383f', '#65263a'], tranh: ['#f9cdb0', '#e49a86'] },
  'machine-learning': { dong: ['Machine', 'Learning'], co: 74, nen: ['#8064b0', '#5c428a', '#3f2c66'], tranh: ['#e3cdf7', '#b496dc'] },
};
const D = [44, -36];
const [X, Y, W, H] = [20, 80, COVER_W, COVER_H];

const net = (m, mau, them = 0) =>
  m.w
    ? `<path d="${m.d}" fill="none" stroke="${mau}" stroke-width="${r1(m.w + them)}" stroke-linejoin="round" stroke-linecap="round"/>`
    : `<path d="${m.d}" fill="${mau}" ${them ? `stroke="${mau}" stroke-width="${them}" stroke-linejoin="round"` : ''}/>`;

export function bia(slug) {
  const { dong, co, nen, tranh } = BIA[slug];
  const manh = coverArt(slug, PRINTED_STAGES[slug]).pieces.flat();
  const [day, mat] = [manh, manh];
  const p = (a, b) => `${r1(X + a)} ${r1(Y + b)}`;
  const x3 = xucXac(slug.length * 31);
  const giua = (FRAME.left + FRAME.right) / 2;
  const vien = (o, r) => { const [l, t, pp, d] = [FRAME.left + o, FRAME.top + o, FRAME.right - o, FRAME.bottom - o]; return `M${l + r} ${t}H${pp - r}A${r} ${r} 0 0 0 ${pp} ${t + r}V${d - r}A${r} ${r} 0 0 0 ${pp - r} ${d}H${l + r}A${r} ${r} 0 0 0 ${l} ${d - r}V${t + r}A${r} ${r} 0 0 0 ${l + r} ${t}z`; };
  const y0 = dong.length > 1 ? 122 : 158;
  const lop = 5.5;
  const giayDoc = Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 7; return `M${p(W - 4 + D[0] * t * 0.88, 12 + D[1] * t * 0.88)}V${r1(Y + H - 12 + D[1] * t * 0.88)}`; }).join('');
  const giayNgang = Array.from({ length: 5 }, (_, i) => { const t = (i + 1) / 6; return `M${p(30 + D[0] * t * 0.88, 2 + D[1] * t * 0.88)}H${r1(X + W - 6 + D[0] * t * 0.88)}`; }).join('');
  const chu = (them) => dong.map((t, i) => `<text x="${giua}" y="${y0 + i * co * 0.92}" text-anchor="middle" font-family="Gloock" font-weight="700" font-size="${co}" ${them}>${t}</text>`).join('');
  return [
    `<defs>${dai('nen', [[0, nen[0]], [0.5, nen[1]], [1, nen[2]]], 'x1="0" y1="0" x2="0.72" y2="1"')}${dai('tr', [[0, tranh[0]], [1, tranh[1]]], `gradientUnits="userSpaceOnUse" x1="${ART.left}" y1="${ART.top}" x2="${ART.right}" y2="${ART.bottom}"`)}${dai('gb', [[0, '#f0d9ae'], [1, '#b98d74']], 'x1="0" y1="0" x2="1" y2="0"')}${dai('gt', [[0, '#fff1cf'], [1, '#e8cb9c']], 'x1="0" y1="1" x2="0" y2="0"')}${dai('khe', [[0, MUC, 0.34], [0.55, MUC, 0.1], [1, MUC, 0]], 'x1="0" y1="0" x2="1" y2="0"')}</defs>`,
    // bìa sau
    mang(`M${p(6 + D[0], D[1])}H${r1(X + W + D[0] - 8)}q8 0 8 8V${r1(Y + H + D[1] - 8)}q0 8 -8 8H${r1(X + 60)}V${r1(Y + D[1])}z`, nen[2], lop),
    // ruột giấy: mặt trên và mặt bên
    mang(`M${p(24, 6)}L${p(24 + D[0] * 0.9, 6 + D[1] * 0.9)}H${r1(X + W - 6 + D[0] * 0.9)}L${p(W - 6, 6)}z`, 'url(#gt)', 3.6),
    muc(giayNgang, 1.6, 'opacity=".34"'),
    mang(`M${p(W - 6, 8)}L${p(W - 6 + D[0] * 0.9, 8 + D[1] * 0.9)}V${r1(Y + H - 10 + D[1] * 0.9)}L${p(W - 6, H - 8)}z`, 'url(#gb)', 3.6),
    muc(giayDoc, 1.6, 'opacity=".38"'),
    // đầu gáy
    mang(`M${p(4, 8)}C${p(6, -8)} ${p(22, -24)} ${p(D[0] - 2, D[1] - 1)}H${r1(X + 74 + D[0] * 0.6)}L${p(60, 8)}z`, nen[1], 4),
    `<path d="M${p(16, -4)}C${p(22, -14)} ${p(32, -22)} ${p(46, -29)}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".3"/>`,
    // mặt bìa
    mang(`M${p(10, 0)}H${r1(X + W - 10)}q10 0 10 10V${r1(Y + H - 10)}q0 10 -10 10H${r1(X + 10)}q-10 0 -10 -10V${r1(Y + 10)}q0 -10 10 -10z`, 'url(#nen)', lop),
    `<g transform="translate(${X} ${Y})">`,
    // vệt cọ trên bìa
    `<clipPath id="kb"><rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="9"/></clipPath><g clip-path="url(#kb)">`,
    Array.from({ length: 26 }, () => `<ellipse cx="${r1(x3() * W)}" cy="${r1(x3() * H)}" rx="${r1(50 + x3() * 150)}" ry="${r1(5 + x3() * 16)}" transform="rotate(-24 ${W / 2} ${H / 2})" fill="${x3() > 0.45 ? '#fff' : MUC}" opacity=".045"/>`).join(''),
    `<path d="M${W} 0V${H}H0V${H - 90}C${W * 0.5} ${H - 60} ${W - 90} ${H * 0.6} ${W - 60} 0z" fill="${MUC}" opacity=".13"/>`,
    `<rect width="58" height="${H}" fill="${MUC}" opacity=".2"/><rect x="58" width="40" height="${H}" fill="url(#khe)"/>`,
    `<path d="M13 16V${H - 18}" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".3"/><path d="M72 9H${W - 16}" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".32"/>`,
    '</g>',
    muc(`M56 4V${H - 4}`, 3.6), muc(`M62 6V${H - 6}`, 1.5, 'opacity=".45"'),
    // khung
    `<g fill="none"><path d="${vien(0, 26)}" stroke="${MUC}" stroke-width="10"/><path d="${vien(0, 26)}" stroke="#ffe3a6" stroke-width="5"/><path d="${vien(12, 24)}" stroke="#ffe3a6" stroke-width="2.4" opacity=".7"/></g>`,
    // tranh: bóng, viền mực, màu
    `<g transform="translate(5 7)" opacity=".34">${day.filter((m) => !m.cut).map((m) => net(m, MUC, 7)).join('')}</g>`,
    slug === 'machine-learning' ? '' : `<g>${mat.filter((m) => !m.cut).map((m) => net(m, MUC, 7)).join('')}</g>`,
    mat.map((m) => (m.cut ? net(m, slug === 'machine-learning' ? nen[1] : MUC) : net(m, 'url(#tr)'))).join(''),
    // tên
    `<g transform="translate(4 6)">${chu(`fill="${MUC}" stroke="${MUC}" stroke-width="9" stroke-linejoin="round" opacity=".45"`)}</g>`,
    chu(`fill="${MUC}" stroke="${MUC}" stroke-width="9" stroke-linejoin="round"`), chu('fill="#fff0c9"'),
    `<path d="M${giua - 170} 216H${giua - 20}M${giua + 20} 216H${giua + 170}" stroke="#ffe3a6" stroke-width="3" stroke-linecap="round"/><path d="M${giua} 205l11 11l-11 11l-11 -11z" fill="#ffe3a6" stroke="${MUC}" stroke-width="2.4"/>`,
    '</g>',
    `<rect width="750" height="1000" filter="url(#hat)" opacity=".05" style="mix-blend-mode:multiply"/>`,
  ];
}
/** Tuyết đọng trên cạnh sách, khung 750×170. Mỗi cuốn một đường viền riêng. */
export function muTuyet(seed) {
  const x3 = xucXac(seed);
  const p = (a, b) => `${r1(X + a)} ${r1(Y + b)}`;
  // mép trên gồ nhẹ, từ trái (đầu gáy) sang phải
  const tren = [[38, -52]];
  for (let a = 130; a < 640; a += 95 + x3() * 50) tren.push([a, -56 - x3() * 12]);
  tren.push([672, -56], [704, -30]);
  // mép dưới: xen kẽ chỗ võng và chỗ nhỏ giọt, đi từ phải về trái
  const duoi = [[688, 6]];
  let a = 640;
  while (a > 40) {
    const giot = x3() > 0.42;
    duoi.push([a, giot ? 26 + x3() * 34 : 8 + x3() * 8]);
    a -= 38 + x3() * 34;
    duoi.push([a, 6 + x3() * 8]);
    a -= 30 + x3() * 46;
  }
  duoi.push([8, 30], [-12, 4], [4, -20]);
  const q = [...tren, ...duoi];
  const n = q.length;
  const at = (k) => q[(k + n) % n];
  let d = `M${p(...at(0))}`;
  for (let k = 0; k < n; k += 1) {
    const [e, b, c, f] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    d += `C${p(b[0] + (c[0] - e[0]) / 6, b[1] + (c[1] - e[1]) / 6)} ${p(c[0] - (f[0] - b[0]) / 6, c[1] - (f[1] - b[1]) / 6)} ${p(...c)}`;
  }
  d += 'z';
  return [
    `<defs>${dai('tt', [[0, '#ffffff'], [0.5, '#f1ecff'], [1, '#bfb2e4']])}<clipPath id="ct"><path d="${d}"/></clipPath></defs>`,
    `<path d="${d}" transform="translate(4 9)" fill="${MUC}" opacity=".28"/>`,
    mang(d, 'url(#tt)', 5),
    `<g clip-path="url(#ct)"><path d="M${p(-14, -4)}C${p(120, -16)} ${p(300, -8)} ${p(440, -10)}S${p(650, -8)} ${p(712, -40)}V${r1(Y + 90)}H0z" fill="#a898d6" opacity=".26"/></g>`,
    `<path d="M${p(52, -42)}q60 -8 118 -5M${p(tren[2][0] + 20, -46)}q70 -4 130 -3M${p(590, -47)}h50" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  ];
}

/** Sách mở, khung 1600×800, cùng khuôn với .book ở book.module.css: bìa từ 10 tới 1590, trang giấy từ 24 tới 1576. */
export function sachMo(slug) {
  const { nen } = BIA[slug];
  const lop = (o) => `M${24 + o} ${26 + o * 0.4}H${1576 - o}V${776 - o * 0.4}H${24 + o}z`;
  return [
    `<defs>${dai('nm', [[0, nen[0]], [1, nen[2]]], 'x1="0" y1="0" x2="1" y2="1"')}${dai('to', [[0, '#fdf0d3'], [0.5, '#f7e6c6'], [1, '#efdab4']], 'x1="0" y1="0" x2="1" y2="1"')}${dai('guT', [[0, '#7a4a35', 0], [0.7, '#7a4a35', 0.1], [1, '#4d2a26', 0.4]], 'x1="0" y1="0" x2="1" y2="0"')}${dai('guP', [[0, '#4d2a26', 0.36], [0.3, '#7a4a35', 0.09], [1, '#7a4a35', 0]], 'x1="0" y1="0" x2="1" y2="0"')}</defs>`,
    mang('M20 9H1580q11 0 11 11V780q0 11 -11 11H20q-11 0 -11 -11V20q0 -11 11 -11z', 'url(#nm)', 4),
    `<path d="M20 16H1580" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/>`,
    mang(lop(0), '#c9a67c', 3),
    [5, 9, 13].map((o) => `<path d="M${24 + o} 28V774M${1576 - o} 28V774" stroke="#7a5040" stroke-width="1.3" opacity=".7"/>`).join(''),
    mang('M38 25H1562V775H38z', 'url(#to)', 0),
    `<path d="M38 26V774M1562 26V774" stroke="${MUC}" stroke-width="2.2"/>`,
    `<rect x="620" y="26" width="180" height="749" fill="url(#guT)"/><rect x="800" y="26" width="200" height="749" fill="url(#guP)"/>`,
    muc('M800 26V775', 2.4, 'opacity=".8"'),
    mang('M24 26H1576V776H24z', 'none', 3),
    // dải ruy băng ở đầu và chân gáy
    mang('M786 9H814V26H786z', nen[1], 2.4), mang('M786 775H814V791H786z', nen[1], 2.4),
  ];
}
/** Mặt bàn nhìn từ trên xuống, 1920×1080. */
export function ban() {
  const x3 = xucXac(8);
  const hang = [0, 214, 418, 640, 846, 1080];
  const vanGo = [];
  for (let i = 0; i < 5; i += 1) {
    const [t, d] = [hang[i], hang[i + 1]];
    vanGo.push(`<rect x="-10" y="${t}" width="1940" height="${d - t}" fill="${['#fff', MUC, '#ffb27a', MUC, '#fff'][i]}" opacity="${[0.03, 0.1, 0.05, 0.05, 0.02][i]}"/>`);
    vanGo.push(`<path d="${Array.from({ length: 13 }, () => { const y = t + 14 + x3() * (d - t - 28); const x = x3() * 1920; const L = 140 + x3() * 360; return `M${r1(x)} ${r1(y)}q${r1(L / 2)} ${r1((x3() - 0.5) * 12)} ${r1(L)} ${r1((x3() - 0.5) * 6)}`; }).join('')}" fill="none" stroke="#3f1f1c" stroke-width="2" stroke-linecap="round" opacity=".42"/>`);
    const [mx, my] = [200 + x3() * 1500, (t + d) / 2 + (x3() - 0.5) * 60];
    vanGo.push(`<path d="M${r1(mx - 54)} ${r1(my)}q54 -26 108 0q-54 26 -108 0zM${r1(mx - 28)} ${r1(my)}q28 -12 56 0q-28 12 -56 0z" fill="none" stroke="#3f1f1c" stroke-width="2" opacity=".4"/>`);
    if (i) vanGo.push(muc(`M-10 ${t}H1930`, 3.4), `<path d="M-10 ${t + 5}H1930" stroke="#ffc491" stroke-width="2.4" opacity=".22"/>`);
    const noi = 300 + ((i * 617) % 1300);
    vanGo.push(muc(`M${noi} ${t}V${d}`, 2.8), `<path d="M${noi + 4} ${t + 4}V${d}" stroke="#ffc491" stroke-width="2" opacity=".2"/>`);
  }
  const chi = `<g transform="translate(92 800) rotate(-74)">${mang('M0 -9H250V9H0z', '#e7a94f', 3.4)}<path d="M2 -3H248" stroke="#ffe0a0" stroke-width="4" opacity=".7"/>${mang('M250 -9L290 0L250 9z', '#f3d9b0', 3.4)}${mang('M276 -3.4L290 0L276 3.4z', '#3a2a3c', 2)}${mang('M-26 -9H0V9H-26z', '#c9b3c4', 3.2)}${mang('M-52 -9H-26V9H-52q-7 0 -7 -9t7 -9z', '#d9727e', 3.4)}</g>`;
  return [
    `<defs>${dai('bn', [[0, '#a5674a'], [0.5, '#7d4a41'], [1, '#54323f']], 'x1="0" y1="0" x2="1" y2="1"')}${toa('bs', [[0, '#ffcf8e', 0.6], [0.5, '#ff9f5a', 0.18], [1, '#ff9f5a', 0]])}${toa('bt', [[0.4, '#1b0f1e', 0], [1, '#1b0f1e', 0.66]], 'cx="0.42" cy="0.36" r="0.8"')}</defs>`,
    '<rect width="1920" height="1080" fill="url(#bn)"/>', vanGo,
    '<ellipse cx="260" cy="60" rx="980" ry="640" fill="url(#bs)"/>',
    `<g transform="translate(9 12)" opacity=".35" filter="url(#nhoe2)">${chi.replace(/fill="#[0-9a-f]{6}"/g, `fill="${MUC}"`)}</g>`, chi,
    '<rect width="1920" height="1080" fill="url(#bt)"/><rect width="1920" height="1080" filter="url(#hat)" opacity=".06"/>',
  ];
}
