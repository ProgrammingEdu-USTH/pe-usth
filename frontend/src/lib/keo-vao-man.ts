import { canKeoKetQua, KET_QUA_THAY_TOI_THIEU_PX } from './ide-output-scroll.ts';

export interface TamNhin {
  tren: number;
  duoi: number;
}

const KHE = 8;

export function doKeoVaoMan(
  khoi: { top: number; bottom: number },
  { tren, duoi }: TamNhin,
  { canThay = KET_QUA_THAY_TOI_THIEU_PX, tuDau = false }: { canThay?: number; tuDau?: boolean } = {},
): number {
  const can = Math.min(canThay, khoi.bottom - khoi.top, duoi - tren - 2 * KHE);
  const mat = tuDau
    ? khoi.top < tren || khoi.top + can > duoi
    : canKeoKetQua(khoi.top - tren, khoi.bottom - tren, duoi - tren, can);
  if (!mat) return 0;
  if (khoi.top < tren) return khoi.top - tren - KHE;
  return khoi.top + can + KHE - duoi;
}

export function tamNhin(): TamNhin {
  const day = window.visualViewport
    ? window.visualViewport.offsetTop + window.visualViewport.height
    : window.innerHeight;
  const thanhDuoi = document.querySelector('[data-thanh-duoi]')?.getBoundingClientRect();
  const thanhTren = document.querySelector('[data-thanh-tren]')?.getBoundingClientRect();
  return {
    tren: thanhTren ? Math.max(0, thanhTren.bottom) : 0,
    duoi: Math.min(day, thanhDuoi ? thanhDuoi.top : day),
  };
}

export function keoVaoMan(
  el: Element | null,
  { den, ...tuyChon }: { canThay?: number; tuDau?: boolean; den?: Element | null } = {},
) {
  if (!el) return;
  const { top: dau, bottom } = el.getBoundingClientRect();
  const top = doKeoVaoMan({ top: dau, bottom: den ? den.getBoundingClientRect().bottom : bottom }, tamNhin(), tuyChon);
  if (!top) return;
  const giam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top, behavior: giam ? 'auto' : 'smooth' });
}
