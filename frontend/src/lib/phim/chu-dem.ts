import vet from './vet-dem.json' with { type: 'json' };

import type { DoanDem } from './nhip.ts';

export type Dem = { coc: number; may: string; that: number; nhinCups: boolean; khop: boolean };
export type Cho = 'so0' | 'so7' | 'man' | 'keo';
export type Goc = readonly number[];
export type Chu = { cho: Cho; chu: string; mo: number; loi?: boolean; nho?: boolean };

export const HINH_GIAY = 30;
export const MOC_DEM = { doc: 0.75, tinh: 1.55, ra: 1.45, dem: 2.45 } as const;
const VET = vet as unknown as Record<DoanDem, Record<Cho, readonly (readonly [number, Goc | null])[]>>;
const hien = (t: number, tu: number) => Math.max(0, Math.min(1, (t - tu) / 0.15));

export const doanCua = (dem: Pick<Dem, 'khop'>): DoanDem => (dem.khop ? 'dem-khop' : 'dem-lech');

export function chuDem(t: number, dem: Dem): Chu[] {
  const { doc, tinh, ra, dem: luc } = MOC_DEM;
  const ds: Chu[] = [{ cho: 'so0', chu: String(dem.coc), mo: 1 }];
  if (dem.nhinCups && t >= doc && t < tinh) ds.push({ cho: 'man', chu: `cups = ${dem.coc}`, mo: hien(t, doc), nho: true });
  if (t >= tinh) ds.push({ cho: 'man', chu: dem.may, mo: hien(t, tinh), loi: !dem.khop && t >= 3.5 });
  if (t >= ra) ds.push({ cho: 'so7', chu: dem.may, mo: 1 });
  if (t >= luc) ds.push({ cho: 'keo', chu: String(dem.that), mo: hien(t, luc) });
  return ds;
}

export function gocTai(doan: DoanDem, cho: Cho, t: number): Goc | null {
  const hinh = Math.max(0, Math.floor(t * HINH_GIAY + 0.01));
  return VET[doan][cho].findLast(([tu]) => tu <= hinh)?.[1] ?? null;
}

const CO: Record<Cho, readonly [number, number]> = { so0: [368, 720], so7: [368, 720], man: [880, 500], keo: [1000, 170] };
const PHONG = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const THUONG = "'Be Vietnam Pro', system-ui, sans-serif";

export function veChu(x: CanvasRenderingContext2D, rong: number, goc: Goc, { cho, chu, mo, loi, nho }: Chu) {
  const [w, h] = CO[cho];
  const [x0, y0, x1, y1, x2, y2] = goc.map((v) => v * rong);
  const ngan = chu.length > 14 ? `${chu.slice(0, 13)}…` : chu;
  x.save();
  x.transform((x1 - x0) / w, (y1 - y0) / w, (x2 - x0) / h, (y2 - y0) / h, x0, y0);
  x.globalAlpha = mo;
  x.textBaseline = 'middle';
  const co = (to: number, phong: string, toiDa: number) => {
    x.font = `600 ${to}px ${phong}`;
    const dai = x.measureText(ngan).width;
    if (dai > toiDa) x.font = `600 ${(to * toiDa) / dai}px ${phong}`;
  };
  if (cho === 'man') {
    x.fillStyle = loi ? '#ffb09a' : '#a8f5d2';
    x.textAlign = 'center';
    co(nho ? 120 : 230, PHONG, w - 90);
    x.fillText(ngan, w / 2, h * 0.53);
  } else if (cho === 'keo') {
    x.fillStyle = '#9ff0c8';
    x.textAlign = 'right';
    co(118, THUONG, 440);
    x.fillText(ngan, 955, 90);
  } else {
    x.fillStyle = '#33202a';
    x.textAlign = 'center';
    co(ngan.length > 2 ? 190 : 270, THUONG, w - 60);
    x.fillText(ngan, w / 2, 265);
  }
  x.restore();
}

export function veDem(x: CanvasRenderingContext2D, rong: number, t: number, dem: Dem) {
  const doan = doanCua(dem);
  for (const c of chuDem(t, dem)) {
    const goc = gocTai(doan, c.cho, t);
    if (goc) veChu(x, rong, goc, c);
  }
}

export function veCho(x: CanvasRenderingContext2D, rong: number, hong: boolean) {
  const goc = gocTai('dem-khop', 'man', 0);
  if (goc) veChu(x, rong, goc, { cho: 'man', chu: hong ? 'lỗi' : '?', mo: 1, loi: hong });
}
