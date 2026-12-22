import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * BÀI KIỂM TRA CUỐI PHẦN — luật và danh sách "phần", dưới dạng hàm thuần.
 *
 * "Phần" (unit) khớp từng nút của bản đồ toàn khoá ở frontend (`frontend/src/lib/lo-trinh/tong.ts`): `id` là chính
 * id nút (`py-nen`, `py-numpy`…) và `codes` là mã các bài của học phần mà nút gom. Danh sách nằm trong
 * `module-test-units.json` (backend không đọc được `frontend/` lúc chạy), và `frontend/e2e/unit/lo-trinh-vung.test.mjs`
 * dựng lại nó từ giáo trình rồi so từng mã, nên giáo trình hay bản đồ đổi mà quên cập nhật file này là đỏ.
 *
 * KHÔNG CÓ BẢNG MỚI. Trạng thái "đã vững" được ĐỌC RA từ những đề đã nộp: `quizzes.kind = 'module_test:<phần>'` cộng
 * `review_quiz_results.score/total`. Làm vậy để triển khai không cần chạy migration, và để không có hai nguồn sự
 * thật (một bảng mastery và một lịch sử nộp có thể lệch nhau). Đổi ngưỡng đạt thì mọi kết quả cũ được đọc lại theo
 * ngưỡng mới — chấp nhận được vì ngưỡng được ghi ở MỘT chỗ này.
 */
const DUONG_DAN = join(__dirname, 'module-test-units.json');

interface Phan {
  id: string;
  codes: string[];
}
interface Danh {
  schema: string;
  course_id: string;
  units: Phan[];
}

const DANH = JSON.parse(readFileSync(DUONG_DAN, 'utf8')) as Danh;

/**
 * Các khoá có bài kiểm tra cuối phần. `GET /me/overview` đọc "đã vững" của từng khoá trong danh sách này chứ không theo
 * khoá đã ghi danh, vì đề kiểm tra phần không đòi ghi danh hay đã học.
 */
export const KHOA_CO_PHAN: readonly string[] = [DANH.course_id];

/** Nhãn `quizzes.kind` của đề kiểm tra cuối phần: tiền tố + id phần. */
export const TIEN_TO_KIEM_TRA_PHAN = 'module_test:';

/** Số câu tối đa mỗi đề, và số câu tối thiểu để một phần có đề. */
export const SO_CAU_DE = 10;
export const SO_CAU_TOI_THIEU = 5;
/** Đạt khi đúng ít nhất 4/5 số câu (10 câu thì ≥ 8). Viết bằng số nguyên để khỏi dính sai số dấu phẩy động. */
const TU = 4;
const MAU = 5;

export const nhanKiemTraPhan = (phan: string): string =>
  `${TIEN_TO_KIEM_TRA_PHAN}${phan}`;

/** Số câu đúng tối thiểu để đạt, theo tổng số câu của đề. */
export function diemDat(tong: number): number {
  return Math.ceil((tong * TU) / MAU);
}

/** Một lượt nộp có đủ để "đã vững" không. Đề quá ngắn (dưới `SO_CAU_TOI_THIEU`) không bao giờ đủ. */
export function laDat(diem: number, tong: number): boolean {
  return tong >= SO_CAU_TOI_THIEU && diem >= diemDat(tong);
}

/** Các phần của một khoá; khoá không có thì mảng rỗng (không throw — như `khoHauKiemCua`). */
export function cacPhanCua(courseId: string): Phan[] {
  return courseId === DANH.course_id ? DANH.units : [];
}

export function phanCua(courseId: string, phan: string): Phan | null {
  return cacPhanCua(courseId).find((p) => p.id === phan) ?? null;
}

/** Lấy id phần từ `kind`, hoặc null khi `kind` không phải đề kiểm tra cuối phần. */
export function phanTuNhan(kind: string | null | undefined): string | null {
  return typeof kind === 'string' && kind.startsWith(TIEN_TO_KIEM_TRA_PHAN)
    ? kind.slice(TIEN_TO_KIEM_TRA_PHAN.length)
    : null;
}
