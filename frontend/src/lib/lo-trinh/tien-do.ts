/**
 * Trạng thái người học tự đánh dấu trên lộ trình. Lưu TRÊN MÁY họ: chưa có đường nào ở
 * máy chủ nhận ba trạng thái này, và đánh dấu tay không cộng XP, không tính là bài đã xong.
 */
import { khoHoc } from '../kho-hoc.ts';

export type TrangThai = 'dang' | 'xong' | 'bo';
export type TienDo = Record<string, TrangThai>;

export const KHOA_LUU = 'pe-lo-trinh:backend';
const HOP_LE: ReadonlySet<string> = new Set(['dang', 'xong', 'bo']);

type Kho = Pick<Storage, 'getItem' | 'setItem'>;

/** Qua `khoHoc` (T-03): khách không lưu được gì ra máy, người dùng có ngăn riêng `:u<sub>`. */
function khoMay(): Kho | null {
  return khoHoc;
}

/** Dữ liệu hỏng, mục đã bị gỡ khỏi lộ trình hay trạng thái lạ đều bị bỏ qua. */
export function docTienDo(ids: readonly string[], kho: Kho | null = khoMay()): TienDo {
  try {
    const tho: unknown = JSON.parse(kho?.getItem(KHOA_LUU) ?? '{}');
    if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return {};
    const biet = new Set(ids);
    return Object.fromEntries(
      Object.entries(tho as Record<string, unknown>).filter(
        (cap): cap is [string, TrangThai] => biet.has(cap[0]) && typeof cap[1] === 'string' && HOP_LE.has(cap[1]),
      ),
    );
  } catch {
    return {};
  }
}

/** Trả `false` khi trình duyệt không cho ghi, để giao diện đừng báo đã lưu. */
export function ghiTienDo(tienDo: TienDo, kho: Kho | null = khoMay()): boolean {
  if (!kho) return false;
  try {
    kho.setItem(KHOA_LUU, JSON.stringify(tienDo));
    return true;
  } catch {
    return false;
  }
}

/** Bấm lại đúng nút đang bật thì bỏ đánh dấu. */
export function danhDau(tienDo: TienDo, id: string, trangThai: TrangThai): TienDo {
  const moi = { ...tienDo };
  if (moi[id] === trangThai) delete moi[id];
  else moi[id] = trangThai;
  return moi;
}

export function tongKet(ids: readonly string[], tienDo: TienDo) {
  const dem = { xong: 0, dang: 0, bo: 0 };
  for (const id of ids) {
    const t = tienDo[id];
    if (t) dem[t] += 1;
  }
  return { ...dem, tong: ids.length, phanTram: ids.length ? Math.round((dem.xong / ids.length) * 100) : 0 };
}
