const INK = '#2b1a35',
  DA = '#f3c69f',
  Q = 770;
let g;
const dung = (c) => {
  g = c;
};
const r2 = (n) => Math.round(n * 100) / 100;
const PT = (d) => (typeof d === 'string' ? new Path2D(d) : d);
function P(d, fill, o = {}) {
  const p = PT(d);
  g.save();
  if (o.op != null) g.globalAlpha *= o.op;
  if (fill && fill !== 'none') {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (o.sh) {
    g.save();
    g.clip(p);
    g.globalAlpha *= o.shop ?? 0.17;
    g.fillStyle = o.shc || '#2a1640';
    g.fill(PT(o.sh));
    g.restore();
  }
  if (o.s !== 0) {
    g.strokeStyle = o.s || INK;
    g.lineWidth = o.w ?? 3.4;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke(p);
  }
  g.restore();
}
const F = (d, f, o = {}) => P(d, f, { ...o, s: 0 }),
  N = (d, w = 3, c = INK, o = {}) => P(d, null, { ...o, s: c, w });
const R = (x, y, w, h, r = 0) =>
  r
    ? `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
    : `M${x} ${y}h${w}v${h}h${-w}z`;
const C = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
function at(x, y, q, sx, sy, fn) {
  g.save();
  g.translate(x, y);
  if (q) g.rotate(q);
  if (sx !== 1 || sy !== 1) g.scale(sx, sy);
  fn();
  g.restore();
}
function chu(s, x, y, co, c, o = {}) {
  g.save();
  g.font = `${o.dam || 700} ${co}px ${o.p || 'BVP'}`;
  g.textAlign = o.a || 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = c;
  if (o.op != null) g.globalAlpha *= o.op;
  if (o.max) {
    const w = g.measureText(s).width;
    if (w > o.max) g.font = `${o.dam || 700} ${(co * o.max) / w}px ${o.p || 'BVP'}`;
  }
  g.fillText(s, x, y);
  g.restore();
}
const kep = (a, b = 0, c = 1) => Math.max(b, Math.min(c, a)),
  tron = (a, b, t) => a + (b - a) * t;
function mix(a, b, t) {
  if (typeof b === 'number') return tron(a ?? b, b, t);
  if (Array.isArray(b)) return b.map((v, i) => mix(a?.[i], v, t));
  if (b && typeof b === 'object') {
    const o = { ...a };
    for (const k in b) o[k] = mix(a?.[k], b[k], t);
    return o;
  }
  return t > 0.45 ? b : (a ?? b);
}
const quay = (x, y, q) => [x * Math.cos(q) - y * Math.sin(q), x * Math.sin(q) + y * Math.cos(q)];

const LINH = { toc: '#3b2740', sang: '#6a4a63', ao: '#f7e8cc', ao2: '#e2c9a2', tap: '#2f8a66', tap2: '#236b52', khan: '#d2503f', da: DA };
const TU = { toc: '#b9b4c4', sang: '#e3dfea', ao: '#8a63ad', ao2: '#6d4b8f', khan: '#efc46b', da: '#efbf9b', kinh: 1, tu: 1 };
const KHACH = {
  an: { kieu: 'ngan', toc: '#4a3228', sang: '#7a5642', ao: '#4f86b5', ao2: '#dfeaf2', da: '#efbf95' },
  mai: { kieu: 'dai', toc: '#5b2f3a', sang: '#8a5560', ao: '#e2a63f', ao2: '#fff3dc', da: '#f6cda8' },
  bach: { kieu: 'mu', toc: '#33304a', sang: '#5f5b80', mu: '#c9503f', ao: '#5c8d80', ao2: '#e6efe4', da: '#e9b58a' },
};
function tocKhach(v, t, c) {
  if (v.kieu === 'dai') {
    P(`M-80 -58C-90 -142 -42 -160 0 -160C42 -160 90 -142 80 -58C76 -84 66 -104 ${40 + c} -116C${10 + c} -92 -30 -86 -62 -92C-72 -84 -77 -72 -80 -58Z`, v.toc, {
      sh: 'M46 -164H94V-56H72Q76 -124 46 -164Z',
    });
    N(`M${-46 + c * 0.4} -130Q${-20 + c * 0.5} -146 ${12 + c * 0.5} -145`, 4.4, v.sang);
    return;
  }
  if (v.kieu === 'mu') {
    P(`M-80 -60C-82 -76 -80 -92 -76 -104H76C80 -92 82 -76 80 -60C74 -78 68 -88 58 -94H-58C-68 -88 -74 -78 -80 -60Z`, v.toc);
    P(`M-80 -100C-80 -150 -40 -168 0 -168C40 -168 80 -150 80 -100Q0 -118 -80 -100Z`, v.mu, { sh: 'M40 -170H90V-96H66Q70 -140 40 -170Z' });
    P(`M${-70 + c} -104Q${c} -128 ${70 + c} -104Q${76 + c} -90 ${62 + c} -90Q${c} -108 ${-62 + c} -90Q${-76 + c} -90 ${-70 + c} -104Z`, v.mu, { w: 3.2 });
    return;
  }
  P(
    `M-80 -60C-90 -140 -48 -162 0 -164C50 -162 90 -138 80 -60C76 -76 72 -88 64 -98C${50 + c * 0.5} -92 ${40 + c} -96 ${30 + c} -108C${4 + c} -92 ${-26 + c} -92 ${-50 + c * 0.6} -98C-68 -90 -76 -78 -80 -60Z`,
    v.toc,
    { sh: 'M46 -168H94V-56H72Q76 -124 46 -168Z' },
  );
  N(`M${-44 + c * 0.4} -136Q${-20 + c * 0.5} -150 ${10 + c * 0.5} -149`, 4.4, v.sang);
}
const NEN = {
  x: 760,
  y: Q + 22,
  s: 1,
  nga: 0,
  nghieng: 0,
  quay: 0,
  nx: 0,
  ny: 0,
  mat: 1,
  vui: 0,
  may: 0,
  mayc: 0,
  mieng: { w: 15, cong: 5, mo: 0 },
  cui: 0,
  tho: 0,
  T: [-86, -20, 'dat'],
  P: [86, -20, 'dat'],
  mo: 0,
  lua: 0,
};
function matMui(p, v) {
  const t = p.quay,
    m = t * 20,
    nx = p.nx * 5,
    ny = p.ny * 4.5 + p.cui * 8;
  at(m, ny, 0, 1, 1, () => {
    for (const s of [-1, 1]) {
      const x = s * (27 - Math.abs(t) * 4 * (s * t > 0 ? 1.7 : 0)),
        y = -62;
      F(C(x + s * 13, y + 21, 11.5, 7), '#e8705f', { op: 0.42 });
      const ch = kep(p.chop ?? 0);
      if (p.vui > 0.5) N(`M${x - 9} ${y + 3}q9 -12 18 0`, 4.6);
      else if (ch > 0.7) N(`M${x - 9} ${y + 1}q9 6 18 0`, 4.4);
      else {
        const a = 6.6 * (1 + (p.mat - 1) * 0.5),
          b = 9.8 * p.mat * (1 - ch * 0.85);
        P(C(x + nx, y, a, Math.max(1.4, b)), INK, { s: 0 });
        if (b > 5) F(C(x + nx + 2.2, y - b * 0.38, 2.5, 2.9), '#fff');
      }
      const by = y - 24 - p.may * 7,
        k = -p.mayc * 7;
      N(`M${x - 10} ${by + (s < 0 ? -k : k) * -1}q10 ${-4 - p.may} 20 ${(s < 0 ? -k : k) * 2}`, 4.2, v.tu ? '#8c8699' : '#3b2740');
    }
    if (v.kinh) {
      for (const s of [-1, 1]) N(R(s * 27 - 20 + nx * 0.2, -80, 40, 35, 13), 3.2, '#5a3d6b');
      N('M-8 -65q8 -5 16 0', 3.2, '#5a3d6b');
    }
    N('M1 -50q5 5 -1 7', 2.6, '#b9775c');
    const M = p.mieng,
      y = -31,
      w = M.w;
    if (M.mo > 0.09) {
      const h = 20 * M.mo,
        d = `M${-w} ${y - M.cong * 0.5}Q0 ${y + M.cong * 0.3} ${w} ${y - M.cong * 0.5}Q${w * 0.9} ${y + h} 0 ${y + h}Q${-w * 0.9} ${y + h} ${-w} ${y - M.cong * 0.5}Z`;
      P(d, '#7c2636', { w: 3, sh: C(0, y + h + 3, w * 0.7, h * 0.45), shc: '#ef8b83', shop: 1 });
    } else N(`M${-w} ${y - M.cong * 0.5}Q0 ${y + M.cong} ${w} ${y - M.cong * 0.5}`, 3.8);
  });
  if (p.lua > 0.02) {
    const o = kep(p.lua);
    F('M66 -112q-13 18 0 25q13 -7 0 -25z', '#9fd6ee', { op: o });
    N('M66 -112q-13 18 0 25q13 -7 0 -25z', 2.4, INK, { op: o });
  }
}
function dau(p, v, tre) {
  const t = p.quay,
    l = tre * 1.0;
  if (v.kieu === 'dai') P(`M-84 -90C-96 -10 -92 30 -70 44H70C92 30 96 -10 84 -90Z`, v.toc);
  else if (v.kieu) {
  } else if (v.tu) {
    P(C(-t * 14 + l * 8, -164, 31, 27), v.toc, { sh: C(-t * 14 + 14, -150, 30, 24) });
    N(`M${-t * 14 - 16} -170q14 -10 30 0`, 2.4, INK, { op: 0.5 });
  } else {
    P(C(-t * 16 + l * 12, -166, 34, 31), v.toc, { sh: C(-t * 16 + 18, -150, 32, 26) });
    N(`M${-t * 16 - 18 + l * 12} -174q16 -14 34 -2`, 3, v.sang);
    P(`M${-t * 15 - 22 + l * 8} -141q22 9 44 0l3 9q-25 10 -50 0z`, v.khan, { w: 3 });
  }
  P(`M-78 -74C-86 -140 -44 -156 0 -156C44 -156 86 -140 78 -74C80 -46 70 -30 58 -22L-58 -22C-70 -30 -80 -46 -78 -74Z`, v.toc);
  for (const s of [-1, 1]) P(C(s * 70 - t * 13, -60, 12, 14), v.da, { w: 3 });
  if (v.kieu) {
  } else if (!v.tu) for (const s of [-1, 1]) P(C(s * 71 - t * 13, -43, 4.4), '#f0c04e', { w: 2.2 });
  else for (const s of [-1, 1]) P(C(s * 71 - t * 13, -42, 4.4), '#fffaf0', { w: 2.2 });
  P(
    `M${-66 + t * 4} -78C${-68 + t * 4} -34 ${-38 + t * 6} -8 ${t * 9} -8C${38 + t * 6} -8 ${68 + t * 4} -34 ${66 + t * 4} -78C${64 + t * 4} -120 ${-64 + t * 4} -120 ${-66 + t * 4} -78Z`,
    v.da,
    { sh: `M${66 + t * 4} -120L${66 + t * 4} -8L${20 + t * 8} -4C${52 + t * 6} -26 ${58 + t * 4} -60 ${44 + t * 4} -118Z`, shop: 0.12, shc: '#a0405a' },
  );
  if (v.tu) N(`M${-34 + t * 18} -44q-4 6 0 11M${34 + t * 18} -44q4 6 0 11`, 2.2, '#b9775c', { op: 0.6 });
  matMui(p, v);
  const c = t * 24;
  if (v.kieu) {
    tocKhach(v, t, c);
    return;
  }
  if (v.tu)
    P(`M-79 -72C-86 -142 -42 -158 0 -158C42 -158 86 -142 79 -72C70 -88 ${58 + c * 0.5} -110 ${c * 0.7 + 4} -124C${-54 + c * 0.5} -112 -70 -92 -79 -72Z`, v.toc, {
      sh: `M40 -160H90V-60H70Q72 -120 40 -160Z`,
    });
  else {
    P(
      `M-79 -66C-88 -142 -42 -159 0 -159C42 -159 88 -142 79 -66C74 -80 70 -90 ${62 + c * 0.3} -98C${50 + c * 0.5} -88 ${34 + c * 0.8} -86 ${22 + c} -87L${15 + c} -104L${8 + c} -87C${-14 + c * 0.8} -84 ${-40 + c * 0.5} -90 ${-56 + c * 0.3} -100C-68 -90 -75 -80 -79 -66Z`,
      v.toc,
      { sh: `M46 -164H94V-60H72Q76 -124 46 -164Z` },
    );
    N(`M${-50 + c * 0.4} -128Q${-26 + c * 0.5} -145 ${8 + c * 0.5} -144`, 4.4, v.sang);
    for (const s of [-1, 1]) P(`M${s * 76 - t * 4} -76q${s * 7 + l * 4} 24 ${s * 1 + l * 12} 50q${-s * 8} 4 ${-s * 10} -3q${s * 4} -24 ${-s * 2} -46z`, v.toc, { w: 3 });
  }
}
function than(p, v) {
  const b = p.tho * 2.4;
  P(`M-20 -152V-128H20V-152Z`, v.da, { sh: R(-24, -156, 50, 16) });
  P(
    `M-74 60C-80 -20 -78 -70 -62 -108C-54 -${128 + b} -30 -${134 + b} -20 -${136 + b}Q0 -${128 + b} 20 -${136 + b}C30 -${134 + b} 54 -${128 + b} 62 -108C78 -70 80 -20 74 60Z`,
    v.ao,
    { sh: `M80 70V-120L34 -140Q60 -60 44 70Z` },
  );
  if (v.kieu) {
    P(`M-26 -${140 + b}L0 -${116 + b}L26 -${140 + b}L32 -${126 + b}L6 -${98 + b}H-6L-32 -${126 + b}Z`, v.ao2, { w: 3 });
    N(`M0 -${98 + b}V60`, 2.4, INK, { op: 0.5 });
    return;
  }
  if (!v.tu) {
    N(`M-34 -${131 + b}L-40 -92M34 -${131 + b}L40 -92`, 15);
    N(`M-34 -${131 + b}L-40 -92M34 -${131 + b}L40 -92`, 9, v.tap);
    P(`M-45 -96Q0 -88 45 -96L50 -44Q72 -36 72 60H-72Q-72 -36 -50 -44Z`, v.tap, { sh: `M80 70V-110H34Q54 -40 40 70Z` });
    P(`M-26 -46Q0 -41 26 -46L24 -14Q0 -8 -24 -14Z`, v.tap, { w: 2.8 });
    N('M-22 -39q22 5 44 0', 2, '#8fd0ae', { op: 0.8 });
    P(`M-29 -${142 + b}Q0 -${124 + b} 29 -${142 + b}L31 -${127 + b}Q0 -${108 + b} -31 -${127 + b}Z`, v.khan, { sh: `M8 -160H40V-90H8Z` });
    P(`M9 -${121 + b}l17 29l-18 5l-9 -28z`, v.khan, { w: 3 });
  } else {
    P(`M-22 -${140 + b}L0 -${112 + b}L22 -${140 + b}L34 -${128 + b}L6 -${88 + b}H-6L-34 -${128 + b}Z`, '#fff0dc', { w: 3 });
    for (const y of [-66, -34, -2]) P(C(0, y, 5), v.khan, { w: 2.4 });
    P(`M-64 -106Q-40 -${142 + b} -20 -${140 + b}Q-34 -80 -30 -24L-54 -20Q-66 -60 -64 -106Z`, v.khan, { sh: `M-40 -150H-20V-10H-40Z` });
  }
}
function ban(k, q) {
  const n = q || 0;
  if (k === 'nam') {
    P(C(0, 0, 17, 16), this_da);
    N('M7 -9q5 4 2 8M10 -1q4 4 0 8', 2.4);
    N('M-6 -13q9 -6 14 2', 7.6);
    N('M-6 -13q9 -6 14 2', 4, this_da);
  } else if (k === 'xoe') {
    for (const [a, l] of [
      [-0.62, 25],
      [-0.2, 30],
      [0.2, 29],
      [0.58, 24],
    ]) {
      const x = Math.cos(a) * l,
        y = Math.sin(a) * l;
      N(`M0 0L${r2(x)} ${r2(y)}`, 13.5);
    }
    N('M-3 -6L9 -23', 13.5);
    P(C(0, 0, 16), this_da);
    for (const [a, l] of [
      [-0.62, 25],
      [-0.2, 30],
      [0.2, 29],
      [0.58, 24],
    ])
      N(`M0 0L${r2(Math.cos(a) * l)} ${r2(Math.sin(a) * l)}`, 8.4, this_da);
    N('M-3 -6L9 -23', 8.4, this_da);
  } else if (k === 'chi') {
    N('M4 -4L34 -6', 13.5);
    P(C(0, 0, 17, 16), this_da);
    N('M4 -4L34 -6', 8.4, this_da);
    N('M8 3q5 3 1 8', 2.4);
  } else {
    P('M-12 -12Q8 -18 24 -7Q31 0 24 8Q6 15 -12 12Z', this_da);
    N('M12 -10q8 2 12 7M9 -2q9 1 13 5', 2.2);
    N('M-4 11Q8 20 15 12', 7.8);
    N('M-4 11Q8 20 15 12', 4, this_da);
  }
}
let this_da = DA;
function tay(p, v, b, o = {}) {
  const s = b === 'T' ? -1 : 1,
    h = p[b],
    vai = quay(s * 57, -112 - p.tho * 2, p.nga),
    S = p.s;
  const ax = vai[0],
    ay = vai[1],
    hx = h[0],
    hy = h[1],
    L1 = 84,
    L2 = 80;
  let dx = hx - ax,
    dy = hy - ay,
    d = Math.hypot(dx, dy);
  const m = Math.min(d, L1 + L2 - 2);
  const co = (L1 * L1 + m * m - L2 * L2) / (2 * L1 * m),
    a0 = Math.atan2(dy, dx),
    a1 = Math.acos(kep(co, -1, 1)),
    f0 = Math.atan2(dy, s * dx),
    f = f0 < -2.6 ? f0 + 6.283 : f0,
    u = s * kep(f < -1.2 ? (f + 2.0) / 0.35 : (0.33 - f) / 0.3, -1, 1),
    da = Math.cos(a1) * L1,
    db = Math.sin(a1) * L1 * u;
  const an = a0 + u * a1,
    ex = ax + Math.cos(a0) * da - Math.sin(a0) * db,
    ey = ay + Math.sin(a0) * da + Math.cos(a0) * db;
  let X = hx,
    Y = hy;
  if (d > m) {
    X = ax + (dx / d) * m;
    Y = ay + (dy / d) * m;
  }
  const goc = Math.atan2(Y - ey, X - ex),
    ma = [tron(ax, ex, 0.72), tron(ay, ey, 0.72)],
    mb = [tron(ex, X, 0.24), tron(ey, Y, 0.24)],
    x2 = X - Math.cos(goc) * 12,
    y2 = Y - Math.sin(goc) * 12;
  const ca = `M${ax} ${ay}L${ma[0]} ${ma[1]}Q${ex} ${ey} ${mb[0]} ${mb[1]}L${x2} ${y2}`,
    tr = `M${ax} ${ay}L${ma[0]} ${ma[1]}Q${ex} ${ey} ${mb[0]} ${mb[1]}`;
  at(p.x, p.y, 0, S, S, () => {
    if (o.chiBan) {
      at(X, Y, goc + (h[4] ?? 0), 1, s * (h[5] ?? 1), () => {
        this_da = v.da;
        ban(h[2]);
      });
      return;
    }
    N(ca, 31);
    N(ca, 24.5, v.da);
    N(tr, 41);
    N(tr, 34.5, v.ao);
    const cx = mb[0],
      cy = mb[1];
    at(cx, cy, goc, 1, 1, () => {
      P(R(-3, -19, 15, 38, 5), v.ao, { w: 3 });
    });
    g.save();
    const c = new Path2D(tr);
    N(tr, 6, '#2a1640', { op: 0 });
    g.restore();
    N(`M${tron(ax, ex, 0.5) + Math.sin(an) * -s * 9} ${tron(ay, ey, 0.5) + Math.cos(an) * s * 9}q4 6 2 14`, 2.4, INK, { op: 0.4 });
    if (!o.khongBan)
      at(X, Y, goc + (h[4] ?? 0), 1, s * (h[5] ?? 1), () => {
        this_da = v.da;
        ban(h[2]);
      });
  });
  return [p.x + X * S, p.y + Y * S];
}
function nguoi(p, v, tre = 0) {
  at(p.x, p.y, 0, p.s, p.s, () => {
    at(0, 0, p.nga, 1, 1, () => {
      than(p, v);
      at(0, -134 - p.tho * 2.4, p.nghieng, 1, 1, () => dau(p, v, tre));
    });
  });
}

function the(x, y, s, q, so, o = {}) {
  at(x, y, q, s, s, () => {
    P('M-42 -104L-32 -116H32L42 -104V0H-42Z', o.c || '#fff4d8', { w: 3.2, sh: 'M20 -120H50V4H28Z', shop: 0.08, op: o.op });
    P(C(0, -101, 5), '#8c6a5a', { w: 2, op: o.op });
    if (so != null) chu(String(so), 0, -30, o.co || 58, o.m || '#33202a', { dam: 800, max: 72, op: o.op });
    if (o.giay) N('M-26 -14h52', 2, '#c9a37e');
  });
}
function cocCf(x, y, s, o = {}) {
  at(x, y, o.q || 0, s, s, () => {
    N('M17 -22q15 -3 11 9q-3 7 -12 5', 7);
    N('M17 -22q15 -3 11 9q-3 7 -12 5', 3.4, '#fbf1e0');
    P('M-19 -30h38l-4 30h-30z', '#fbf1e0', { w: 3, sh: 'M6 -31h16v32h-13z', shop: 0.12 });
    P(C(0, -30, 19, 6.6), '#7b4a35', { w: 2.8 });
    F(C(-4, -31, 9, 2.4), '#c98a5a', { op: 0.8 });
  });
}
function khay(x, y, n, cot, s = 1, o = {}) {
  const h = Math.ceil(n / cot),
    w = cot * 46 + 26;
  at(x, y, 0, s, s, () => {
    F(C(0, 3, w * 0.56, 11), '#2a1640', { op: 0.3 });
    P(`M${-w / 2 + 12} ${-h * 24 - 12}H${w / 2 - 12}L${w / 2} -8H${-w / 2}Z`, '#b07a4e', { w: 3.2 });
    for (let r = 0; r < h; r++)
      for (let i = 0; i < cot; i++) {
        const k = r * cot + i;
        if (k >= n) break;
        const a = (i - (cot - 1) / 2) * (44 + r * 1.2),
          d = o.nay ? o.nay(k) : 0;
        cocCf(a, -(h - 1 - r) * 24 - 9 - d, 0.98);
      }
    P(R(-w / 2 - 4, -14, w + 8, 20, 5), '#94603f', { w: 3.4 });
    F(R(-w / 2, -11, w, 4), '#fff', { op: 0.25 });
  });
}
function mayNhanh(x, y, o = {}) {
  const q = o.q || 0,
    ny = o.nay || 0,
    w = 330,
    h = 224;
  at(x, y, 0, o.s || 1, o.s || 1, () => {
    F(C(0, 4, 96, 13), '#2a1640', { op: 0.34 });
    P(R(-82, -20, 164, 22, 8), '#c9b79c', { w: 3.6, sh: R(20, -20, 70, 22) });
    P('M-24 -18L-18 -74H18L24 -18Z', '#a8957d', { w: 3.4 });
    at(0, -62 + ny, q, 1, 1, () => {
      N(`M96 ${-h - 8}q${4 + (o.rung || 0) * 14} -20 ${(o.rung || 0) * 22} -34`, 4.6);
      at(96 + (o.rung || 0) * 22, -h - 42, (o.rung || 0) * 0.4, 1, 1, () => P('M5 -30L-13 2H0L-6 24L15 -8H2Z', '#ffc64f', { w: 3.2 }));
      P(R(-w / 2, -h - 6, w, h, 22), '#f2e3c6', { w: 4, sh: `M${w / 2 - 26} ${-h - 6}h30v${h}h-${w}v-20h${w - 30}z` });
      F(R(-w / 2 + 12, -h, w - 60, 8, 4), '#fff', { op: 0.55 });
      P(R(-w / 2 + 20, -h + 13, w - 40, h - 52, 12), o.tat ? '#2b3040' : '#17403f', { w: 3.6 });
      for (let i = 0; i < 3; i++) P(C(w / 2 - 34 - i * 20, -22, 4.6), ['#e0563f', '#ffc64f', '#5fae86'][i], { w: 2 });
      chu('nhanh', -w / 2 + 26, -15, 19, '#7a5f4c', { a: 'left', p: 'BVP', dam: 700 });
    });
  });
}
function manHinh(x, y, o) {
  const h = 224,
    w = 330;
  at(x, y, 0, o.s || 1, o.s || 1, () =>
    at(0, -62 + (o.nay || 0), o.q || 0, 1, 1, () => {
      const X = -w / 2 + 20,
        Y = -h + 13,
        W = w - 40,
        H = h - 52;
      g.save();
      g.clip(PT(R(X + 2, Y + 2, W - 4, H - 4, 10)));
      const gr = g.createRadialGradient(0, Y + H / 2, 20, 0, Y + H / 2, 190);
      gr.addColorStop(0, o.loi ? '#6b2a35' : '#1f6a62');
      gr.addColorStop(1, o.loi ? '#3a1826' : '#0f3a3c');
      g.globalAlpha = (o.sang ?? 1) * 0.8;
      g.fillStyle = gr;
      g.fillRect(X, Y, W, H);
      g.globalAlpha = o.sang ?? 1;
      o.ve?.(X, Y, W, H);
      g.globalAlpha = 0.05;
      g.fillStyle = '#fff';
      for (let i = Y; i < Y + H; i += 6) g.fillRect(X, i, W, 2);
      g.globalAlpha = 0.1;
      g.fill(PT(`M${X + 20} ${Y + H}L${X + 110} ${Y}h52L${X + 72} ${Y + H}z`));
      g.restore();
    }),
  );
}
const MINT = '#a8f5d2';
function matNhanh(x, y, s, o = {}) {
  at(x, y, 0, s, s, () => {
    const b = o.chop || 0;
    for (const k of [-1, 1]) {
      const X = k * 40 + (o.nx || 0) * 8;
      if (o.vui) N(`M${X - 17} 8q17 -26 34 0`, 9, MINT);
      else F(R(X - 11, -22 * (1 - b * 0.9) + (o.ny || 0) * 6, 22, Math.max(5, 44 * (1 - b * 0.9)), Math.min(11, Math.max(2.4, 22 * (1 - b * 0.9)))), MINT);
    }
    const m = o.mo || 0;
    if (m > 0.05) F(`M-16 26Q0 ${26 + 4} 16 26Q14 ${30 + 26 * m} 0 ${30 + 26 * m}Q-14 ${30 + 26 * m} -16 26Z`, MINT);
    else N('M-14 30q14 11 28 0', 6, MINT);
  });
}
function xu(x, y, s = 1) {
  P(C(x, y, 10 * s, 5.6 * s), '#f0c04e', { w: 2.4 });
}
