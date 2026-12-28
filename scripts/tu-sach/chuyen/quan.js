const RONG = 2000,
  CAO = 900,
  LEN = 150;
let so = 7;
const rnd = (a = 1, b) => {
  so = (so * 16807) % 2147483647;
  const t = (so - 1) / 2147483646;
  return b === undefined ? t * a : a + t * (b - a);
};
const chon = (a) => a[Math.floor(rnd(a.length))];
const mo = (px, fn) => {
  g.save();
  g.filter = `blur(${px}px)`;
  fn();
  g.restore();
};
const bong = (d, op = 0.28, px = 8) => mo(px, () => F(d, '#2a1640', { op }));
const sang = [];
const ANH_SANG = {
  dem: { nen: '#9d94b4', den: 1, khung: '#4d5a86', kinh: '#ffd58a' },
  sang: { nen: '#fff3e6', den: 0, khung: '#cfe6ee', kinh: '#fff6dd' },
  chieu: { nen: '#ffdcb8', den: 0.35, khung: '#f3b98a', kinh: '#ffe9b8' },
};

function laCay(x, y, rx, ry, n, mau, s) {
  for (let i = 0; i < n; i++) {
    const lop = Math.min(2, Math.floor((i / n) * 3)),
      a = rnd(6.283),
      k = Math.sqrt(rnd()) * (1 - lop * 0.12);
    const X = x + Math.cos(a) * rx * k,
      Y = y + Math.sin(a) * ry * k - lop * ry * 0.12,
      q = rnd(-1.1, 1.1),
      l = s * rnd(0.8, 1.3);
    at(X, Y, q, 1, 1, () => P(`M0 ${l}Q${-l * 0.62} 0 0 ${-l}Q${l * 0.62} 0 0 ${l}Z`, mau[lop], { w: 1.8 }));
  }
}
function chau(x, y, s, c, la = ['#33544f', '#46706a', '#6d9384']) {
  P(`M${x - 22 * s} ${y - 34 * s}h${44 * s}l${-6 * s} ${34 * s}h${-32 * s}z`, c, { w: 3 });
  P(R(x - 26 * s, y - 42 * s, 52 * s, 12 * s, 3), c, { w: 3 });
  F(R(x - 18 * s, y - 28 * s, 8 * s, 24 * s), '#fff', { op: 0.2 });
  laCay(x, y - 72 * s, 40 * s, 34 * s, 44, la, 12 * s);
}
function hu(x, y, w, h, c, nap = '#e9dcc4') {
  P(R(x, y - h, w, h, 7), c, { w: 2.6 });
  F(R(x + 4, y - h + 6, w * 0.2, h - 14, 3), '#fff', { op: 0.35 });
  P(R(x - 2, y - h - 10, w + 4, 12, 3), nap, { w: 2.4 });
  P(R(x + w * 0.16, y - h * 0.62, w * 0.68, h * 0.32, 2), '#fff6e0', { w: 1.6 });
}
function coc(x, y, s, c = '#f7efe2') {
  const quai = `M${x + 17 * s} ${y - 20 * s}q${13 * s} ${-2 * s} ${9 * s} ${9 * s}q${-3 * s} ${6 * s} ${-10 * s} ${4 * s}`;
  N(quai, 5 * s);
  N(quai, 2.4 * s, c);
  P(`M${x - 18 * s} ${y - 27 * s}h${36 * s}l${-4 * s} ${27 * s}h${-28 * s}z`, c, { w: 2.4 });
  F(`M${x + 6 * s} ${y - 26 * s}h${11 * s}l${-4 * s} ${25 * s}h${-9 * s}z`, '#2a1640', { op: 0.13 });
}
function sachDung(x, y, ds) {
  for (const [c, w, h] of ds) {
    P(R(x, y - h, w, h, 2), c, { w: 2.4 });
    N(`M${x + 4} ${y - h + 14}h${w - 8}M${x + 4} ${y - h + 20}h${w - 8}`, 1.8, '#fff3dc', { op: 0.8 });
    x += w + 1;
  }
}
function vanKe(x, y, w) {
  bong(R(x + 4, y + 12, w, 34), 0.32, 8);
  P(R(x, y, w, 15, 2), '#94603f', { w: 3 });
  F(R(x + 2, y + 2, w - 4, 4), '#fff', { op: 0.22 });
  for (const a of [x + 36, x + w - 52]) P(`M${a} ${y + 15}h16v22l-16 -20z`, '#6e4530', { w: 2.4 });
}
function ke(x, y) {
  vanKe(x, y, 380);
  vanKe(x, y + 156, 380);
  hu(x + 18, y, 46, 70, '#a5593d');
  hu(x + 74, y, 42, 60, '#e2b45f');
  hu(x + 126, y, 46, 76, '#5c8d80');
  for (let i = 0; i < 3; i++) coc(x + 210 + i * 44, y, 1.05, i % 2 ? '#f7efe2' : '#e8c9a6');
  chau(x + 344, y, 0.56, '#b9604a');
  const d = y + 156;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) coc(x + 38 + i * 42 + r * 20, d - r * 28, 0.98, chon(['#f7efe2', '#efd9bd', '#d9a7a0']));
  sachDung(x + 178, d, [
    ['#c9503f', 22, 82],
    ['#efb84a', 18, 72],
    ['#4f86b5', 24, 90],
    ['#5fa38a', 18, 78],
    ['#8c6bb1', 22, 68],
  ]);
  hu(x + 310, d, 46, 58, '#d9b48a');
}
function bang(x, y, w, h, ve) {
  bong(R(x + 10, y + 12, w, h), 0.35, 10);
  P(R(x, y, w, h, 4), '#8c5a3a', { w: 3.6 });
  F(R(x + 4, y + 4, w - 8, 8), '#fff', { op: 0.2 });
  P(R(x + 16, y + 16, w - 32, h - 32), '#33463f', { w: 2.6 });
  g.save();
  g.clip(PT(R(x + 18, y + 18, w - 36, h - 36)));
  for (let i = 0; i < 9; i++) mo(9, () => F(C(x + rnd(w), y + rnd(h), rnd(30, 80), rnd(8, 20)), '#fff', { op: 0.05 }));
  g.restore();
  ve?.(x + 16, y + 16, w - 32, h - 32);
}
function cuaSo(x, y, w, h, gio) {
  const A = ANH_SANG[gio];
  bong(R(x - 22, y - 14, w + 50, h + 46), 0.3, 12);
  P(R(x - 26, y - 24, w + 52, h + 44), '#8a5a42', { w: 3.6 });
  F(R(x - 22, y - 21, w + 44, 8), '#fff', { op: 0.2 });
  P(R(x, y, w, h), A.khung, { w: 3 });
  g.save();
  g.clip(PT(R(x, y, w, h)));
  const xa =
    gio === 'dem' ? ['#465172', '#3e4767', '#4b5678', '#3b4463'] : gio === 'chieu' ? ['#c98a72', '#b57766', '#d29a7c', '#a86c62'] : ['#9fc3c9', '#8fb5be', '#aacdd0', '#86aab6'];
  [
    [0, 0.42, 0.32],
    [0.27, 0.28, 0.28],
    [0.5, 0.48, 0.26],
    [0.72, 0.34, 0.3],
  ].forEach(([a, b, c], k) => {
    F(R(x + a * w, y + b * h, c * w, h), xa[k]);
    for (let i = 0; i < 9; i++) if (rnd() < 0.62) F(R(x + a * w + 12 + (i % 3) * 26, y + b * h + 18 + Math.floor(i / 3) * 40, 13, 20), A.kinh, { op: gio === 'dem' ? 1 : 0.6 });
  });
  if (gio === 'dem')
    for (let i = 0; i < 9; i++) mo(3, () => F(C(x + rnd(20, w - 20), y + rnd(h * 0.74, h * 0.96), rnd(8, 18)), chon(['#ffcf8a', '#ff9a70', '#9fd0ff']), { op: 0.55 }));
  g.restore();
  for (const d of [`M${x + w / 2} ${y}v${h}`, `M${x} ${y + h * 0.36}h${w}`]) {
    N(d, 13);
    N(d, 8, '#a56f50');
  }
  for (const s of [0, 1]) {
    const a = s ? x + w + 16 : x - 16,
      f = s ? -1 : 1;
    P(`M${a} ${y - 14}h${f * 86}q${-f * 4} 130 ${-f * 56} 200q${-f * 16} 28 ${-f * 30} 34z`, '#c9604f', { w: 3 });
    N(`M${a + f * 26} ${y - 8}q0 120 ${-f * 8} 200M${a + f * 52} ${y - 8}q-2 110 ${-f * 22} 168`, 2, INK, { op: 0.45 });
    P(`M${a} ${y + 184}l${f * 36} -8l${f * 2} 14l${-f * 38} 10z`, '#f0c26a', { w: 2.4 });
  }
  N(`M${x - 48} ${y - 16}h${w + 96}`, 9);
  N(`M${x - 48} ${y - 16}h${w + 96}`, 4.5, '#d8b07a');
  P(R(x - 40, y + h + 14, w + 80, 20, 3), '#b57a55', { w: 3.2 });
  F(R(x - 38, y + h + 16, w + 76, 5), '#fff', { op: 0.25 });
  chau(x + w - 20, y + h + 14, 0.66, '#4f86a5');
  sang.push([x + w / 2, y + h / 2, w * 1.5, h * 1.3, gio === 'dem' ? '#5a68a8' : '#fff2d2', gio === 'dem' ? 0.3 : 0.5]);
}
function dongHo(x, y, r, gio, phut) {
  bong(C(x + 6, y + 8, r), 0.32, 7);
  P(C(x, y, r), '#a86c4c', { w: 3.4 });
  P(C(x, y, r - 9), '#fff6e0', { w: 2.4 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    N(`M${x + Math.sin(a) * (r - 14)} ${y - Math.cos(a) * (r - 14)}L${x + Math.sin(a) * (r - (i % 3 ? 18 : 22))} ${y - Math.cos(a) * (r - (i % 3 ? 18 : 22))}`, i % 3 ? 2 : 3.4);
  }
  const kim = (a, l, w, c) => N(`M${x} ${y}L${x + Math.sin(a) * l} ${y - Math.cos(a) * l}`, w, c);
  kim(((gio + phut / 60) / 12) * 6.283, r * 0.42, 5, INK);
  kim((phut / 60) * 6.283, r * 0.62, 3.6, '#c9503f');
  P(C(x, y, 4), '#c9503f', { w: 2 });
}
function denTreo(x, y) {
  N(`M${x} 0V${y - 40}`, 3.2);
  P(`M${x - 12} ${y - 44}h24l34 44h-92z`, '#3f7d74', { w: 3.2 });
  F(`M${x - 8} ${y - 41}h10l10 38h-34z`, '#fff', { op: 0.22 });
  P(`M${x - 46} ${y}h92l-4 9h-84z`, '#e8d6b0', { w: 2.6 });
  P(C(x, y + 13, 17, 12), '#fff6da', { w: 2.4 });
  sang.push([x, y + 30, 330, 280, '#ffc27a', 0.95, 1], [x, y + 170, 520, 480, '#ffb06a', 0.5, 1], [x, Q + 20, 480, 170, '#ffbe7c', 0.6, 1]);
}
function dayDen(y) {
  let d = `M-20 ${y}`;
  for (let i = 0; i < 8; i++) d += 'q150 54 300 0';
  N(d, 2.4);
  for (let i = 0; i < 36; i++) {
    const x = i * 62 - 6,
      u = ((x + 20) % 300) / 300,
      Y = y + 4 * 27 * u * (1 - u) + 7;
    P(C(x, Y, 6.4, 8), '#fff0c0', { w: 1.8 });
    sang.push([x, Y + 6, 50, 44, '#ffbf6e', 0.55, 1]);
  }
}
function tuong(mau) {
  so = 17;
  F(R(-20, 0, RONG + 40, 1100), mau.tuong);
  for (let i = 0; i < 40; i++) mo(18, () => F(C(rnd(RONG), rnd(100, 600), rnd(40, 130), rnd(20, 70)), chon(['#fff', '#7a4a3c', '#5a2f4e']), { op: rnd(0.03, 0.08) }));
  for (let i = 0; i < 14; i++) N(`M${rnd(RONG)} ${rnd(170, 540)}q${rnd(4, 14)} ${rnd(-4, 6)} ${rnd(16, 34)} ${rnd(-3, 3)}`, 1.8, INK, { op: 0.28 });
  P(R(-20, 560, RONG + 40, 600), mau.op, { w: 3.2 });
  for (let i = 0; i < 52; i++) N(`M${i * 40 + rnd(-2, 2)} 574V${Q + 20}`, 2, INK, { op: 0.4 });
  mo(5, () => F(R(-20, 574, RONG + 40, 26), '#2a1640', { op: 0.22 }));
  P(R(-20, 548, RONG + 40, 24), mau.nep, { w: 3 });
  F(R(-20, 550, RONG + 40, 6), '#fff', { op: 0.2 });
}
function matQuay() {
  so = 29;
  bong(R(-20, Q - 14, RONG + 40, 24), 0.42, 9);
  P(R(-20, Q, RONG + 40, 84), '#c98a58', { w: 3.8 });
  F(R(-20, Q + 3, RONG + 40, 8), '#fff', { op: 0.28 });
  for (let i = 0; i < 44; i++) N(`M${rnd(RONG)} ${rnd(Q + 16, Q + 76)}q${rnd(20, 60)} ${rnd(-4, 4)} ${rnd(60, 150)} ${rnd(-2, 2)}`, 1.7, '#7c4a36', { op: 0.5 });
  P(R(-20, Q + 84, RONG + 40, 20), '#a5683f', { w: 3.4 });
  F(R(-20, Q + 86, RONG + 40, 5), '#fff', { op: 0.2 });
  P(R(-20, Q + 104, RONG + 40, 240), '#7a4634', { w: 3.4 });
  mo(6, () => F(R(-20, Q + 106, RONG + 40, 34), '#2a1640', { op: 0.38 }));
  for (let i = 0; i < 27; i++) N(`M${i * 78 + rnd(-3, 3)} ${Q + 110}V1100`, 2.4, INK, { op: 0.55 });
}
function mayPha(x, y = Q + 34) {
  bong(C(x + 134, y + 4, 160, 16), 0.42, 7);
  P(R(x, y - 176, 268, 150, 12), '#cfd3de', { w: 3.6 });
  F(R(x + 6, y - 170, 256, 22, 8), '#fff', { op: 0.5 });
  F(R(x + 206, y - 150, 56, 120, 8), '#2a1640', { op: 0.16 });
  P(R(x + 14, y - 26, 240, 24, 4), '#8d93a6', { w: 3.2 });
  P(R(x + 30, y - 206, 208, 32, 6), '#b3493f', { w: 3.4 });
  F(R(x + 34, y - 203, 200, 7), '#fff', { op: 0.28 });
  for (let i = 0; i < 4; i++) coc(x + 60 + i * 46, y - 206, 0.86);
  P(R(x + 26, y - 146, 216, 44, 6), '#5b6076', { w: 2.8 });
  for (let i = 0; i < 3; i++) P(C(x + 58 + i * 42, y - 124, 12), ['#efb84a', '#e9dcc4', '#5fa38a'][i], { w: 2.4 });
  P(C(x + 208, y - 124, 17), '#fff6e0', { w: 2.6 });
  N(`M${x + 208} ${y - 124}l8 -9`, 2.6);
  for (const a of [84, 182]) {
    P(R(x + a - 20, y - 100, 40, 18, 3), '#3b3f52', { w: 2.8 });
    N(`M${x + a - 9} ${y - 82}v10M${x + a + 9} ${y - 82}v10`, 4);
  }
  N(`M${x + 262} ${y - 138}h18v66`, 6);
  N(`M${x + 262} ${y - 138}h18v66`, 2.6, '#dfe3ec');
}
