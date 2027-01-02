import { HAN_LUU_NGAY, LEARNING_EVENT_KINDS } from './learning-event-kinds';

export const PHIEN_BAN_DONG_Y = '2026-11-19';

export const PHIEN_BAN_WEB_VITALS = '2026-12-17';

export function dauAnPhamVi(): string {
  const ten = [...LEARNING_EVENT_KINDS].sort().join(',');
  return `${LEARNING_EVENT_KINDS.length}loai/${HAN_LUU_NGAY}ngay/${ten}`;
}

export type BanGhiDongY = {
  granted: boolean;
  version: string;
} | null;

export function conHieuLuc(
  ban: BanGhiDongY,
  phienBan = PHIEN_BAN_DONG_Y,
): boolean {
  if (!ban) return false;
  if (!ban.granted) return false;
  return ban.version === phienBan;
}

export function canHoiLai(
  ban: BanGhiDongY,
  phienBan = PHIEN_BAN_DONG_Y,
): boolean {
  if (!ban) return true;
  return ban.version !== phienBan;
}

function phienBanCuaHang(ban: BanGhiDongY): string {
  return ban?.version === PHIEN_BAN_WEB_VITALS
    ? PHIEN_BAN_WEB_VITALS
    : PHIEN_BAN_DONG_Y;
}

export function dongYChoNhatKy(ban: BanGhiDongY): boolean {
  return conHieuLuc(ban, phienBanCuaHang(ban));
}

export function nenHoiLaiNhatKy(ban: BanGhiDongY): boolean {
  return canHoiLai(ban, phienBanCuaHang(ban));
}
