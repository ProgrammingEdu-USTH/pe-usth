/**
 * Tiến độ mini project, lưu TRÊN MÁY người học (localStorage). Không có đường nào ở máy chủ nhận nó: ca thử nằm trong
 * trang nên máy chủ cũng chỉ tin lời máy khách. Chỉ giữ hai thứ: file code đang viết dở và các chặng đã qua.
 *
 * Đổi đề hay ca thử thì đổi `phienBan` của project: bản lưu cũ bị bỏ (đúng cách `useLessonDraft` bỏ nháp khi bài đổi
 * `revision`), thay vì cho người học chạy code cũ với đề mới rồi báo "đã xong" sai.
 */
import { khoHoc } from '../kho-hoc.ts';

export type TienDoLam = { code: string | null; xong: string[] };

export const TIEN_TO_KHOA = 'pe-du-an:';
/** Trần độ dài file lưu: đủ rộng cho một project, đủ hẹp để dữ liệu hỏng không phình localStorage. */
export const TRAN_CODE = 20000;

type Kho = Pick<Storage, 'getItem' | 'setItem'>;
type Mo = { id: string; phienBan: number; chang: ReadonlyArray<{ id: string }> };

/** Qua `khoHoc` (T-03): khách ghi vào bộ nhớ trang, người dùng ghi vào ngăn `:u<sub>` của mình. */
function khoMay(): Kho | null {
  return khoHoc;
}

export const khoaLuu = (id: string) => `${TIEN_TO_KHOA}${id}`;

/** Dữ liệu hỏng, sai phiên bản, chặng đã bị gỡ: đều bị bỏ qua, trả về trạng thái trống. */
export function docTienDoLam(du: Mo, kho: Kho | null = khoMay()): TienDoLam {
  const trong: TienDoLam = { code: null, xong: [] };
  try {
    const tho: unknown = JSON.parse(kho?.getItem(khoaLuu(du.id)) ?? 'null');
    if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return trong;
    const o = tho as Record<string, unknown>;
    if (o.v !== du.phienBan) return trong;
    const biet = new Set(du.chang.map((c) => c.id));
    const xong = Array.isArray(o.xong) ? [...new Set(o.xong.filter((x): x is string => typeof x === 'string' && biet.has(x)))] : [];
    const code = typeof o.code === 'string' && o.code.length <= TRAN_CODE ? o.code : null;
    return { code, xong };
  } catch {
    return trong;
  }
}

/** Trả `false` khi trình duyệt không cho ghi, để giao diện đừng báo đã lưu. */
export function ghiTienDoLam(du: Mo, t: TienDoLam, kho: Kho | null = khoMay()): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoaLuu(du.id), JSON.stringify({ v: du.phienBan, code: t.code?.slice(0, TRAN_CODE) ?? null, xong: t.xong }));
    return true;
  } catch {
    return false;
  }
}

/** Chặng đầu tiên chưa xong (mặc định mở chặng này), hoặc chặng cuối khi đã xong hết. */
export function changTiep(du: Mo, xong: readonly string[]): number {
  const i = du.chang.findIndex((c) => !xong.includes(c.id));
  return i < 0 ? du.chang.length - 1 : i;
}
