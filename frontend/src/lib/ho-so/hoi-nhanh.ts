/**
 * Câu trả lời của phần "hỏi vài câu", giữ trên máy trong một khoá riêng. Hồ sơ chỉ đọc nó qua `tuHoiNhanh` (một nguồn bằng
 * chứng như mọi phần khác).
 *
 * Chỉ giữ mã câu, đúng hay sai và thời điểm. Chữ người học gõ không được lưu.
 */
import type { BangChung, KetQua } from './kieu.ts';
import { khoMay, type Chu, type Kho } from './kho.ts';
import { baiRef, MOC_THEO_MA, trangThaiMoc, type TraLoi, type TrangThaiMoc } from './thang.ts';

export const KHOA_HOI_NHANH = 'pe-hoi-nhanh-v1';
export const khoaHoiNhanh = (chu: Chu) => (chu?.that ? `${KHOA_HOI_NHANH}:u${chu.id}` : KHOA_HOI_NHANH);

export type HoiNhanh = {
  tra: TraLoi[];
  /** Số lần đã làm lại từ đầu; lần sau hỏi câu thứ hai của mỗi mốc trước, để không gặp lại đúng câu vừa xem lời giải. */
  luot: number;
  /** Người học chọn học từ bài 1 dù đã trả lời đúng vài phần. */
  tuDau: boolean;
};
export const HOI_NHANH_TRONG: HoiNhanh = { tra: [], luot: 0, tuDau: false };

export function docHoiNhanh(chu: Chu, kho: Kho | null = khoMay()): HoiNhanh {
  try {
    const o = JSON.parse(kho?.getItem(khoaHoiNhanh(chu)) ?? 'null') as Record<string, unknown> | null;
    if (!o || o.v !== 1 || !Array.isArray(o.tra)) return HOI_NHANH_TRONG;
    const tra = (o.tra as Record<string, unknown>[]).flatMap((t) =>
      typeof t?.id === 'string' && typeof t.ma === 'string' && Object.hasOwn(MOC_THEO_MA, t.ma) && (t.dung === null || typeof t.dung === 'boolean')
        ? [{ id: t.id, ma: t.ma, dung: t.dung, luc: Number(t.luc) || 0 }]
        : []);
    return { tra, luot: Number.isInteger(o.luot) ? Math.max(0, o.luot as number) : 0, tuDau: o.tuDau === true };
  } catch {
    return HOI_NHANH_TRONG;
  }
}

export function ghiHoiNhanh(h: HoiNhanh, chu: Chu, kho: Kho | null = khoMay()): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoaHoiNhanh(chu), JSON.stringify({ v: 1, ...h }));
    return true;
  } catch {
    return false;
  }
}

export function xoaHoiNhanh(chu: Chu, kho: Kho | null = khoMay()): void {
  try {
    kho?.removeItem(khoaHoiNhanh(chu));
  } catch {
    /* kho bị chặn: không có gì để xoá */
  }
}

const KET: Partial<Record<TrangThaiMoc, KetQua>> = { dung: 'tu-lam', 'dung-lan-hai': 'sai-lan-dau', 'cho-cau-hai': 'chua-duoc', vap: 'chua-duoc' };

/** Mỗi mốc đã hỏi là một dòng bằng chứng. */
export function tuHoiNhanh(chu: Chu, kho: Kho): BangChung[] {
  const { tra } = docHoiNhanh(chu, kho);
  return [...new Set(tra.map((t) => t.ma))].flatMap((ma) => {
    const ketQua = KET[trangThaiMoc(ma, tra)];
    return ketQua
      ? [{ nguon: 'hoi-nhanh' as const, muc: ma, bai: [baiRef(ma)], kieu: 'tra-loi' as const, ketQua, luc: Math.max(...tra.filter((t) => t.ma === ma).map((t) => t.luc)) }]
      : [];
  });
}
