export const KET_QUA_THAY_TOI_THIEU_PX = 120;

export function canKeoKetQua(
  top: number,
  bottom: number,
  caoMan: number,
  nguong: number = KET_QUA_THAY_TOI_THIEU_PX,
): boolean {
  const dangThay = Math.min(bottom, caoMan) - Math.max(top, 0);
  const canThay = Math.min(nguong, bottom - top);
  return dangThay < canThay;
}

export function doCuonKetQua(
  top: number,
  bottom: number,
  caoThay: number,
  nguong: number = KET_QUA_THAY_TOI_THIEU_PX,
): number {
  if (!canKeoKetQua(top, bottom, caoThay, nguong)) return 0;
  const canThay = Math.min(nguong, bottom - top);
  return Math.max(0, top + canThay - caoThay);
}
