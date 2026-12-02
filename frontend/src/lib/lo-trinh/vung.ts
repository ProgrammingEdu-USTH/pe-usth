/**
 * TRẠNG THÁI "ĐÃ VỮNG" của từng phần Python, đọc từ `GET /api/courses/python_advanced/module-tests`.
 *
 * "Đã vững" CHỈ đến từ bài kiểm tra cuối phần đã nộp và chấm ở máy chủ (xem src/quizzes/module-test.ts): giao diện
 * không có nút tự đánh dấu. Hàm ở đây chỉ ĐỌC response; hình dạng lạ trả `null` thay vì dựng một bảng toàn "chưa vững"
 * — số liệu bịa ra sẽ nói với người đã vững 8 phần rằng họ chưa vững phần nào.
 */
export type VungNut = {
  /** Đã có lượt nộp đạt (đúng từ `diemDat` câu). */
  daVung: boolean;
  luot: number;
  /** Lượt tốt nhất, hoặc null khi chưa nộp lần nào. */
  tot: { diem: number; tong: number } | null;
  /** Số câu của đề (0 khi phần chưa có câu hỏi). */
  soCau: number;
  /** Máy chủ nói phần này làm được bài kiểm tra chưa. */
  coDe: boolean;
  diemDat: number;
};

const soNguyen = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : null);
const banGhi = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : null);

export function docVung(raw: unknown): Record<string, VungNut> | null {
  const x = banGhi(raw);
  if (!x || !Array.isArray(x.units)) return null;
  const ra: Record<string, VungNut> = {};
  for (const item of x.units) {
    const u = banGhi(item);
    const id = typeof u?.unit === 'string' ? u.unit : null;
    const soCau = soNguyen(u?.question_count);
    const diemDat = soNguyen(u?.pass_mark);
    if (!u || !id || soCau === null || diemDat === null) continue;
    const diem = soNguyen(u.best_score), tong = soNguyen(u.best_total);
    ra[id] = {
      daVung: u.mastered === true,
      luot: soNguyen(u.attempts) ?? 0,
      tot: diem !== null && tong !== null ? { diem, tong } : null,
      soCau,
      coDe: u.can_take === true,
      diemDat,
    };
  }
  return ra;
}
