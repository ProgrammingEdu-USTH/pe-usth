import type { Chu, Kho } from '../ho-so/kho.ts';
import type { BangChung, KetQua } from '../ho-so/kieu.ts';
import { DU_AN_NHO, type CaNeo, type DuAnNho } from './nho.ts';
import { TIEN_TO_KHOA, TRAN_CODE } from './tien-do.ts';

export type KqHam = { truot: number; giup: boolean; xong: boolean; luc: number };
export type TienDoNho = {
  code: string | null;
  hong: CaNeo | null;
  ham: [KqHam, KqHam];
};
export type BuocNho = 1 | 2 | 3 | 4;

const HAM_MOI: KqHam = { truot: 0, giup: false, xong: false, luc: 0 };
export const TIEN_DO_MOI: TienDoNho = { code: null, hong: null, ham: [HAM_MOI, HAM_MOI] };

export const khoaNho = (id: string, chu: Chu) => `${TIEN_TO_KHOA}${id}${chu?.that ? `:u${chu.id}` : ''}`;

export const buocCua = (t: TienDoNho): BuocNho => (!t.hong ? 1 : !t.ham[0].xong ? 2 : !t.ham[1].xong ? 3 : 4);

const docHam = (x: unknown): KqHam => {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return { truot: Math.max(0, Math.floor(Number(o.truot)) || 0), giup: o.giup === true, xong: o.xong === true, luc: Number(o.luc) || 0 };
};

export function docTienDoNho(du: Pick<DuAnNho, 'id' | 'phienBan'>, chu: Chu, kho: Kho | null): TienDoNho {
  try {
    const o = JSON.parse(kho?.getItem(khoaNho(du.id, chu)) ?? 'null') as Record<string, unknown> | null;
    if (!o || o.v !== du.phienBan) return TIEN_DO_MOI;
    const h = o.hong;
    const ham = Array.isArray(o.ham) ? o.ham : [];
    return {
      code: typeof o.code === 'string' && o.code.length <= TRAN_CODE ? o.code : null,
      hong: Array.isArray(h) && h.length === 2 && h.every((x) => typeof x === 'string' && x.length < 400) ? [h[0], h[1]] : null,
      ham: [docHam(ham[0]), docHam(ham[1])],
    };
  } catch {
    return TIEN_DO_MOI;
  }
}

export function ghiTienDoNho(du: Pick<DuAnNho, 'id' | 'phienBan'>, t: TienDoNho, chu: Chu, kho: Kho | null): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoaNho(du.id, chu), JSON.stringify({ v: du.phienBan, ...t, code: t.code?.slice(0, TRAN_CODE) ?? null }));
    return true;
  } catch {
    return false;
  }
}

export function maCuaBuoc(du: DuAnNho, t: TienDoNho, buoc: BuocNho): string {
  const ma = t.code ?? du.ham[0].coSan;
  const hai = du.ham[1];
  return buoc < 3 || new RegExp(`^def\\s+${hai.ten}\\b`, 'm').test(ma) ? ma : `${ma.trimEnd()}\n\n\n${hai.coSan}\n`;
}

const ketQuaCua = (h: KqHam): KetQua | null => (h.xong ? (h.giup ? 'can-goi-y' : h.truot ? 'sai-lan-dau' : 'tu-lam') : h.truot ? 'chua-duoc' : null);

export function bangChungDuAn(chu: Chu, kho: Kho): BangChung[] {
  return DU_AN_NHO.flatMap((du) => {
    const t = docTienDoNho(du, chu, kho);
    return du.ham.flatMap((h, i) => {
      const ketQua = ketQuaCua(t.ham[i]);
      return ketQua ? [{ nguon: 'playground' as const, muc: `${du.id}/${h.ten}`, bai: [{ khoa: 'python_advanced' as const, ma: h.bai }], kieu: 'chay-ma' as const, ketQua, luc: t.ham[i].luc }] : [];
    });
  });
}
