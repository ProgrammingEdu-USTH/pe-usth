export type Bo = 'rong' | 'hep';
export type Diem = readonly [number, number];
export type Vat = { x: number; y: number; cao: number; s: number; mo: number; xoay: number; bep: number; sau: boolean };
export type NetMat = { may: number; xeo: number; cong: number; mo: number; mi: number };
export type Linh = { x: number; nga: number; cui: number; tay: [Diem, Diem]; nhin: Diem | null; mat: NetMat; sau: [boolean, boolean]; truoc: [boolean, boolean]; cam: [boolean, boolean] };
export type Dem = { coc: number; may: string; that: number; nhinCups: boolean; khop: boolean };
export type Khung = {
  vat: Record<string, Vat>;
  chu: Record<string, string>;
  man: string;
  nhanMay: boolean;
  loi: boolean;
  linh: Linh;
  may: { nghieng: number; nay: number };
  ong: { x: number; y: number; z: number };
  mua: number;
  toi: number;
};

export const SO_COC = 21;
export const GIA = 15;
export const NHIP = ['mo-man', 'cong', 'cat', 'nhanh', 'dem-hai', 'lo-ra'] as const;
export type Nhip = (typeof NHIP)[number];
export const GIAY: Record<Nhip, number> = { 'mo-man': 8.5, cong: 7, cat: 15, nhanh: 12, 'dem-hai': 6.5, 'lo-ra': 7.5 };

type Bang = {
  w: number; h: number; mat: number; giua: number; k: number;
  may: readonly [number, number, number];
  nen: readonly [number, number, number];
  o: Diem; coc: number; sat: Diem;
  sang: Diem; chieu: Diem; gop: Diem; ban: Diem; the: number; tong: Diem;
  sh: number; hop: readonly [Diem, Diem, Diem]; gap: Diem;
  cups: Diem; revenue: Diem; keo: Diem;
  bien: readonly [number, number, number]; cuaSo: readonly [number, number, number];
};

export const BANG: Record<Bo, Bang> = {
  rong: {
    w: 1000, h: 540, mat: 290, giua: 490, k: 0.56,
    may: [752, 96, 236], nen: [-327, -150, 1656],
    o: [54, 35], coc: 1.06, sat: [15, 28],
    sang: [268, 426], chieu: [716, 426], gop: [490, 426], ban: [388, 414], the: 324, tong: [490, 324],
    sh: 1, hop: [[290, 474], [490, 474], [690, 474]], gap: [490, 318],
    cups: [86, 474], revenue: [900, 474], keo: [702, 474],
    bien: [480, 2, 1.8], cuaSo: [1040, 112, 1.74],
  },
  hep: {
    w: 600, h: 402, mat: 184, giua: 300, k: 0.38,
    may: [428, 46, 160], nen: [-232, -104, 1104],
    o: [43, 28], coc: 0.86, sat: [12, 22],
    sang: [124, 298], chieu: [450, 298], gop: [300, 298], ban: [300, 326], the: 214, tong: [300, 214],
    sh: 0.98, hop: [[96, 356], [300, 356], [504, 356]], gap: [300, 214],
    cups: [80, 264], revenue: [520, 264], keo: [300, 264],
    bien: [306, 24, 1.7], cuaSo: [672, 84, 1.7],
  },
};

const kep = (t: number) => Math.max(0, Math.min(1, t));
const em = (t: number) => t * t * (3 - 2 * t);
const giua = (a: number, b: number, t: number) => a + (b - a) * t;
const tron = (a: Diem, b: Diem, t: number): Diem => [giua(a[0], b[0], t), giua(a[1], b[1], t)];
export const doan = (p: number, a: number, b: number) => em(kep((p - a) / (b - a)));
const nay = (t: number) => {
  const u = kep(t) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
};
const dao = (s: number, bien: number, nhanh = 17, tat = 5) => (s <= 0 ? 0 : bien * Math.exp(-tat * s) * Math.sin(nhanh * s));

type Cho = Diem | (() => Diem);
type Moc = readonly [luc: number, cho: Cho, cao?: number];
const tai = (c: Cho): Diem => (typeof c === 'function' ? c() : c);
function duong(p: number, moc: readonly Moc[]): Diem {
  let i = 0;
  while (i < moc.length - 1 && p >= moc[i + 1][0]) i++;
  const [a, tu] = moc[i];
  if (i === moc.length - 1 || p <= a) return tai(tu);
  const [b, den, cao = 0] = moc[i + 1];
  const t = em(kep((p - a) / (b - a)));
  const [x, y] = tron(tai(tu), tai(den), t);
  return [x, y - Math.sin(Math.PI * t) * cao];
}
const tuyen = (p: number, moc: readonly (readonly [number, number])[]) => duong(p, moc.map(([t, x]) => [t, [x, 0]] as Moc))[0];

const VUI: NetMat = { may: 0, xeo: 0, cong: 1, mo: 0, mi: 0 };
const NGHI: NetMat = { may: -2, xeo: 0.35, cong: 0.25, mo: 0, mi: 1 };
const LO: NetMat = { may: -1, xeo: 1, cong: -0.9, mo: 0, mi: 1 };
const NGAC: NetMat = { may: -8, xeo: 0.2, cong: 0.7, mo: 1, mi: -2 };
function matMat(p: number, moc: readonly (readonly [number, NetMat])[], nhanh = 0.035): NetMat {
  let m = moc[0][1];
  for (const [t, den] of moc.slice(1)) {
    const u = doan(p, t, t + nhanh);
    if (u <= 0) break;
    m = { may: giua(m.may, den.may, u), xeo: giua(m.xeo, den.xeo, u), cong: giua(m.cong, den.cong, u), mo: giua(m.mo, den.mo, u), mi: giua(m.mi, den.mi, u) };
  }
  return m;
}

const vat = (x: number, y: number, them: Partial<Vat> = {}): Vat => ({ x, y, cao: 0, s: 1, mo: 1, xoay: 0, bep: 0, sau: false, ...them });

const nghi = (B: Bang, x: number, ben: -1 | 1): Diem => [x + ben * 118 * B.k, B.mat + 44 * B.k];
const cam = (B: Bang, x: number): Diem => [x + 26 * B.k, B.mat - 158 * B.k];
const tuiAo = (B: Bang, x: number, ben: -1 | 1): Diem => [x + ben * 30 * B.k, B.mat - 14 * B.k];
export const tamMay = (B: Bang): Diem => [B.may[0] + B.may[2] * 0.5, B.may[1] + B.may[2] * 0.35];
const mepMay = (B: Bang): Diem => [B.may[0] + B.may[2] * 0.36, B.may[1] + B.may[2] * 0.62];
export const rongKhay = (B: Bang, cot: number) => cot * B.o[0] + 2 * B.sat[0];
export const sauKhay = (B: Bang) => 3 * B.o[1] + B.sat[1];
const khe = (B: Bang, [x, y]: Diem): Diem => [x, y - 98 * B.sh];
const GIU = 34;
const duoiTay = (B: Bang, [x, y]: Diem): Diem => [x, y + GIU * B.sh];
const cam1 = (B: Bang, [x, y]: Diem): Diem => [x, y - GIU * B.sh];
const tren = (B: Bang, [x, y]: Diem): Diem => [x, y - 178 * B.sh];

function trong(B: Bang): Khung {
  return {
    vat: {}, chu: {}, man: '', nhanMay: false, loi: false,
    linh: { x: B.giua, nga: 0, cui: 0, tay: [nghi(B, B.giua, -1), nghi(B, B.giua, 1)], nhin: null, mat: VUI, sau: [false, false], truoc: [false, false], cam: [false, false] },
    may: { nghieng: 0, nay: 0 },
    ong: { x: B.w / 2, y: B.h / 2, z: 1 },
    mua: 0, toi: 0,
  };
}

function so(k: Khung, id: string, chu: string, [x, y]: Diem, s = 1, mo = 1, xoay = 0) {
  k.vat[id] = vat(x, y, { s, mo, xoay });
  k.chu[id] = chu;
}

type Bung = { v: Vat; tay: (rong: number, len: number, ben: -1 | 1) => Diem; cui: number; sau: boolean };
function bung(p: number, a: number, b: number, B: Bang, tu: number, [x, y]: Diem, nang: number, sau: number, giay: number, xa = 0.92): Bung {
  const u = (p - a) / (b - a);
  const len = doan(u, 0.3, 0.6);
  const toi = doan(u, 0.6, 1);
  const cham = (p - b) * giay;
  const v = vat(giua(tu, x, toi), giua(B.mat + 4, y, toi), {
    cao: u < 0.6 ? giua(-sau, nang, len) : nang * (1 - toi) + Math.sin(Math.PI * toi) * 16 * B.k,
    s: giua(xa, 1, toi),
    mo: u > 0.28 ? 1 : 0,
    xoay: u > 0.6 && u < 1 ? Math.sin(Math.PI * toi) * (x < tu ? -3 : 3) : 0,
    bep: cham > 0 ? 0.13 * Math.exp(-8 * cham) * Math.cos(20 * cham) : 0,
    sau: u < 0.6,
  });
  return {
    v,
    tay: (rong, cao, ben) => [v.x + ben * rong * v.s, v.y - v.cao - cao * v.s],
    cui: doan(u, 0.02, 0.28) * (1 - doan(u, 0.3, 0.6)),
    sau: u > 0.12 && u < 0.6,
  };
}
const nangHop = (B: Bang) => (B.w > 800 ? 26 : 12);
const xaHop = (B: Bang) => (B.w > 800 ? 0.92 : 0.74);
const mepSau = (B: Bang, x: number, ben: -1 | 1): Diem => [x + ben * 62 * B.k, B.mat - 6];
const tayBung = (o: Bung, a: number, b: number, B: Bang, x: () => number, rong: number, cao: number, ben: -1 | 1): Moc[] => [
  [a + 0.12 * (b - a), () => mepSau(B, x(), ben), 8],
  [a + 0.3 * (b - a), () => o.tay(rong, cao, ben)],
  [b, () => o.tay(rong, cao, ben)],
];

function coc(k: Khung, B: Bang, khay: Vat, tu: number, den: number, cot: number, lac: (i: number) => number = () => 0) {
  for (let i = tu; i < den; i++) {
    const n = i - tu;
    const ox = ((n % cot) - (cot - 1) / 2) * B.o[0];
    const oy = (Math.floor(n / cot) - 1) * B.o[1] + 8 * B.k;
    k.vat[`coc${i}`] = vat(khay.x + ox * khay.s, khay.y + oy * khay.s, { cao: khay.cao, s: khay.s, mo: khay.mo, sau: khay.sau, xoay: khay.xoay + lac(i), bep: khay.bep * 0.6 });
  }
}
const rung = (giay: number, luc: number, bien: number) => (i: number) => dao(luc * giay - (i % 7) * 0.018, bien, 21 + (i % 5) * 2, 4.2);

const N4 = 4;
const N3 = 3;
const lech = (B: Bang): [number, number] => [-(rongKhay(B, 7) - rongKhay(B, N4)) / 2, (rongKhay(B, 7) - rongKhay(B, N3)) / 2].map((v, i) => v + (i ? 1 : -1) * B.sat[0] * 0.98) as [number, number];
function haiKhay(k: Khung, B: Bang, tam: Vat, rongRa = 0, lac?: (i: number) => number, n = SO_COC) {
  const [l, r] = lech(B);
  const a = { ...tam, x: tam.x + (l - rongRa) * tam.s };
  const b = { ...tam, x: tam.x + (r + rongRa) * tam.s };
  k.vat.khaySang = a;
  k.vat.khayChieu = b;
  coc(k, B, a, 0, 12, N4, lac);
  coc(k, B, b, 12, SO_COC, N3, lac);
  if (n < SO_COC) {
    const trai = Math.ceil((n * N4) / 7);
    const cho = Array.from({ length: SO_COC }, (_, i) => k.vat[`coc${i}`]);
    for (let i = 0; i < SO_COC; i++) {
      if (i < n) k.vat[`coc${i}`] = cho[i < trai ? i : 12 + i - trai];
      else delete k.vat[`coc${i}`];
    }
  }
}
const quai = (B: Bang, cot: number) => rongKhay(B, cot) / 2 - 4;

function nga(k: Khung, B: Bang, p: number, moc: readonly (readonly [number, number])[], trai: readonly Moc[], phai: readonly Moc[]) {
  const l = k.linh;
  const tay: [Diem, Diem] = [duong(p, trai), duong(p, phai)];
  const voi = 292 * B.k;
  const vai = 100 * B.k;
  let x = xLinh(p, moc, B)();
  const keo = [-1, 1].map((ben, i) => {
    const dx = tay[i][0] - (x + ben * vai);
    const doc = Math.abs(tay[i][1] - (B.mat - 120 * B.k));
    const toi = Math.sqrt(Math.max(0, voi * voi - doc * doc));
    return Math.sign(dx) * Math.max(0, Math.abs(dx) - Math.max(toi, 200 * B.k));
  });
  x = Math.min(x + keo[0] + keo[1], B.may[0] - 82 * B.k);
  l.x = x;
  l.nga = Math.max(-7, Math.min(7, (keo[0] + keo[1]) * 0.05 + (tay[0][0] + tay[1][0] - 2 * x) * 0.012));
  l.tay = tay;
}
const xLinh = (p: number, moc: readonly (readonly [number, number])[], B: Bang) => () => Math.min(tuyen(p, moc), B.may[0] - 82 * B.k);

const TONG_TU = '21';

function moMan(p: number, B: Bang): Khung {
  const k = trong(B);
  const g = GIAY['mo-man'];
  const [a1, b1, a2, b2] = [0.15, 0.42, 0.45, 0.72];
  const cho = [[0, B.giua], [a1, B.giua], [0.24, B.giua - 60 * B.k], [b1, giua(B.giua, B.sang[0], 0.6)], [a2, giua(B.giua, B.sang[0], 0.6)], [0.55, B.giua + 60 * B.k], [b2, giua(B.giua, B.chieu[0], 0.6)], [0.76, giua(B.giua, B.chieu[0], 0.6)], [0.88, B.giua]] as const;
  const x = xLinh(p, cho, B);
  const sau = sauKhay(B) / 2;
  const s = bung(p, a1, b1, B, B.giua - 60 * B.k, B.sang, sau * 0.8 + 21, sau + 70 * B.k * 2, g, 0.8);
  const c = bung(p, a2, b2, B, B.giua + 60 * B.k, B.chieu, sau * 0.8 + 21, sau + 70 * B.k * 2, g, 0.8);
  k.vat.khaySang = s.v;
  k.vat.khayChieu = c.v;
  coc(k, B, s.v, 0, 12, N4, rung(g, p - b1, 11));
  coc(k, B, c.v, 12, SO_COC, N3, rung(g, p - b2, 11));
  so(k, 'so0', '12', [B.sang[0], B.the], nay((p - 0.44) / 0.07), kep((p - 0.44) / 0.02), dao((p - 0.47) * g, 9, 13));
  so(k, 'so1', '9', [B.chieu[0], B.the], nay((p - 0.74) / 0.07), kep((p - 0.74) / 0.02), dao((p - 0.77) * g, 9, 13));
  const bat = doan(p, 0, 0.17);
  const vay = Math.sin(p * g * 9) * 14 * B.k * doan(p, 0.02, 0.06) * (1 - doan(p, 0.12, 0.15));
  nga(k, B, p, cho,
    [[0, () => nghi(B, x(), -1)], [a1, () => nghi(B, x(), -1)], ...tayBung(s, a1, b1, B, x, quai(B, N4), 14, -1), [a2, () => nghi(B, x(), -1)], ...tayBung(c, a2, b2, B, x, quai(B, N3), 14, -1), [0.8, () => nghi(B, x(), -1), 10]],
    [[0, () => [x() + 176 * B.k + vay, B.mat - 236 * B.k]], [0.1, () => [x() + 176 * B.k + vay, B.mat - 236 * B.k]], [a1, () => nghi(B, x(), 1)], ...tayBung(s, a1, b1, B, x, quai(B, N4), 14, 1), [a2, () => nghi(B, x(), 1)], ...tayBung(c, a2, b2, B, x, quai(B, N3), 14, 1), [0.84, () => cam(B, k.linh.x || x())]]);
  k.linh.cui = s.cui + c.cui;
  k.linh.sau = [s.sau || c.sau, s.sau || c.sau];
  k.linh.nhin = p < 0.14 ? null : p < 0.44 ? B.sang : p < 0.78 ? B.chieu : p < 0.87 ? B.sang : p < 0.93 ? B.chieu : null;
  k.linh.mat = matMat(p, [[0, VUI], [0.8, NGHI]]);
  k.ong = { x: giua(B.bien[0], B.w / 2, bat), y: giua(B.bien[1], B.h / 2, bat), z: giua(B.bien[2], 1, bat) };
  k.toi = 0.62 * (1 - doan(p, 0.005, 0.07)) + (p < 0.05 ? 0.12 * Math.abs(Math.sin(p * 190)) : 0);
  return k;
}

function cong(p: number, B: Bang): Khung {
  const k = trong(B);
  const g = GIAY.cong;
  const gap = 0.4;
  const di = Math.pow(kep((p - 0.14) / (gap - 0.14)), 1.8);
  const [l, r] = lech(B);
  const doi = p > gap ? -dao((p - gap) * g, 7 * B.k, 15, 6) : 0;
  const s = vat(giua(B.sang[0], B.gop[0] + l, di) + doi, B.sang[1]);
  const c = vat(giua(B.chieu[0], B.gop[0] + r, di) - doi, B.chieu[1]);
  k.vat.khaySang = s;
  k.vat.khayChieu = c;
  const keoLe = (i: number) => (p > 0.14 && p < gap ? (i < 12 ? -1 : 1) * 5 * di : 0) + rung(g, p - gap, 15)(i);
  coc(k, B, s, 0, 12, N4, keoLe);
  coc(k, B, c, 12, SO_COC, N3, keoLe);
  const chap = doan(p, gap + 0.03, gap + 0.12);
  const lat = kep((p - gap - 0.12) / 0.04);
  const cach = 34 * B.k * 2;
  const s12: Diem = [giua(s.x, B.tong[0] - cach * (1 - chap * 0.86), chap), B.tong[1]];
  const s9: Diem = [giua(c.x, B.tong[0] + cach * (1 - chap * 0.86), chap), B.tong[1]];
  so(k, 'so0', '12', s12, 1, lat < 1 ? 1 : 0, -6 * chap);
  so(k, 'so1', '9', s9, 1, lat < 1 ? 1 : 0, 6 * chap);
  const cho = [[0, B.giua], [0.58, B.giua], [0.8, B.giua + (B.may[0] - B.giua) * 0.42], [1, B.giua + (B.may[0] - B.giua) * 0.42]] as const;
  const x = xLinh(p, cho, B);
  const canh = tron(mepMay(B), tamMay(B), 0.3);
  nga(k, B, p, cho,
    [[0, () => nghi(B, x(), -1)], [0.12, () => [s.x + quai(B, N4), s.y - 14], 14], [gap, () => [s.x + quai(B, N4), s.y - 14]], [gap + 0.035, () => [s12[0] - 26 * B.sh, s12[1] - 8]], [gap + 0.12, () => [s12[0] - 26 * B.sh, s12[1] - 8]], [0.6, () => nghi(B, x(), -1), 14], [1, () => nghi(B, x(), -1)]],
    [[0, () => cam(B, x())], [0.12, () => [c.x - quai(B, N3), c.y - 14], 14], [gap, () => [c.x - quai(B, N3), c.y - 14]], [gap + 0.035, () => [s9[0] + 22 * B.sh, s9[1] - 8]], [gap + 0.12, () => [s9[0] + 22 * B.sh, s9[1] - 8]], [0.6, () => nghi(B, x(), 1), 14], [0.66, cam1(B, B.tong)], [0.68, cam1(B, B.tong)], [0.82, canh, 30 * B.k], [0.86, canh], [0.95, () => nghi(B, x(), 1), 16]]);
  const cong21 = lat >= 1 ? nay((p - gap - 0.16) / 0.07) : 0;
  const tay = k.linh.tay[1];
  if (p < 0.67) so(k, 'so2', TONG_TU, B.tong, giua(0.72, 1.14, cong21), lat >= 1 ? 1 : 0, dao((p - 0.62) * g, 6, 12));
  else {
    const vao = doan(p, 0.82, 0.86);
    const cam2 = duoiTay(B, tay);
    const [vx, vy] = tron(tron(B.tong, cam2, doan(p, 0.67, 0.69)), tamMay(B), vao);
    so(k, 'so2', TONG_TU, [vx, vy], giua(1.14, 0.7, vao), 1 - doan(p, 0.845, 0.865), Math.sin(doan(p, 0.68, 0.82) * Math.PI) * 9);
  }
  k.linh.truoc = [false, p > 0.58];
  k.linh.cam = [false, p > 0.655 && p < 0.8];
  k.man = p >= 0.85 ? '21' : '';
  k.may = { nghieng: dao((p - 0.85) * g, 4, 14), nay: Math.abs(dao((p - 0.85) * g, 9 * B.k * 2, 11, 5)) };
  k.linh.nhin = p < 0.12 ? B.sang : p < 0.62 ? B.gop : tamMay(B);
  k.linh.mat = matMat(p, [[0, NGHI], [0.42, VUI]]);
  if (p > 0.97) k.linh.nhin = tamMay(B);
  const zo = doan(p, 0.1, 0.42) * (1 - doan(p, 0.6, 0.8));
  k.ong = { x: B.w / 2, y: giua(B.h / 2, B.h * 0.53, zo), z: 1 + 0.07 * zo };
  return k;
}

function tha(p: number, a: number, b: number, tu: Diem, den: Diem, giay: number): [Diem, number] {
  const t = kep((p - a) / (b - a));
  const roi = t * t;
  const chao = Math.sin(t * Math.PI) * 9;
  return [[giua(tu[0], den[0], em(t)), giua(tu[1], den[1], roi) - Math.abs(dao((p - b) * giay, 9, 15, 7))], chao];
}

function hop(k: Khung, ten: string, v: Vat, B: Bang, bepThem = 0) {
  k.vat[`hop-${ten}`] = { ...v, s: v.s * B.sh, bep: v.bep + bepThem };
}
const bepNhan = (p: number, luc: number, giay: number) => {
  const s = (p - luc) * giay;
  return s > 0 ? 0.09 * Math.exp(-8 * s) * Math.cos(22 * s) : 0;
};

const NGHI_HOP = (B: Bang, cao = 62) => ({ rong: 70 * B.sh, cao: cao * B.sh });

function cat(p: number, B: Bang): Khung {
  const k = trong(B);
  const g = GIAY.cat;
  const x0 = B.giua + (B.may[0] - B.giua) * 0.42;
  const nang = nangHop(B);
  const chim = 150 * B.sh;
  const [A, C, U] = B.hop;
  const m = [0.09, 0.22] as const;
  const f = [0.32, 0.44] as const;
  const u = [0.7, 0.83] as const;
  const cho = [[0, x0], [0.05, B.giua], [0.1, B.giua], [m[1], giua(B.giua, A[0], 0.55)], [0.31, giua(B.giua, A[0], 0.55)], [0.36, B.giua], [f[1], B.giua], [0.7, B.giua], [0.76, B.giua + 30 * B.k], [u[1], giua(B.giua, U[0], 0.6)], [0.94, giua(B.giua, U[0], 0.6)], [1, giua(B.giua, U[0], 0.6)]] as const;
  const x = xLinh(p, cho, B);
  const ra = Math.pow(kep((p - 0.045) / 0.055), 1.6);
  const khay = vat(B.gop[0], giua(B.gop[1], B.h + sauKhay(B), ra), { s: giua(1, 1.12, ra), mo: ra < 1 ? 1 : 0 });
  haiKhay(k, B, khay, 0, (i) => (ra > 0 && ra < 1 ? Math.sin(i * 2.1 + ra * 9) * 3 : 0));
  k.man = p < 0.03 ? '21' : '';
  const sang = bung(p, m[0], m[1], B, B.giua, A, nang, chim, g, xaHop(B));
  const chieu = bung(p, f[0], f[1], B, B.giua, C, nang, chim, g, xaHop(B));
  const ca = bung(p, u[0], u[1], B, B.giua + 30 * B.k, U, nang, chim, g, xaHop(B));
  const { rong, cao } = NGHI_HOP(B);
  hop(k, 'morning', sang.v, B, bepNhan(p, 0.31, g) - 0.05 * Math.sin(Math.PI * doan(p, 0.545, 0.6)));
  hop(k, 'afternoon', chieu.v, B, bepNhan(p, 0.53, g) - 0.05 * Math.sin(Math.PI * doan(p, 0.545, 0.6)));
  hop(k, 'cups', ca.v, B, bepNhan(p, 0.93, g));
  const day = (ben: -1 | 1): Moc[] => [[0.04, () => [khay.x + ben * 60 * B.k, khay.y - sauKhay(B) / 2], 10], [0.06, () => [khay.x + ben * 60 * B.k, Math.min(khay.y - sauKhay(B) / 2, B.gop[1])]]];
  const trenA = tren(B, A);
  const trenC = tren(B, C);
  const trenU = tren(B, U);
  const gapT: Diem = [B.gap[0] - 36 * B.sh, B.gap[1] - GIU * B.sh];
  const gapP: Diem = [B.gap[0] + 36 * B.sh, B.gap[1] - GIU * B.sh];
  const trao = (): Diem => [x() + 30 * B.k, B.mat - 60 * B.k];
  const giuTay = (): Diem => [x() - 172 * B.k, B.mat - 96 * B.k];
  nga(k, B, p, cho,
    [[0, () => nghi(B, x(), -1)], ...day(-1), [0.09, () => nghi(B, x(), -1)], ...tayBung(sang, m[0], m[1], B, x, rong, cao, -1), [0.245, () => tuiAo(B, x(), -1), 8], [0.255, () => tuiAo(B, x(), -1)], [0.29, trenA, 20], [0.3, trenA], [0.32, () => nghi(B, x(), -1), 8], ...tayBung(chieu, f[0], f[1], B, x, rong, cao, -1), [0.47, () => nghi(B, x(), -1)], [0.535, trenA, 12], [0.55, () => cam1(B, khe(B, A))], [0.565, () => cam1(B, khe(B, A))], [0.63, gapT, 12], [0.665, gapT], [0.695, giuTay], [0.835, giuTay], [0.865, trao], [0.872, trao], [0.93, () => nghi(B, x(), -1), 8]],
    [[0, () => nghi(B, x(), 1)], ...day(1), [0.09, () => nghi(B, x(), 1)], ...tayBung(sang, m[0], m[1], B, x, rong, cao, 1), [0.25, () => nghi(B, x(), 1), 10], [0.32, () => nghi(B, x(), 1)], ...tayBung(chieu, f[0], f[1], B, x, rong, cao, 1), [0.465, () => tuiAo(B, x(), 1), 8], [0.475, () => tuiAo(B, x(), 1)], [0.505, trenC, 20], [0.515, trenC], [0.535, trenC], [0.55, () => cam1(B, khe(B, C))], [0.565, () => cam1(B, khe(B, C))], [0.63, gapP, 12], [0.665, gapP], [0.695, () => nghi(B, x(), 1), 6], [0.7, () => nghi(B, x(), 1)], ...tayBung(ca, u[0], u[1], B, x, -rong * 0.9, cao, 1), [0.865, trao, 10], [0.872, trao], [0.9, trenU, 14], [0.912, trenU], [0.96, () => nghi(B, x(), 1), 8]]);
  k.linh.cui = sang.cui + chieu.cui + ca.cui;
  k.linh.sau = [sang.sau || chieu.sau || ca.sau, sang.sau || chieu.sau || ca.sau];
  const [tt, tp] = k.linh.tay;
  const theoTay = (t: Diem) => duoiTay(B, t);
  k.linh.cam = [(p > 0.25 && p < 0.3) || (p > 0.55 && p < 0.868), (p > 0.47 && p < 0.515) || (p > 0.55 && p < 0.67) || (p > 0.862 && p < 0.915)];
  if (p >= 0.25) {
    const [cho0, chao] = p < 0.295 ? [theoTay(tt), 0] as const : tha(p, 0.295, 0.31, theoTay(trenA), khe(B, A), g);
    so(k, 'so0', '12', cho0, giua(0.3, 1, doan(p, 0.25, 0.27)), kep((p - 0.25) / 0.006), chao);
  }
  if (p >= 0.47) {
    const [cho1, chao] = p < 0.51 ? [theoTay(tp), 0] as const : tha(p, 0.51, 0.53, theoTay(trenC), khe(B, C), g);
    so(k, 'so1', '9', cho1, giua(0.3, 1, doan(p, 0.47, 0.49)), kep((p - 0.47) / 0.006), chao);
  }
  const chep = p >= 0.557 && p < 0.668 ? 1 : 0;
  const chap = doan(p, 0.64, 0.665);
  so(k, 'so3', '12', [giua(tt[0], B.gap[0] - 8, chap), theoTay(tt)[1]], 1, chep, -7 * doan(p, 0.57, 0.62));
  so(k, 'so4', '9', [giua(tp[0], B.gap[0] + 8, chap), theoTay(tp)[1]], 1, chep, 7 * doan(p, 0.57, 0.62));
  if (p >= 0.668) {
    const nam = p < 0.868 ? tron(B.gap, theoTay(tt), doan(p, 0.669, 0.69)) : p < 0.912 ? theoTay(tp) : tha(p, 0.912, 0.93, theoTay(trenU), khe(B, U), g)[0];
    so(k, 'so5', '21', nam, giua(0.72, 1, nay((p - 0.668) / 0.02)), 1, -5 * doan(p, 0.67, 0.69) * (1 - doan(p, 0.86, 0.9)));
  }
  k.linh.nhin = p < 0.09 ? B.gop : p < 0.31 ? A : p < 0.53 ? C : p < 0.67 ? B.gap : p < 0.935 ? U : tamMay(B);
  k.linh.mat = matMat(p, [[0, VUI], [0.53, NGHI], [0.68, VUI], [0.95, NGHI]], 0.02);
  const gan = doan(p, 0.53, 0.6) * (1 - doan(p, 0.69, 0.76));
  k.ong = { x: giua(B.w / 2, B.giua, gan), y: giua(B.h / 2, B.h * 0.53, gan), z: 1 + 0.07 * gan };
  return k;
}

function tienVao(B: Bang, i: number): Diem {
  return [B.keo[0] + ((i % 3) - 1) * 44 * B.sh, B.keo[1] - 34 * B.sh - Math.floor(i / 3) * 7 * B.sh];
}
function doiTien(k: Khung, B: Bang, soCoc: number, doi: number) {
  const n = Math.min(soCoc, SO_COC);
  const tong = soCoc * GIA;
  let xong = 0;
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? (i / (n - 1)) * 0.42 : 0;
    const t = kep((doi - a) / 0.58);
    const c = k.vat[`coc${i}`];
    if (!c) continue;
    const ra = Math.pow(kep(t / 0.42), 1.7);
    const goc: Diem = [c.x, c.y];
    if (t > 0) k.vat[`coc${i}`] = { ...c, y: giua(goc[1], B.h + 40, ra), s: c.s * giua(1, 1.12, ra), xoay: Math.sin(ra * 9 + i) * 4, mo: ra < 1 ? c.mo : 0 };
    const v = kep((t - 0.36) / 0.64);
    const e = 1 - Math.pow(1 - v, 1.7);
    const den = tienVao(B, i);
    const [x, y] = tron([goc[0] + 12, B.h + 24], den, e);
    k.vat[`tien${i}`] = vat(x, y - Math.sin(Math.PI * e) * 74 * B.k * 2, { mo: v > 0 ? 1 : 0, xoay: (1 - e) * (i % 2 ? 26 : -30) + Math.sin(v * 9 + i) * 10 * (1 - e) + ((i * 37) % 7) - 3, s: B.sh, bep: Math.sin(v * Math.PI * 2) * 0.16 * (1 - v) });
    if (v >= 0.98) xong++;
  }
  k.chu.keo = String(doi >= 1 ? tong : Math.round((tong * xong) / Math.max(1, n)));
}
const treoKeo = (B: Bang) => B.keo[0] - B.ban[0] < 100;
const vinKeo = (B: Bang): Diem => (treoKeo(B) ? [B.keo[0] + 66 * B.sh, B.keo[1] - 66 * B.sh] : [B.keo[0] - 50 * B.sh, B.keo[1] - 70 * B.sh]);
const dem2 = (B: Bang, sau: number, dua: number): Diem => (treoKeo(B) ? [B.keo[0] - 66 * B.sh, B.keo[1] - 66 * B.sh + dua * 0.3] : [B.ban[0], B.ban[1] - sau - 30 * B.k + dua]);
const keoBep = (p: number, a: number, b: number, giay: number) => (p > a && p < b ? 0.022 * Math.abs(Math.sin(p * giay * 15)) : 0);

function nhanh(p: number, B: Bang): Khung {
  const k = trong(B);
  const g = GIAY.nhanh;
  const [A, C, U] = B.hop;
  const x0 = giua(B.giua, U[0], 0.6);
  const xq = B.ban[0] + (B.keo[0] - B.ban[0]) * 0.2;
  const cho = [[0, x0], [0.055, (A[0] + C[0]) / 2], [0.1, (A[0] + C[0]) / 2], [0.13, U[0] - 90 * B.k], [0.23, B.cups[0] + 120 * B.k], [0.29, B.ban[0]], [0.39, B.ban[0]], [0.43, xq], [0.68, xq], [0.735, (xq + B.revenue[0]) / 2 - 30 * B.k], [0.84, (xq + B.revenue[0]) / 2 - 30 * B.k], [0.93, B.giua], [1, B.giua]] as const;
  const x = xLinh(p, cho, B);
  const lui = 1 - (p - 0.05) / 0.065;
  const { rong, cao } = NGHI_HOP(B);
  const catDi = ([hx, hy]: Diem, le: number): Vat => {
    const toi = doan(lui, 0.45, 1);
    const len = doan(lui, 0, 0.45);
    return vat(giua(hx + le, hx, toi), giua(B.mat + 4, hy, toi), { cao: lui < 0.45 ? giua(-150 * B.sh, 26, len) : 26 * (1 - toi) + Math.sin(Math.PI * toi) * 14, sau: lui < 0.45, mo: lui > 0 ? 1 : 0, s: giua(0.92, 1, toi) });
  };
  const vm = catDi(A, 20 * B.k);
  const va = catDi(C, -20 * B.k);
  hop(k, 'morning', vm, B);
  hop(k, 'afternoon', va, B);
  const treo = (v: Vat): Vat => ({ ...v, y: v.y - 98 * B.sh * v.s });
  k.vat.so0 = treo(vm);
  k.vat.so1 = treo(va);
  k.chu.so0 = '12';
  k.chu.so1 = '9';
  const keoSang = doan(p, 0.145, 0.235);
  const hc = vat(giua(U[0], B.cups[0], keoSang), giua(U[1], B.cups[1], keoSang), { xoay: p < 0.235 ? Math.sin(Math.PI * keoSang) * 3 : dao((p - 0.235) * g, -3, 14, 6) });
  hop(k, 'cups', hc, B);
  k.vat.so5 = { ...treo(hc), xoay: Math.sin(Math.PI * keoSang) * 11 - dao((p - 0.235) * g, 8, 12, 4) };
  k.chu.so5 = '21';
  const sau = sauKhay(B) / 2;
  const kh = bung(p, 0.25, 0.39, B, B.ban[0], B.ban, sau * 0.8 + 21, sau + 140 * B.k, g, 0.8);
  const day = Math.pow(kep((p - 0.7) / 0.05), 1.6);
  const khay = { ...kh.v, y: giua(kh.v.y, B.h + sauKhay(B), day), mo: day < 1 ? kh.v.mo : 0 };
  haiKhay(k, B, khay, 0, rung(g, p - 0.39, 10));
  doiTien(k, B, SO_COC, kep((p - 0.49) / 0.2));
  const ke = bung(p, 0.4, 0.485, B, B.keo[0], B.keo, nangHop(B), 130 * B.sh, g, xaHop(B));
  k.vat.keo = { ...ke.v, s: ke.v.s * B.sh, bep: ke.v.bep + keoBep(p, 0.54, 0.69, g) };
  const rv = bung(p, 0.7, 0.79, B, B.revenue[0] - 40 * B.k, B.revenue, nangHop(B), 150 * B.sh, g, xaHop(B));
  hop(k, 'revenue', rv.v, B, bepNhan(p, 0.91, g));
  const dem = p > 0.49 && p < 0.69 ? Math.sin(p * g * 7) * 10 * B.k : 0;
  nga(k, B, p, cho,
    [[0, () => nghi(B, x(), -1)], [0.05, () => [vm.x, vm.y - vm.cao - cao], 12], [0.085, () => [vm.x, vm.y - vm.cao - cao]], [0.098, () => mepSau(B, x(), -1)], [0.115, () => mepSau(B, x(), -1)], [0.14, () => nghi(B, x(), -1)], [0.25, () => nghi(B, x(), -1)], ...tayBung(kh, 0.25, 0.39, B, x, quai(B, 7) + B.sat[0], 14, -1), [0.41, () => mepSau(B, x(), -1), 6], [0.445, () => mepSau(B, x(), -1)], [0.47, () => nghi(B, x(), -1)], [0.5, () => dem2(B, sau, dem)], [0.69, () => dem2(B, sau, dem)], [0.711, () => mepSau(B, x(), -1), 6], [0.75, () => mepSau(B, x(), -1)], [0.78, () => nghi(B, x(), -1)]],
    [[0, () => nghi(B, x(), 1)], [0.05, () => [va.x, va.y - va.cao - cao], 12], [0.085, () => [va.x, va.y - va.cao - cao]], [0.098, () => mepSau(B, x(), 1)], [0.115, () => mepSau(B, x(), 1)], [0.14, () => [hc.x - rong * 0.9, hc.y - cao], 12], [0.235, () => [hc.x - rong * 0.9, hc.y - cao]], ...tayBung(kh, 0.25, 0.39, B, x, quai(B, 7) + B.sat[0], 14, 1), ...tayBung(ke, 0.4, 0.485, B, x, -30 * B.sh, 60 * B.sh, 1), [0.51, () => vinKeo(B)], [0.69, () => vinKeo(B)], ...tayBung(rv, 0.7, 0.79, B, x, -rong * 0.9, cao, 1), [0.86, () => nghi(B, x(), 1), 14]]);
  k.linh.cui = kh.cui + ke.cui + rv.cui * 0.8 + Math.sin(Math.PI * kep((p - 0.085) / 0.045)) * 0.6;
  const chimTay = kh.sau || (p > 0.092 && p < 0.125);
  k.linh.sau = [chimTay || ke.sau || rv.sau, chimTay || ke.sau || rv.sau];
  const go = 'revenue = 315';
  k.man = go.slice(0, Math.round(kep((p - 0.76) / 0.08) * go.length));
  const goPhim = p > 0.76 && p < 0.84 ? Math.sin(p * g * 40) : 0;
  k.may = {
    nghieng: dao((p - 0.665) * g, -7, 9, 2.6) + goPhim * 0.8 + dao((p - 0.92) * g, 5, 13, 3),
    nay: Math.abs(dao((p - 0.665) * g, 22 * B.k, 9, 3)) + Math.abs(dao((p - 0.92) * g, 24 * B.k, 9, 2.4)),
  };
  const in_ = mepMay(B);
  const lo = doan(p, 0.85, 0.875);
  if (p >= 0.85) {
    const ra: Diem = [in_[0] + B.may[2] * 0.14, in_[1] + 26 * B.k * lo];
    const t = kep((p - 0.88) / 0.03);
    const [vx, vy] = tron(ra, khe(B, B.revenue), em(t));
    so(k, 'so6', '315', [vx, vy - Math.sin(Math.PI * em(t)) * 66 * B.k - Math.abs(dao((p - 0.91) * g, 9, 15, 7))], giua(0.6, 1, Math.max(lo * 0.5, t)), kep(lo * 3), Math.sin(t * Math.PI) * 14);
  }
  k.linh.nhin = p < 0.1 ? A : p < 0.24 ? B.cups : p < 0.39 ? B.ban : p < 0.69 ? (Math.sin(p * g * 1.6) > 0 ? B.ban : B.keo) : p < 0.8 ? B.revenue : p < 0.97 ? tamMay(B) : null;
  k.linh.mat = matMat(p, [[0, NGHI], [0.2, VUI], [0.92, NGAC]], 0.02);
  return k;
}

export function khungDem(p: number, dem: Dem, bo: Bo): Khung {
  const B = BANG[bo];
  const k = trong(B);
  k.nhanMay = true;
  const g = 5;
  const vao = khe(B, B.cups);
  const xq = B.ban[0] + (B.keo[0] - B.ban[0]) * 0.2;
  const cho = [[0, B.giua], [0.03, B.giua], [0.16, B.cups[0] + 190 * B.k], [0.21, B.cups[0] + 190 * B.k], [0.38, B.giua], [0.56, B.giua], [0.62, xq], [0.88, xq], [0.94, B.giua]] as const;
  const x = xLinh(p, cho, B);
  const kho = 1 - Math.pow(1 - kep(p / 0.13), 2.4);
  const n = Math.min(dem.coc, SO_COC);
  const khay = vat(B.ban[0], giua(B.h + sauKhay(B), B.ban[1], kho));
  haiKhay(k, B, khay, 0, (i) => (1 - kho) * 5 + rung(g, p - 0.11, 8)(i), n);
  k.vat.keo = vat(B.keo[0], B.keo[1], { s: B.sh, bep: keoBep(p, 0.66, 0.88, g) });
  doiTien(k, B, dem.coc, kep((p - 0.62) / 0.26));
  hop(k, 'cups', vat(...B.cups), B, bepNhan(p, 0.21, g));
  hop(k, 'revenue', vat(...B.revenue), B, bepNhan(p, 0.61, g));
  const trenC = tren(B, B.cups);
  nga(k, B, p, cho,
    [[0, () => nghi(B, x(), -1)], [0.02, () => nghi(B, x(), -1)], [0.045, () => tuiAo(B, x(), -1)], [0.06, () => tuiAo(B, x(), -1)], [0.168, trenC, 20], [0.18, trenC], [0.27, () => nghi(B, x(), -1), 10], [0.6, () => nghi(B, x(), -1)], [0.64, () => dem2(B, sauKhay(B) / 2, 0)], [0.86, () => dem2(B, sauKhay(B) / 2, 0)], [0.92, () => nghi(B, x(), -1)]],
    [[0, () => nghi(B, x(), 1)], [0.6, () => nghi(B, x(), 1)], [0.65, () => vinKeo(B), 10], [0.86, () => vinKeo(B)], [0.94, () => (dem.khop ? nghi(B, x(), 1) : cam(B, x())), 6]]);
  const tay = k.linh.tay[0];
  k.linh.cam = [p > 0.055 && p < 0.18, false];
  if (p >= 0.055) {
    const [c, chao] = p < 0.175 ? [duoiTay(B, tay), 0] as const : tha(p, 0.175, 0.21, duoiTay(B, trenC), vao, g);
    so(k, 'so0', String(dem.coc), c, giua(0.3, 1, doan(p, 0.055, 0.09)), kep((p - 0.055) / 0.01), chao);
  }
  if (dem.nhinCups && p >= 0.29 && p < 0.48) {
    const t = doan(p, 0.3, 0.46);
    const [bx, by] = tron(vao, tamMay(B), t);
    so(k, 'so1', String(dem.coc), [bx, by - Math.sin(Math.PI * t) * 90 * B.k], giua(1, 0.7, t), 1 - doan(p, 0.455, 0.48), Math.sin(t * Math.PI * 2) * 12);
  }
  if (p >= 0.48) k.man = dem.may;
  const t = kep((p - 0.52) / 0.09);
  const in_ = mepMay(B);
  const [rx, ry] = tron([in_[0] + B.may[2] * 0.14, in_[1] + 16 * B.k], khe(B, B.revenue), em(t));
  so(k, 'so7', dem.may, [rx, ry - Math.sin(Math.PI * em(t)) * 66 * B.k - Math.abs(dao((p - 0.61) * g, 9, 15, 7))], giua(0.6, 1, t), kep((p - 0.5) / 0.02), Math.sin(t * Math.PI) * 14);
  const ket = p >= 0.9;
  k.loi = ket && !dem.khop;
  const nghiNgoi = p > 0.36 && p < 0.48 ? Math.sin(p * 210) * 0.9 : 0;
  k.may = {
    nghieng: nghiNgoi + dao((p - 0.48) * g, 4, 14) + (k.loi ? dao((p - 0.9) * g, 6, 34, 5) : 0),
    nay: Math.abs(dao((p - 0.48) * g, 18 * B.k, 11, 5)) + (ket && dem.khop ? Math.abs(dao((p - 0.9) * g, 26 * B.k, 12, 4)) : 0),
  };
  k.linh.nhin = p < 0.04 ? B.ban : p < 0.24 ? B.cups : p < 0.6 ? tamMay(B) : p < 0.88 ? (Math.sin(p * 40) > 0 ? B.ban : B.keo) : p < 0.975 ? tamMay(B) : null;
  k.linh.mat = matMat(p, [[0, VUI], [0.2, NGHI], [0.62, VUI], [0.9, dem.khop ? VUI : LO]]);
  return k;
}

export const DEM_MUA: Dem = { coc: 8, may: '315', that: 120, nhinCups: false, khop: false };
export function khungCho(bo: Bo, loi: boolean): Khung {
  const k = khungDem(0, { ...DEM_MUA, may: '?' }, bo);
  return { ...k, man: loi ? 'lỗi' : '?', loi, linh: { ...k.linh, nhin: tamMay(BANG[bo]), mat: loi ? LO : NGHI } };
}
export const GIAY_DEM = [4.6, 3.8] as const;
export const MOC_HOI = 0.3;
export const DOI_DEM = 0.36;

function demHai(p: number, bo: Bo): Khung {
  const B = BANG[bo];
  const k = p < DOI_DEM ? nhanh(1, B) : khungDem(MOC_HOI * kep((p - 0.5) / 0.5), DEM_MUA, bo);
  const di = doan(p, 0.02, 0.24) * (1 - doan(p, 0.44, 0.66));
  k.ong = { x: giua(B.w / 2, B.cuaSo[0], di), y: giua(B.h / 2, B.cuaSo[1], di), z: giua(1, B.cuaSo[2], di) };
  k.mua = doan(p, 0.05, 0.18);
  k.toi = 0.16 * k.mua;
  return k;
}

export function khung(nhip: Nhip, p: number, bo: Bo): Khung {
  const t = kep(p);
  const B = BANG[bo];
  if (nhip === 'mo-man') return moMan(t, B);
  if (nhip === 'cong') return cong(t, B);
  if (nhip === 'cat') return cat(t, B);
  if (nhip === 'nhanh') return nhanh(t, B);
  if (nhip === 'dem-hai') return demHai(t, bo);
  const k = khungDem(giua(MOC_HOI, 1, t), DEM_MUA, bo);
  k.mua = 1;
  k.toi = 0.16;
  return k;
}
