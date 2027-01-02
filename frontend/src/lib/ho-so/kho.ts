import { BAI_MOC, MANG, MUC_TIEU, type Mang } from '../lo-trinh/ghep.ts';
import { NAM_HOC, PHIEN_BAN_HO_SO, SO_THICH, THOI_GIAN, type KhaoSat } from './kieu.ts';

export const KHOA_HO_SO = 'pe-ho-so-v1';

export type Kho = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & Partial<Pick<Storage, 'key' | 'length'>>;

export function khoMay(): Kho | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export type Chu = { id: number; that: boolean } | null;

export function chuTuToken(access: string | null | undefined): Chu {
  try {
    const phan = access?.split('.')[1];
    if (!phan) return null;
    const p = JSON.parse(atob(phan.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown; email?: unknown };
    const id = Number(p.sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return { id, that: typeof p.email === 'string' && !p.email.endsWith('@guest.local') };
  } catch {
    return null;
  }
}

export const khoaCua = (chu: Chu) => (chu?.that ? `${KHOA_HO_SO}:u${chu.id}` : KHOA_HO_SO);

const trong = <T extends string>(ds: readonly T[], x: unknown): T | null => (ds.includes(x as T) ? (x as T) : null);

export function docKhaoSat(tho: unknown): KhaoSat | null {
  if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return null;
  const o = tho as Record<string, unknown>;
  const mang = Array.isArray(o.areas) ? [...new Set(o.areas)].flatMap((x) => trong(MANG, x) ?? []) : [];
  const lam = Array.isArray(o.skill_detail) ? [...new Set(o.skill_detail)].filter((x): x is string => typeof x === 'string' && Object.hasOwn(BAI_MOC, x)) : [];
  const ks: KhaoSat = {
    career_target: trong(MUC_TIEU, o.career_target),
    areas: mang as Mang[],
    skill_detail: lam,
    time: trong(Object.keys(THOI_GIAN) as (keyof typeof THOI_GIAN)[], o.time),
    interest: trong(SO_THICH, o.interest),
    year: trong(NAM_HOC, o.year),
  };
  return ks.career_target || ks.areas.length || ks.skill_detail.length || ks.time || ks.interest || ks.year ? ks : null;
}

export type KhaoSatLuu = {
  khaoSat: KhaoSat | null;
  daHoi: boolean;
  luc: number;
  tatGoiY: boolean;
  daGui: boolean;
  mu: boolean;
};
const CHUA_HOI: KhaoSatLuu = { khaoSat: null, daHoi: false, luc: 0, tatGoiY: false, daGui: false, mu: false };

export function docKhaoSatLuu(chu: Chu, kho: Kho | null = khoMay()): KhaoSatLuu {
  try {
    const o = JSON.parse(kho?.getItem(khoaCua(chu)) ?? 'null') as Record<string, unknown> | null;
    if (!o || o.v !== PHIEN_BAN_HO_SO) return CHUA_HOI;
    return { khaoSat: docKhaoSat(o.khaoSat), daHoi: true, luc: Number(o.luc) || 0, tatGoiY: o.tatGoiY === true, daGui: o.daGui === true, mu: o.mu === true };
  } catch {
    return CHUA_HOI;
  }
}

const ghi = (o: Omit<KhaoSatLuu, 'daHoi'>, chu: Chu, kho: Kho | null): boolean => {
  if (!kho) return false;
  try {
    kho.setItem(khoaCua(chu), JSON.stringify({ v: PHIEN_BAN_HO_SO, ...o }));
    return true;
  } catch {
    return false;
  }
};

export function ghiKhaoSat(khaoSat: KhaoSat | null, chu: Chu, kho: Kho | null = khoMay(), luc?: number, mu = false): boolean {
  const cu = docKhaoSatLuu(chu, kho);
  return ghi({ khaoSat, luc: luc ?? Math.max(Date.now(), cu.luc + 1), tatGoiY: cu.tatGoiY, daGui: false, mu }, chu, kho);
}

export function datTatGoiY(tatGoiY: boolean, chu: Chu, kho: Kho | null = khoMay()): boolean {
  const { khaoSat, luc, daGui, mu } = docKhaoSatLuu(chu, kho);
  return ghi({ khaoSat, luc, tatGoiY, daGui, mu }, chu, kho);
}

export function danhDauDaGui(luc: number, chu: Chu, kho: Kho | null = khoMay()): void {
  const { khaoSat, luc: hienCo, tatGoiY } = docKhaoSatLuu(chu, kho);
  if (luc === hienCo) ghi({ khaoSat, luc, tatGoiY, daGui: true, mu: false }, chu, kho);
}

function ghepThem(may: KhaoSat | null, cu: KhaoSat | null): KhaoSat | null {
  if (!may || !cu) return may ?? cu;
  return {
    career_target: may.career_target ?? cu.career_target,
    areas: may.areas.length ? may.areas : cu.areas,
    skill_detail: may.skill_detail.length ? may.skill_detail : cu.skill_detail,
    time: may.time ?? cu.time,
    interest: may.interest ?? cu.interest,
    year: may.year ?? cu.year,
  };
}

export function nhanTuMayChu(khaoSat: KhaoSat | null, luc: number, chu: Chu, kho: Kho | null = khoMay(), lucKhiHoi?: number): void {
  const may = docKhaoSatLuu(chu, kho);
  if (may.mu && !may.daGui) {
    const coGi = may.khaoSat !== null;
    ghi({ khaoSat: ghepThem(may.khaoSat, khaoSat), luc: coGi ? Math.max(may.luc, luc + 1) : luc, tatGoiY: may.tatGoiY, daGui: !coGi, mu: false }, chu, kho);
    return;
  }
  if (lucKhiHoi !== undefined && lucKhiHoi !== may.luc) {
    if (!may.daGui && luc >= may.luc) ghi({ ...may, luc: luc + 1 }, chu, kho);
  } else if (may.daGui || luc > may.luc) ghi({ khaoSat, luc, tatGoiY: may.tatGoiY, daGui: true, mu: false }, chu, kho);
}

export function xoaKhaoSat(chu: Chu, kho: Kho | null = khoMay()): void {
  try {
    kho?.removeItem(khoaCua(chu));
  } catch {
  }
}
