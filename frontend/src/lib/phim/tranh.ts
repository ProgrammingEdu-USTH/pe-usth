import { BANG, SO_COC, rongKhay, sauKhay, type Bo } from './khung.ts';

const MUC = '#1b0f16';
const net = (d: string, w = 2, mau = MUC, them = '') =>
  `<path d="${d}" fill="none" stroke="${mau}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${them}/>`;
const to = (d: string, mau: string, them = '') => `<path d="${d}" fill="${mau}" ${them}/>`;
const mang = (d: string, mau: string, w = 2.4, them = '') =>
  `<path d="${d}" fill="${mau}" stroke="${MUC}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${them}/>`;
const dai = (id: string, moc: [number, string, number?][], huong = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="ph-${id}" ${huong}>${moc.map(([o, m, a]) => `<stop offset="${o}" stop-color="${m}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
const toa = (id: string, moc: [number, string, number][]) =>
  `<radialGradient id="ph-${id}">${moc.map(([o, m, a]) => `<stop offset="${o}" stop-color="${m}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const m = (id: string) => `url(#ph-${id})`;

export const HOP = ['morning', 'afternoon', 'cups', 'revenue'] as const;
const HOP_MAU: Record<(typeof HOP)[number], [string, string]> = {
  morning: ['#e0aa6c', '#a8683f'],
  afternoon: ['#d08c62', '#8f4f3c'],
  cups: ['#5fa08c', '#2c5a56'],
  revenue: ['#a584c0', '#5a4180'],
};

const NGANG = 'x1="0" y1="0" x2="1" y2="0.25"';
const DEFS = [
  dai('da', [[0, '#f8cfa8'], [0.55, '#eab58d'], [1, '#c98770']], NGANG),
  dai('toc', [[0, '#5b3b38'], [0.4, '#372430'], [1, '#22172a']], 'x1="0" y1="0" x2="1" y2="0.5"'),
  dai('ao', [[0, '#fbe9cb'], [0.6, '#e2c7a8'], [1, '#b89a96']], NGANG),
  dai('tapDe', [[0, '#4f8a78'], [0.6, '#35685f'], [1, '#26474d']], NGANG),
  dai('ban', [[0, '#c98a58'], [0.12, '#b0714a'], [1, '#7d4a37']]),
  dai('mep', [[0, '#e0a26a'], [0.3, '#a8683f'], [1, '#5d3531']]),
  dai('khay', [[0, '#8a5a3c'], [1, '#c48a58']]),
  dai('long', [[0, '#5a3428'], [1, '#7e4d34']]),
  dai('su', [[0, '#fffaf0'], [0.55, '#f3e4cf'], [1, '#c4a798']], 'x1="0" y1="0" x2="1" y2="0"'),
  dai('tien', [[0, '#a9d6a6'], [1, '#6ba37c']], NGANG),
  dai('giay', [[0, '#fffaeb'], [1, '#f1ddb8']], NGANG),
  dai('sat', [[0, '#6f6172'], [0.5, '#4d4155'], [1, '#332a3d']]),
  toa('ma', [[0, '#e2715a', 0.42], [1, '#e2715a', 0]]),
  toa('den', [[0, '#ffe0a0', 0.75], [0.4, '#ffc070', 0.26], [1, '#ff9f56', 0]]),
  toa('bong', [[0, '#1b0f16', 0.55], [0.6, '#1b0f16', 0.34], [1, '#1b0f16', 0]]),
  ...HOP.map((t) => dai(`hop-${t}`, [[0, HOP_MAU[t][0]], [1, HOP_MAU[t][1]]], NGANG)),
].join('');

const KHUON = 'M170 186C168 128 200 96 240 96C280 96 312 128 310 186C310 228 300 262 280 283C266 298 252 306 240 306C228 306 214 298 200 283C180 262 170 228 170 186z';
const THAN = 'M108 560C106 500 104 452 112 412C118 392 132 384 150 378C176 368 196 358 210 342L270 342C284 358 304 368 330 378C348 384 362 392 368 412C376 452 374 500 372 560z';

const mat = (cx: number, ben: string) => `<g data-mat="${ben}">
  <clipPath id="ph-con-${ben}"><path d="M${cx - 15} 208C${cx - 9} 197 ${cx + 8} 196 ${cx + 15} 207C${cx + 8} 217 ${cx - 8} 218 ${cx - 15} 208z"/></clipPath>
  ${to(`M${cx - 15} 208C${cx - 9} 197 ${cx + 8} 196 ${cx + 15} 207C${cx + 8} 217 ${cx - 8} 218 ${cx - 15} 208z`, '#fff6ea')}
  <g clip-path="url(#ph-con-${ben})"><g data-con=""><circle cx="${cx}" cy="207" r="7.6" fill="#4a2c2a"/><circle cx="${cx - 2.4}" cy="204" r="2.3" fill="#fff"/></g></g>
  ${net(`M${cx - 17} 208C${cx - 9} 195 ${cx + 8} 194 ${cx + 17} 206`, 3.6, '#2a1822')}
</g>`;

const DAU = [
  mang('M232 104C200 104 186 74 202 52C218 32 260 32 276 52C290 74 272 104 232 104z', m('toc'), 2.8),
  net('M208 62C224 46 252 46 268 62M204 76C222 58 250 60 266 78M226 92C240 82 254 82 262 88', 1.6, '#a87462', 'opacity=".55"'),
  mang('M164 206C152 124 190 80 240 80C290 80 328 124 316 206C314 232 306 252 296 262C300 276 292 288 284 292L198 292C188 286 180 274 184 262C174 252 166 232 164 206z', m('toc'), 2.8),
].join('');
const CO = [
  mang('M212 268C213 312 212 332 196 352C218 384 262 384 284 352C268 332 267 312 268 268z', m('da'), 2.6),
  to('M210 290C224 314 258 316 270 290L271 306C258 330 226 332 211 314z', '#8c4a48', 'opacity=".38"'),
].join('');
const MAT = [
  mang('M172 196C160 186 154 200 160 218C164 232 172 234 176 228z', m('da'), 2.4),
  mang('M308 196C320 186 326 200 320 218C316 232 308 234 304 228z', '#c08468', 2.4),
  mang(KHUON, m('da'), 2.8),
  `<clipPath id="ph-khuon"><path d="${KHUON}"/></clipPath><g clip-path="url(#ph-khuon)">`,
  to('M286 100C306 160 304 230 262 306L330 320L330 90z', '#a85a5a', 'opacity=".28"'),
  to('M160 90H320V196C306 150 276 134 232 128C206 146 184 164 172 204L160 200z', '#7a3c40', 'opacity=".3"'),
  '</g>',
  '<g data-net-mat="">',
  `<ellipse cx="196" cy="240" rx="22" ry="14" fill="${m('ma')}"/><ellipse cx="284" cy="240" rx="22" ry="14" fill="${m('ma')}"/>`,
  mat(206, 't'),
  mat(274, 'p'),
  '<path data-may-mat="t" fill="none" stroke="#3a232c" stroke-width="4.4" stroke-linecap="round"/><path data-may-mat="p" fill="none" stroke="#3a232c" stroke-width="4.4" stroke-linecap="round"/>',
  net('M241 214C243 226 247 234 245 239C242 243 236 243 232 241', 1.9, '#a05c50', 'opacity=".85"'),
  `<path data-mieng="" fill="#7c2f38" stroke="#7a3038" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`,
  '</g>',
  '<g data-mai="">',
  mang('M172 214C158 190 156 160 164 136C176 100 206 82 240 82C278 82 306 102 316 136C324 162 322 190 308 214C308 176 292 150 232 122C214 148 184 168 172 214z', m('toc'), 2.8),
  net('M232 122C222 104 206 104 190 118M236 118C262 100 290 116 300 142M178 176C176 160 180 146 186 138', 1.7, '#a87462', 'opacity=".5"'),
  '</g>',
  net('M173 200C176 236 186 264 202 281', 3, '#ffe6b8', 'opacity=".5"'),
  '<g data-tua-toc="t">', net('M173 206C166 230 170 246 165 262', 3.2, '#3a2430'), `<circle cx="165" cy="246" r="5.4" fill="#f0c36a" stroke="${MUC}" stroke-width="1.8"/>`, '</g>',
  '<g data-tua-toc="p">', net('M307 206C314 230 310 246 315 262', 3.2, '#3a2430'), `<circle cx="315" cy="246" r="5.4" fill="#f0c36a" stroke="${MUC}" stroke-width="1.8"/>`, '</g>',
].join('');
const AO = [
  mang(THAN, m('ao'), 2.8),
  `<clipPath id="ph-than"><path d="${THAN}"/></clipPath><g clip-path="url(#ph-than)">`,
  mang('M168 412C190 424 290 424 312 412L326 570L154 570z', m('tapDe'), 2.6),
  mang('M168 414L186 366L200 358L186 418zM312 414L294 366L280 358L294 418z', m('tapDe'), 2.4),
  net('M176 424C200 434 280 434 304 424', 1.6, '#a9d0c0', 'opacity=".6"'),
  to('M322 360C350 372 372 384 380 420L380 570L330 570C338 480 336 410 312 372z', '#2a1838', 'opacity=".18"'),
  '</g>',
  mang('M198 348C192 356 186 364 176 368L206 400L240 374L274 400L304 368C294 364 288 356 282 348C264 374 216 374 198 348z', m('ao'), 2.4),
].join('');

const TAY = `<g data-ban-tay="">
  ${mang('M-13 -10C-17 4 -17 16 -13 27C-10 36 -5 38 0 38C6 38 11 35 13 27C17 15 16 2 12 -10z', m('da'), 2.6)}
  ${net('M-5 20L-5 33M3 21L3 34', 1.7, '#9a5f50', 'opacity=".8"')}
</g>`;
const NGON = `<g data-ngon=""><path data-ngon-cai="" d="M-13 2C-22 6 -25 16 -20 22C-15 25 -10 18 -8 10z" fill="#eab58d" stroke="${MUC}" stroke-width="2.4" stroke-linejoin="round"/></g>`;
const canhTay = (ben: string) => `<g data-canh-tay="${ben}">
  <path fill="none" data-net="da" stroke="${MUC}" stroke-width="35"/><path fill="none" data-net="da" stroke="#e9b48c" stroke-width="29.6"/>
  <path fill="none" data-net="ao" stroke="${MUC}" stroke-width="59"/><path fill="none" data-net="ao" stroke="${ben === 't' ? '#f0d9b9' : '#dbbfa2'}" stroke-width="53.6"/>
  <path fill="none" data-net="gap" stroke="${MUC}" stroke-width="2" opacity=".45"/>
  <circle data-khop="" r="26" fill="${ben === 't' ? '#f0d9b9' : '#dbbfa2'}"/>
  ${TAY}
</g>`;

const cocVe = (i: number) => [
  i % 3 === 0 ? `<g data-khoi="${i}">${net('M-5 -38C-10 -45 1 -49 -4 -57M5 -39C0 -46 10 -51 5 -58', 2.6, '#fff4df', 'opacity=".55"')}</g>` : '',
  net('M13 -25q14 -2 11.5 9q-2.5 10 -15 8.5', 6.4),
  net('M13 -25q14 -2 11.5 9q-2.5 10 -15 8.5', 2.6, '#f0dfca'),
  mang('M-17 -31C-17 -14 -14 -4 -8 0H8C14 -4 17 -14 17 -31z', m('su'), 2.3),
  to('M-16.6 -21C-10 -17 10 -17 16.6 -21L15 -13C9 -9 -9 -9 -15 -13z', '#d98a5c'),
  `<ellipse cx="0" cy="-31" rx="17" ry="5.6" fill="#fff8ec" stroke="${MUC}" stroke-width="2.3"/><ellipse cx="0" cy="-30.4" rx="13" ry="3.7" fill="#7a4630"/>`,
  net('M-7 -31C-3 -33 3 -33 5 -31', 1.8, '#d9a274'),
].join('');

const khayVe = (bo: Bo, cot: number, nhan: string) => {
  const B = BANG[bo];
  const w = rongKhay(B, cot) / 2;
  const h = sauKhay(B) / 2;
  const v = B.sat[0] * 0.55;
  const day = 13;
  const co = bo === 'rong' ? 22 : 20;
  return [
    mang(`M${-w + 8} ${-h}H${w - 8}C${w - 2} ${-h} ${w - 1} ${-h + 3} ${w} ${-h + 8}L${w + 5} ${h - 6}C${w + 6} ${h} ${w + 2} ${h + 2} ${w - 4} ${h + 2}H${-w + 4}C${-w - 2} ${h + 2} ${-w - 6} ${h} ${-w - 5} ${h - 6}L${-w} ${-h + 8}C${-w + 1} ${-h + 3} ${-w + 2} ${-h} ${-w + 8} ${-h}z`, m('khay'), 2.6),
    mang(`M${-w + v + 4} ${-h + v}H${w - v - 4}L${w - v + 3} ${h - v - 2}H${-w + v - 3}z`, m('long'), 2),
    net(`M${-w + v + 8} ${-h + v + 4}H${w - v - 8}`, 3, MUC, 'opacity=".3"'),
    mang(`M${-w - 5} ${h - 5}C${-w - 5} ${h + 2} ${-w} ${h + 2} ${-w + 4} ${h + 2}H${w - 4}C${w} ${h + 2} ${w + 5} ${h + 2} ${w + 5} ${h - 5}L${w + 3} ${h + day + 4}C${w + 2} ${h + day + 9} ${w - 2} ${h + day + 10} ${w - 6} ${h + day + 10}H${-w + 6}C${-w + 2} ${h + day + 10} ${-w - 2} ${h + day + 9} ${-w - 3} ${h + day + 4}z`, '#a86f45', 2.4),
    net(`M${-w} ${h + 5}H${w}`, 2, '#ffd3a0', 'opacity=".5"'),
    `<text x="${cot === 4 ? -w + 14 : w - 14}" y="${h + day + 5}" text-anchor="${cot === 4 ? 'start' : 'end'}" font-size="${co}" fill="#ffeed2">${nhan}</text>`,
  ].join('');
};

const tienVe = [
  mang('M-22 -11C-8 -14 8 -8 22 -11L22 11C8 14 -8 8 -22 11z', m('tien'), 2.1),
  net('M-17 -7.5C-6 -10 6 -5 17 -7.5L17 7.5C6 10 -6 5 -17 7.5z', 1.2, '#3f7a55'),
  '<text y="6" text-anchor="middle" font-size="17" fill="#173a26">15</text>',
].join('');

const hopSau = [
  mang('M-62 -88H62L70 -76H-70z', '#2a191b', 2.4),
  mang('M-62 -88L-84 -104L-66 -106L-50 -90z', '#8d5f43', 2.3),
  mang('M62 -88L84 -104L66 -106L50 -90z', '#7b4f3b', 2.3),
].join('');
const hopTruoc = (t: (typeof HOP)[number]) => [
  mang('M-71 -77H71L66 0C40 3 -40 3 -66 0z', m(`hop-${t}`), 2.6),
  mang('M-71 -77H71L74 -68C40 -64 -40 -64 -74 -68z', HOP_MAU[t][0], 2.2),
  net('M-64 -58L-60 -8', 3, '#fff0d0', 'opacity=".35"'),
  to('M36 -66C52 -66 64 -67 71 -68L66 0C56 1 44 2 34 2z', '#1b0f2a', 'opacity=".16"'),
  mang('M-59 -53C-30 -55 30 -51 59 -53L58 -18C30 -16 -30 -20 -58 -18z', '#fff6e3', 1.9),
  `<circle cx="-52" cy="-47" r="2.2" fill="${MUC}" opacity=".5"/><circle cx="52" cy="-47" r="2.2" fill="${MUC}" opacity=".5"/>`,
  `<text y="-28" text-anchor="middle" font-size="${t.length > 8 ? 17.5 : 21}" fill="#2b1512" font-family="'JetBrains Mono', ui-monospace, Menlo, monospace" font-weight="600">${t}</text>`,
].join('');
const keoSau = [
  mang('M-84 -84H84L90 -74V-30H-90V-74z', '#241619', 2.6),
  net('M-29 -80V-34M29 -80V-34', 3, '#5a4650'),
  net('M-84 -76H84', 2, '#6b5a66', 'opacity=".8"'),
].join('');
const keoTruoc = [
  mang('M-92 -44H92L88 0C50 3 -50 3 -88 0z', m('sat'), 2.6),
  net('M-86 -38H86', 2, '#cbbcc6', 'opacity=".5"'),
  mang('M-80 -33H-12V-10H-80z', '#fff6e3', 1.6),
  '<text x="-46" y="-15" font-size="18" text-anchor="middle" fill="#2b1512">ngăn kéo</text>',
  '<text data-keo="" x="80" y="-10" font-size="32" text-anchor="end" fill="#ffe9b8">0</text>',
].join('');

const giayVe = [
  `<path data-giay="" fill="${m('giay')}" stroke="${MUC}" stroke-width="2.2" stroke-linejoin="round"/>`,
  '<text y="11" text-anchor="middle" font-size="33" fill="#3a1f1a"/>',
].join('');

type Bong = readonly [rong: number, cao: number, y?: number];
function vatVe(id: string, ruot: string, bong?: Bong, them = '') {
  const [rx, ry, y = 0] = bong ?? [0, 0];
  return `<g data-vat="${id}" ${them}>${bong ? `<ellipse data-bong="" cx="0" cy="${y}" rx="${rx}" ry="${ry}" fill="${m('bong')}"/>` : ''}<g data-than="">${ruot}</g></g>`;
}
const lap = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

export function veCanh(bo: Bo): string {
  const B = BANG[bo];
  const { w, h, mat: my0 } = B;
  const [nx, ny, nw] = B.nen;
  const tl = nw / 2400;
  const [mx, my, mw] = B.may;
  const mh = mw * (300 / 340);
  const ANH = '/quan-may/phim';
  const phai = nx + nw;
  const hep = bo === 'hep';
  const nghieng = lap(15, (i) => {
    const x = w * (i - 1) / 12;
    return `M${(w / 2 + (x - w / 2) * 0.82).toFixed(1)} ${my0 + 9}L${(w / 2 + (x - w / 2) * 1.35).toFixed(1)} ${h}`;
  });
  const den = ([[712, 200, 330], [1640, 200, 330], [1170, 160, 300]] as const)
    .map(([x, y, r], i) => `<circle data-den="${i}" cx="${nx + x * tl}" cy="${ny + y * tl}" r="${r * tl}" fill="${m('den')}" opacity=".6"/>`)
    .join('');
  const hat = lap(34, (i) => `M${(i * 97) % 430} ${((i * 173) % 400) + 4}l-7 ${26 + (i % 3) * 9}`);
  return `<defs>${DEFS}
    <clipPath id="ph-sau"><rect x="${nx}" y="${ny}" width="${nw}" height="${my0 + 5 - ny}"/></clipPath>
    <clipPath id="ph-kinh"><path d="M1890 186H2070V346H1890zM2104 186H2280V346H2104zM1890 366H2070V560H1890zM2104 366H2280V560H2104z"/></clipPath></defs>
  <g data-ong="">
    <image href="${ANH}/nen.webp" x="${nx}" y="${ny}" width="${nw}" height="${nw * (1160 / 2400)}"/>
    <g transform="translate(${nx} ${ny}) scale(${tl})">
      <g clip-path="url(#ph-kinh)" data-mua="" style="visibility:hidden"><rect x="1870" y="170" width="440" height="420" fill="#26304f" opacity=".62"/>
        <g transform="translate(1880 176)"><path data-hat="" d="${hat}" fill="none" stroke="#c4d8f2" stroke-width="3" stroke-linecap="round" opacity=".75"/><path data-hat="" d="${hat}" fill="none" stroke="#c4d8f2" stroke-width="3" stroke-linecap="round" opacity=".75"/></g></g>
      <g transform="translate(757 260)"><rect x="6" y="6" width="243" height="168" rx="4" fill="#233b3a"/>
        <text x="127" y="${hep ? 62 : 58}" font-size="${hep ? 46 : 40}" text-anchor="middle" fill="#f3e7d6">${hep ? 'mỗi cốc' : 'hôm nay'}</text>
        <text x="127" y="${hep ? 132 : 128}" font-size="${hep ? 72 : 48}" text-anchor="middle" fill="#ffd9a0">${hep ? '15k' : 'mỗi cốc 15k'}</text></g>
    </g>${den}
    <g data-linh="">
      <g data-than-nguoi=""><g data-tho="">${AO}</g><g data-dau="">${DAU}<g data-co="">${CO}</g>${MAT}</g></g>
    </g>
    <rect x="${nx}" y="${my0}" width="${phai - nx}" height="${h - my0 + 120}" fill="${m('ban')}" stroke="${MUC}" stroke-width="2.6"/>
    <path d="${nghieng}" stroke="#5e3527" stroke-width="2" opacity=".4" fill="none"/>
    <rect x="${nx}" y="${my0 + 1}" width="${phai - nx}" height="9" fill="#e9b27a" opacity=".55"/>
    <ellipse cx="${B.giua}" cy="${my0 + (h - my0) * 0.4}" rx="${w * 0.42}" ry="${(h - my0) * 0.36}" fill="${m('den')}" opacity=".42"/>
    <g data-may=""><g data-may-than="">
      <image href="${ANH}/nhanh.webp" x="${mx}" y="${my}" width="${mw}" height="${mh}"/><image data-may-loi="" href="${ANH}/nhanh-loi.webp" x="${mx}" y="${my}" width="${mw}" height="${mh}" style="visibility:hidden"/>
      <rect data-kinh="" x="${mx + mw * 0.115}" y="${my + mh * 0.123}" width="${mw * 0.77}" height="${mh * 0.55}" rx="4" fill="#1d3b40"/>
      <path d="M${mx + mw * 0.15} ${my + mh * 0.14}h${mw * 0.2}l${-mw * 0.13} ${mh * 0.5}h${-mw * 0.08}z" fill="#fff" opacity=".06"/>
      <g data-dau-nhac=""><text x="${mx + mw * 0.16}" y="${my + mh * 0.25}" font-size="${mw * 0.09}" fill="#7fd9bb" font-family="monospace" font-weight="700">&gt;<tspan data-con-tro="">_</tspan></text></g>
      <text data-nhan-may="" x="${mx + mw * 0.54}" y="${my + mh * 0.24}" font-size="${mw * 0.088}" fill="#a9cfc6" text-anchor="middle" style="visibility:hidden">doanh thu</text>
      <text data-man="${mw}" data-goc="${my}" data-cao="${mh}" x="${mx + mw * 0.5}" y="${my + mh * 0.5}" text-anchor="middle" font-size="${mw * 0.2}" fill="#b6f5dc"/>
    </g></g>
    <g data-boc-tay="">${canhTay('t')}</g><g data-boc-tay="">${canhTay('p')}</g>
    <g data-moc-sau=""/>
    ${vatVe('khaySang', khayVe(bo, 4, 'Sáng'), [rongKhay(B, 4) * 0.6, sauKhay(B) * 0.68, 10])}
    ${vatVe('khayChieu', khayVe(bo, 3, 'Chiều'), [rongKhay(B, 3) * 0.61, sauKhay(B) * 0.68, 10])}
    ${lap(SO_COC, (i) => vatVe(`coc${i}`, cocVe(i), [21, 6.5, -1]))}
    ${HOP.map((t) => vatVe(`hop-${t}`, hopSau, [98, 17, -4])).join('')}
    ${vatVe('keo', keoSau, [116, 18, -4])}
    ${lap(SO_COC, (i) => vatVe(`tien${i}`, tienVe))}
    ${vatVe('keo', keoTruoc)}
    <g data-moc-truoc=""/>
    ${lap(8, (i) => vatVe(`so${i}`, giayVe, undefined, `data-so="so${i}"`))}
    <g data-boc-ngon="">${NGON}</g><g data-boc-ngon="">${NGON}</g>
    ${HOP.map((t) => vatVe(`hop-${t}`, hopTruoc(t))).join('')}
    <rect data-toi="" x="${nx}" y="${ny}" width="${phai - nx}" height="${h - ny + 120}" fill="#141531" opacity="0"/>
  </g>`;
}

type Diem = readonly [number, number];
export function gapTay(vai: Diem, tay: Diem, ben: -1 | 1): { da: string; ao: string; gap: string; goc: number; co: Diem } {
  const [L1, L2] = [146, 150];
  let [dx, dy] = [tay[0] - vai[0], tay[1] - vai[1]];
  const d0 = Math.hypot(dx, dy) || 1;
  const d = Math.max(40, Math.min(L1 + L2 - 2, d0));
  dx /= d0;
  dy /= d0;
  const co: Diem = [vai[0] + dx * d, vai[1] + dy * d];
  const doc = (L1 * L1 + d * d - L2 * L2) / (2 * d);
  const cao = Math.sqrt(Math.max(0, L1 * L1 - doc * doc));
  const ra = (Math.atan2(dx * ben, dy) * 180) / Math.PI;
  const t = Math.max(0, Math.min(1, (ra - 25) / 60));
  const lat = 1 - 2 * t * t * (3 - 2 * t);
  const kh: Diem = [vai[0] + dx * doc + dy * ben * cao * lat, vai[1] + dy * doc - dx * ben * cao * lat];
  const goc = Math.atan2(co[1] - kh[1], co[0] - kh[0]);
  const tai = (a: Diem, b: Diem, u: number) => `${(a[0] + (b[0] - a[0]) * u).toFixed(1)} ${(a[1] + (b[1] - a[1]) * u).toFixed(1)}`;
  const [cx, cy] = [kh[0] + (co[0] - kh[0]) * 0.5, kh[1] + (co[1] - kh[1]) * 0.5];
  const [nx, ny] = [-Math.sin(goc) * 22, Math.cos(goc) * 22];
  return {
    da: `M${tai(kh, co, 0.3)}L${tai(kh, co, 0.92)}`,
    ao: `M${tai(vai, kh, 0)}L${tai(vai, kh, 0.6)}Q${tai(kh, co, 0)} ${tai(kh, co, 0.34)}L${tai(kh, co, 0.42)}`,
    gap: `M${(cx + nx).toFixed(1)} ${(cy + ny).toFixed(1)}L${(cx - nx).toFixed(1)} ${(cy - ny).toFixed(1)}`,
    goc: (goc * 180) / Math.PI - 90,
    co,
  };
}
