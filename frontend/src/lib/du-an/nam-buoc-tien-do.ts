import type { Chu, Kho } from '../ho-so/kho.ts';
import type { BangChung, KetQua } from '../ho-so/kieu.ts';
import { CAU_DAN, DU_AN_NAM_BUOC, IT_NHAT_CA, KHO_CA, TOI_DA_CA, type Ca, type CauDan } from './nam-buoc.ts';
import { TIEN_TO_KHOA, TRAN_CODE } from './tien-do.ts';

export const TRAN_CHU = 4000;
export const IT_NHAT_CHU = 20;

export type Viec = { truot: number; giup: boolean; xong: boolean; luc: number };
export const VIEC = ['tinh-tay', 'kiem', 'dem-vang', 'doi'] as const;
export type TenViec = (typeof VIEC)[number];
export const CHU = ['problem', 'plan', 'aiUse', 'verification', 'answer'] as const;
export type TenChu = (typeof CHU)[number];
export const CHON = ['mo', 'khong', 'cuoi-tuan'] as const;
export type Chon = (typeof CHON)[number];

export type TienDo5 = {
  buoc: 1 | 2 | 3 | 4 | 5 | 6;
  viec: Record<TenViec, Viec>;
  chu: Record<TenChu, string>;
  ca: Ca[];
  dan: CauDan[];
  lanGiao: number;
  code: string | null;
  codeDoi: string | null;
  boDoi: boolean;
  aiThat: boolean | null;
  chon: Chon | null;
  ky: boolean;
};

const VIEC_MOI: Viec = { truot: 0, giup: false, xong: false, luc: 0 };
export const MOI: TienDo5 = {
  buoc: 1,
  viec: { 'tinh-tay': VIEC_MOI, kiem: VIEC_MOI, 'dem-vang': VIEC_MOI, doi: VIEC_MOI },
  chu: { problem: '', plan: '', aiUse: '', verification: '', answer: '' },
  ca: [], dan: [], lanGiao: 0, code: null, codeDoi: null, boDoi: false, aiThat: null, chon: null, ky: false,
};

export const khoa5 = (chu: Chu) => `${TIEN_TO_KHOA}${DU_AN_NAM_BUOC.id}${chu?.that ? `:u${chu.id}` : ''}`;
export const duChu = (s: string) => s.trim().length >= IT_NHAT_CHU;

export function moDuoc(t: TienDo5): TienDo5['buoc'] {
  if (!t.viec['tinh-tay'].xong || !duChu(t.chu.problem)) return 1;
  if (t.ca.length < IT_NHAT_CA || !duChu(t.chu.plan)) return 2;
  if (!t.lanGiao || t.code === null) return 3;
  if (!t.viec.kiem.xong || !duChu(t.chu.aiUse) || !duChu(t.chu.verification) || t.aiThat === null) return 4;
  if (!t.viec['dem-vang'].xong || !(t.viec.doi.xong || t.boDoi) || !t.chon || !duChu(t.chu.answer) || !t.ky) return 5;
  return 6;
}

const vat = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const ma = (x: unknown) => (typeof x === 'string' && x.length <= TRAN_CODE ? x : null);
const docViec = (x: unknown): Viec => {
  const o = vat(x);
  return { truot: Math.max(0, Math.floor(Number(o.truot)) || 0), giup: o.giup === true, xong: o.xong === true, luc: Number(o.luc) || 0 };
};
const docCa = (x: unknown): Ca[] => {
  const o = vat(x);
  const don = Array.isArray(o.don) ? [...new Set(o.don)].filter((i): i is number => Number.isInteger(i) && Number(i) >= 0 && Number(i) < KHO_CA.length) : null;
  return don && [1, 2, 3].includes(Number(o.soDem)) && Number.isFinite(o.can) ? [{ don, soDem: Number(o.soDem), can: Number(o.can) }] : [];
};

export function docTienDo5(chu: Chu, kho: Kho | null): TienDo5 {
  try {
    const o = vat(JSON.parse(kho?.getItem(khoa5(chu)) ?? 'null'));
    if (o.v !== DU_AN_NAM_BUOC.phienBan) return MOI;
    const viec = vat(o.viec), chuViet = vat(o.chu);
    const t: TienDo5 = {
      buoc: 1,
      viec: Object.fromEntries(VIEC.map((v) => [v, docViec(viec[v])])) as TienDo5['viec'],
      chu: Object.fromEntries(CHU.map((c) => [c, typeof chuViet[c] === 'string' ? (chuViet[c] as string).slice(0, TRAN_CHU) : ''])) as TienDo5['chu'],
      ca: Array.isArray(o.ca) ? o.ca.flatMap(docCa).slice(0, TOI_DA_CA) : [],
      dan: Array.isArray(o.dan) ? CAU_DAN.map((c) => c.id).filter((id) => (o.dan as unknown[]).includes(id)) : [],
      lanGiao: Math.max(0, Math.floor(Number(o.lanGiao)) || 0),
      code: ma(o.code), codeDoi: ma(o.codeDoi), boDoi: o.boDoi === true,
      aiThat: typeof o.aiThat === 'boolean' ? o.aiThat : null,
      chon: CHON.find((c) => c === o.chon) ?? null, ky: o.ky === true,
    };
    const den = Number(o.buoc);
    const mo = moDuoc(t);
    return { ...t, buoc: Number.isInteger(den) && den >= 1 && den <= mo ? (den as TienDo5['buoc']) : mo };
  } catch {
    return MOI;
  }
}

export function ghiTienDo5(t: TienDo5, chu: Chu, kho: Kho | null): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoa5(chu), JSON.stringify({ v: DU_AN_NAM_BUOC.phienBan, ...t }));
    return true;
  } catch {
    return false;
  }
}

export const ketQuaViec = (v: Viec): KetQua | null => (v.xong ? (v.giup ? 'can-goi-y' : v.truot ? 'sai-lan-dau' : 'tu-lam') : v.truot ? 'chua-duoc' : null);

const BAI_CUA_VIEC = { kiem: 'PY14', doi: 'PY09' } as const;

export function bangChungNamBuoc(chu: Chu, kho: Kho): BangChung[] {
  const t = docTienDo5(chu, kho);
  return (Object.keys(BAI_CUA_VIEC) as (keyof typeof BAI_CUA_VIEC)[]).flatMap((v) => {
    const ketQua = ketQuaViec(t.viec[v]);
    return ketQua
      ? [{ nguon: 'playground' as const, muc: `${DU_AN_NAM_BUOC.id}/${v}`, bai: [{ khoa: 'python_advanced' as const, ma: BAI_CUA_VIEC[v] }], kieu: 'chay-ma' as const, ketQua, luc: t.viec[v].luc }]
      : [];
  });
}

export const dangO5 = (t: TienDo5, ten: readonly string[]): string | null => (t.buoc === 6 ? 'xong' : t.buoc === 1 && !t.viec['tinh-tay'].xong ? null : `ở bước "${ten[t.buoc - 1]}"`);
