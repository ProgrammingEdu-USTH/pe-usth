export type Bo = 'rong' | 'hep';
export type Vat = readonly [x: number, y: number, s: number, o: number];
export type Linh = 'happy' | 'think' | 'worry' | 'wow';
export type Dem = { coc: number; may: string; that: number; nhinCups: boolean; khop: boolean };
export type Khung = {
  vat: Record<string, Vat>;
  chu: Record<string, string>;
  linh: Linh;
  loi: boolean;
  man: string;
};

export const SO_COC = 21;
export const GIA = 15;

type Diem = readonly [number, number];
type Bang = {
  w: number;
  h: number;
  mat: number;
  linh: readonly [number, number, number];
  may: readonly [number, number, number];
  nen: readonly [number, number, number];
  sang: { tam: Diem; goc: Diem };
  chieu: { tam: Diem; goc: Diem };
  khay: Diem;
  gop: { goc: Diem; o: Diem };
  tong: Diem;
  hop: readonly [Diem, Diem, Diem];
  gap: Diem;
  cups: Diem;
  revenue: Diem;
  keo: Diem;
  ban: { goc: Diem; o: Diem };
};

export const BANG: Record<Bo, Bang> = {
  rong: {
    w: 1000, h: 540, mat: 292,
    linh: [14, 62, 192], may: [752, 92, 236], nen: [-327, -20, 1656],
    sang: { tam: [357, 398], goc: [270, 350] }, chieu: { tam: [598, 398], goc: [540, 350] }, khay: [58, 48],
    gop: { goc: [270, 350], o: [62, 48] }, tong: [456, 498],
    hop: [[300, 440], [490, 440], [690, 440]], gap: [490, 336],
    cups: [130, 440], revenue: [872, 440], keo: [656, 440], ban: { goc: [252, 372], o: [50, 50] },
  },
  hep: {
    w: 600, h: 402, mat: 150,
    linh: [2, 18, 108], may: [424, 6, 164], nen: [-232, -40, 1104],
    sang: { tam: [143, 244], goc: [62, 202] }, chieu: { tam: [424, 244], goc: [370, 202] }, khay: [54, 44],
    gop: { goc: [96, 202], o: [68, 44] }, tong: [300, 372],
    hop: [[106, 336], [300, 336], [494, 336]], gap: [300, 206],
    cups: [92, 232], revenue: [508, 232], keo: [300, 222], ban: { goc: [102, 318], o: [66, 38] },
  },
};

const kep = (t: number) => Math.max(0, Math.min(1, t));
const em = (t: number) => t * t * (3 - 2 * t);
export const doan = (p: number, a: number, b: number) => em(kep((p - a) / (b - a)));
const giua = (a: number, b: number, t: number) => a + (b - a) * t;
const bay = (a: Diem, b: Diem, t: number, cao = 0): Diem => [
  giua(a[0], b[0], t),
  giua(a[1], b[1], t) - Math.sin(Math.PI * t) * cao,
];
const o = (goc: Diem, buoc: Diem, i: number, cot: number): Diem => [
  goc[0] + (i % cot) * buoc[0],
  goc[1] + Math.floor(i / cot) * buoc[1],
];

const trongKhay = (B: Bang, i: number): Diem =>
  i < 12 ? o(B.sang.goc, B.khay, i, 4) : o(B.chieu.goc, B.khay, i - 12, 3);
const trongGop = (B: Bang, i: number) => o(B.gop.goc, B.gop.o, i, 7);
const trenBan = (B: Bang, i: number) => o(B.ban.goc, B.ban.o, i, 7);
const trongKeo = (B: Bang, i: number): Diem => [B.keo[0] + ((i % 3) - 1) * 44, B.keo[1] + 14 - Math.floor(i / 3) * 8];
const trongHop = (h: Diem): Diem => [h[0], h[1] - 42];
const tamMay = (B: Bang): Diem => [B.may[0] + B.may[2] * 0.5, B.may[1] + B.may[2] * 0.35];
const tuLinh = (B: Bang): Diem => [B.linh[0] + B.linh[2] * 0.6, B.mat + 10];

const trong = (): Khung => ({ vat: {}, chu: {}, linh: 'happy', loi: false, man: '' });

function so(k: Khung, id: string, chu: string, [x, y]: Diem, s = 1, mo = 1) {
  k.vat[id] = [x, y, s, mo];
  k.chu[id] = chu;
}

export const NHIP = ['mo-man', 'cong', 'cat', 'nhanh', 'dem-hai', 'lo-ra'] as const;
export type Nhip = (typeof NHIP)[number];

const HOP_CU: Record<'morning' | 'afternoon' | 'cups', 0 | 1 | 2> = { morning: 0, afternoon: 1, cups: 2 };

function moMan(p: number, B: Bang): Khung {
  const k = trong();
  k.linh = p > 0.72 ? 'think' : 'happy';
  const khay = doan(p, 0, 0.12);
  k.vat.khaySang = [B.sang.tam[0], B.sang.tam[1], 1, khay];
  k.vat.khayChieu = [B.chieu.tam[0], B.chieu.tam[1], 1, khay];
  for (let i = 0; i < SO_COC; i++) {
    const a = i < 12 ? 0.08 + i * 0.022 : 0.42 + (i - 12) * 0.022;
    const t = doan(p, a, a + 0.12);
    const [x, y] = bay(tuLinh(B), trongKhay(B, i), t, 70);
    k.vat[`coc${i}`] = [x, y, giua(0.6, 1, t), kep(t * 4)];
  }
  const y = B.sang.tam[1] + B.khay[1] * 1.5 + 27;
  so(k, 'so0', '12', [B.sang.tam[0] + 76, y], giua(0.4, 1, doan(p, 0.42, 0.5)), doan(p, 0.42, 0.48));
  so(k, 'so1', '9', [B.chieu.tam[0] + 56, y], giua(0.4, 1, doan(p, 0.72, 0.8)), doan(p, 0.72, 0.78));
  return k;
}

function cong(p: number, B: Bang): Khung {
  const k = trong();
  k.linh = p > 0.86 ? 'happy' : 'think';
  const di = doan(p, 0.02, 0.4);
  const khay = 1 - doan(p, 0.02, 0.2);
  k.vat.khaySang = [B.sang.tam[0], B.sang.tam[1], 1, khay];
  k.vat.khayChieu = [B.chieu.tam[0], B.chieu.tam[1], 1, khay];
  for (let i = 0; i < SO_COC; i++) {
    const [x, y] = bay(trongKhay(B, i), trongGop(B, i), di, 24);
    k.vat[`coc${i}`] = [x, y, 1, 1];
  }
  const y = B.sang.tam[1] + B.khay[1] * 1.5 + 27;
  const tan = 1 - doan(p, 0.4, 0.46);
  so(k, 'so0', '12', bay([B.sang.tam[0] + 76, y], [B.tong[0] - 34, B.tong[1]], di), 1, tan);
  so(k, 'so1', '9', bay([B.chieu.tam[0] + 56, y], [B.tong[0] + 34, B.tong[1]], di), 1, tan);
  so(k, 'so2', '21', B.tong, giua(0.7, 1.15, doan(p, 0.4, 0.5)), doan(p, 0.4, 0.46));
  const len = doan(p, 0.6, 0.84);
  so(k, 'so3', '21', bay(B.tong, tamMay(B), len, 60), 1, p < 0.6 ? 0 : 1 - doan(p, 0.8, 0.86));
  k.man = p >= 0.84 ? '21' : '';
  return k;
}

function hopCu(k: Khung, B: Bang, ten: keyof typeof HOP_CU, mo: number, dich = 0) {
  const [x, y] = B.hop[HOP_CU[ten]];
  k.vat[`hop-${ten}`] = [x, y + dich, 1, mo];
}

function cat(p: number, B: Bang): Khung {
  const k = trong();
  k.linh = p > 0.9 ? 'happy' : 'think';
  const di = doan(p, 0, 0.08);
  for (let i = 0; i < SO_COC; i++) k.vat[`coc${i}`] = [...trongGop(B, i), 1 - di * 0.5, 1 - di];
  so(k, 'so2', '21', B.tong, 1.15, 1 - di);
  k.man = p < 0.08 ? '21' : '';
  const moc = doan(p, 0.05, 0.13);
  for (const ten of ['morning', 'afternoon', 'cups'] as const) hopCu(k, B, ten, moc, (1 - moc) * 40);
  const [sang, chieu, ca] = B.hop.map(trongHop);
  so(k, 'so0', '12', bay(tuLinh(B), sang, doan(p, 0.16, 0.28), 60), 1, doan(p, 0.14, 0.17));
  so(k, 'so1', '9', bay(tuLinh(B), chieu, doan(p, 0.32, 0.44), 80), 1, doan(p, 0.3, 0.33));
  const gap = doan(p, 0.52, 0.66);
  const nhap = 1 - doan(p, 0.68, 0.72);
  const co = p >= 0.52 ? nhap : 0;
  so(k, 'so3', '12', bay(sang, [B.gap[0] - 40, B.gap[1]], gap, 20), 1, co);
  so(k, 'so4', '9', bay(chieu, [B.gap[0] + 40, B.gap[1]], gap, 20), 1, co);
  so(k, 'so5', '21', bay(B.gap, ca, doan(p, 0.78, 0.9), 30), giua(0.7, 1, doan(p, 0.68, 0.74)), doan(p, 0.68, 0.72));
  return k;
}

function cocRaTien(k: Khung, B: Bang, coc: number, hien: number, doi: number) {
  const n = Math.min(coc, SO_COC);
  const tong = coc * GIA;
  let xong = 0;
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? (i / (n - 1)) * 0.6 : 0;
    const t = doan(doi, a, a + 0.4);
    if (t >= 0.98) xong++;
    const cho = trenBan(B, i);
    k.vat[`coc${i}`] = [cho[0], cho[1], giua(0.5, 0.92, hien) * (1 - doan(t, 0, 0.35) * 0.4), hien * (1 - doan(t, 0.1, 0.35))];
    const [x, y] = bay(cho, trongKeo(B, i), t, 60);
    k.vat[`tien${i}`] = [x, y, 1, doan(t, 0.1, 0.35)];
  }
  k.vat.keo = [B.keo[0], B.keo[1], 1, 1];
  k.chu.keo = String(xong === n && doi >= 1 ? tong : Math.round((tong * xong) / Math.max(1, n)));
}

function nhanh(p: number, B: Bang): Khung {
  const k = trong();
  k.linh = p > 0.9 ? 'wow' : p > 0.6 ? 'happy' : 'think';
  const di = doan(p, 0, 0.1);
  hopCu(k, B, 'morning', 1 - di, di * 30);
  hopCu(k, B, 'afternoon', 1 - di, di * 30);
  const [sang, chieu, ca] = B.hop.map(trongHop);
  so(k, 'so0', '12', sang, 1, 1 - di);
  so(k, 'so1', '9', chieu, 1, 1 - di);
  const doi = doan(p, 0.02, 0.14);
  const [hx, hy] = bay(B.hop[2], B.cups, doi, 0);
  k.vat['hop-cups'] = [hx, hy, 1, 1];
  so(k, 'so5', '21', bay(ca, trongHop(B.cups), doi));
  cocRaTien(k, B, SO_COC, doan(p, 0.14, 0.24), kep((p - 0.28) / 0.34));
  k.vat.keo = [B.keo[0], B.keo[1], 1, doan(p, 0.1, 0.18)];
  const go = 'revenue = 315';
  const dem = Math.round(kep((p - 0.66) / 0.1) * go.length);
  k.man = go.slice(0, dem);
  k.vat['hop-revenue'] = [B.revenue[0], B.revenue[1], 1, doan(p, 0.66, 0.74)];
  so(k, 'so6', '315', bay(tamMay(B), trongHop(B.revenue), doan(p, 0.8, 0.92), 20), 1, doan(p, 0.78, 0.81));
  return k;
}

export function khungDem(p: number, dem: Dem, bo: Bo, truoc?: { coc: string; may: string; that: number }): Khung {
  const B = BANG[bo];
  const k = trong();
  const vao = trongHop(B.cups);
  k.vat['hop-cups'] = [B.cups[0], B.cups[1], 1, 1];
  k.vat['hop-revenue'] = [B.revenue[0], B.revenue[1], 1, 1];
  if (truoc) {
    const ra = doan(p, 0, 0.1);
    so(k, 'so5', truoc.coc, bay(vao, [vao[0], vao[1] - 70], ra), 1, 1 - ra);
    so(k, 'so6', truoc.may, trongHop(B.revenue), 1, 1 - ra);
    k.man = p < 0.05 ? truoc.may : '';
    for (let i = 0; i < SO_COC; i++) k.vat[`tienCu${i}`] = [...trongKeo(B, i), 1, 1 - ra];
  }
  so(k, 'so0', String(dem.coc), bay(tuLinh(B), vao, doan(p, 0.08, 0.2), 60), 1, doan(p, 0.07, 0.1));
  cocRaTien(k, B, dem.coc, doan(p, 0.12, 0.26), kep((p - 0.62) / 0.26));
  if (dem.nhinCups)
    so(k, 'so1', String(dem.coc), bay(vao, tamMay(B), doan(p, 0.34, 0.46), 40), 1, p < 0.34 ? 0 : 1 - doan(p, 0.44, 0.48));
  if (p >= 0.48) k.man = dem.may;
  so(k, 'so7', dem.may, bay(tamMay(B), trongHop(B.revenue), doan(p, 0.5, 0.6), 20), 1, doan(p, 0.48, 0.51));
  const ket = p >= 0.9;
  k.loi = ket && !dem.khop;
  k.linh = !ket ? 'think' : dem.khop ? 'happy' : 'worry';
  return k;
}

export const DEM_MUA: Dem = { coc: 8, may: '315', that: 120, nhinCups: false, khop: false };
const DEM_TRUOC = { coc: '21', may: '315', that: 315 };
export const MOC_HOI = 0.3;

export function khung(nhip: Nhip, p: number, bo: Bo): Khung {
  const t = kep(p);
  const B = BANG[bo];
  if (nhip === 'mo-man') return moMan(t, B);
  if (nhip === 'cong') return cong(t, B);
  if (nhip === 'cat') return cat(t, B);
  if (nhip === 'nhanh') return nhanh(t, B);
  return khungDem(nhip === 'dem-hai' ? t * MOC_HOI : giua(MOC_HOI, 1, t), DEM_MUA, bo, DEM_TRUOC);
}
