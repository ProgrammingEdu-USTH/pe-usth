import { veDuoc3d } from '../may-ve-duoc.ts';

export type BacVe = 'day' | 'nhe';
export type Bac = BacVe | 'anh';
export type LuaChon = 'tu' | 'day' | 'nhe' | 'tinh';

export const CAU_HINH = {
  day: { dpr: 1.5, sao: 42000, magMax: 8.3, anh: 2048, lop: 2, lap: 1 },
  nhe: { dpr: 1, sao: 12000, magMax: 7.2, anh: 1024, lop: 1, lap: 0.6 },
} as const;

export type MoiTruong = { giamChuyenDong: boolean; tietKiem: boolean; rong: number; cao: number };

export function docMoiTruong(): MoiTruong {
  const may = navigator as Navigator & { connection?: { saveData?: boolean } };
  return {
    giamChuyenDong: matchMedia('(prefers-reduced-motion: reduce)').matches,
    tietKiem: !!may.connection?.saveData,
    rong: innerWidth,
    cao: innerHeight,
  };
}

export function chonBac(chon: LuaChon, m: MoiTruong, veDuoc: () => boolean = veDuoc3d): Bac {
  if (chon === 'tinh' || m.giamChuyenDong || m.tietKiem || m.rong < 1100 || m.cao < 560 || !veDuoc()) return 'anh';
  return chon === 'nhe' ? 'nhe' : 'day';
}
