/**
 * QUYỀN CỦA KHÁCH — một chỗ khai, mọi nơi hỏi (T-03, quyết định của chủ dự án 21/12/2026).
 *
 * Khách = chưa đăng nhập tài khoản thật (kể cả người còn giữ phiên khách cũ — xem `phien-token.ts`). Khách KHÔNG lưu gì
 * ở máy chủ hay ở trình duyệt, và chỉ HỌC THỬ: 3 bài đầu của khoá Python. Mọi thứ khác đòi đăng nhập.
 *
 * ĐÂY LÀ KHOÁ Ở GIAO DIỆN. Nội dung ba khoá tĩnh (Database, Database Advanced, Machine Learning) là tệp công khai dưới
 * `/static/courses`, `/ide` chạy được bằng Pyodide ngay trên máy: ai gõ thẳng địa chỉ tệp vẫn lấy được. Phần được máy
 * chủ giữ thật là khoá Python (route `/api/hoc-thu/*` chỉ trả 3 bài đầu, bài khác 403 `LOGIN_REQUIRED`) và mọi thứ ghi.
 */
import { vaiTro, type VaiTro } from './auth-session.ts';

/** Khoá được học thử và số bài đầu mở cho khách — khai MỘT chỗ, đừng chép con số sang nơi khác. */
export const KHOA_HOC_THU = 'python_advanced';
export const SO_BAI_HOC_THU = 3;

/** Bài `lessonNo` (đếm từ 1 như `sort_order`) của khoá `courseId` có nằm trong phần học thử không. */
export function laBaiHocThu(courseId: string, lessonNo: number): boolean {
  return courseId === KHOA_HOC_THU && Number.isInteger(lessonNo) && lessonNo >= 1 && lessonNo <= SO_BAI_HOC_THU;
}

/** Vai trò này mở được bài này không: người dùng mở hết, khách chỉ phần học thử. */
export function moDuocBai(vt: VaiTro, courseId: string, lessonNo: number): boolean {
  return vt === 'nguoi-dung' || laBaiHocThu(courseId, lessonNo);
}

/**
 * Một lượt mở bài của MỘT vai trò đi đường nào:
 *  · `'nguoi-dung'` — đường đầy đủ (API có token: hồ sơ, ghi danh, nội dung, hoàn thành, sự kiện).
 *  · `'hoc-thu'`    — khách, bài 1..SO_BAI_HOC_THU của khoá Python: chỉ GET công khai, 0 lượt ghi.
 *  · `{ chan }`     — khách bị chặn: hiện lời mời đăng nhập, KHÔNG gọi API nội dung nào.
 */
export type HuongTaiBai = 'nguoi-dung' | 'hoc-thu' | { chan: TinhNang };

export function huongTaiBai(vt: VaiTro, courseId: string, lessonNo: number, laKhoaTinh: boolean): HuongTaiBai {
  if (vt === 'nguoi-dung') return 'nguoi-dung';
  if (laKhoaTinh) return { chan: 'khoa-tinh' };
  return laBaiHocThu(courseId, lessonNo) ? 'hoc-thu' : { chan: 'bai-tiep' };
}

/** Tuyến công khai của máy chủ cho bài học thử (khuôn JSON giống `/api/courses/python_advanced/lessons/:n/content`). */
export const duongHocThu = (lessonNo: number) => `/api/hoc-thu/lessons/${lessonNo}/content`;

export type PayloadHocThu = { lesson?: { contentJson?: unknown; title?: string; xpReward?: number } };
export type KetQuaHocThu =
  | { trangThai: 'ok'; payload: PayloadHocThu }
  | { trangThai: 'khoa' }
  | { trangThai: 'loi'; status: number };

/**
 * Lấy bài học thử của khách: MỘT `GET` trần, không `Authorization`, không `credentials`, không refresh. 403 (máy chủ nói
 * bài này ngoài phần học thử) là `'khoa'`, không phải lỗi. Nhận `fetchFn` để test đếm được từng lời gọi.
 */
export async function layBaiHocThu(
  origin: string,
  lessonNo: number,
  fetchFn: typeof fetch = fetch,
): Promise<KetQuaHocThu> {
  const res = await fetchFn(`${origin}${duongHocThu(lessonNo)}`);
  if (res.status === 403) return { trangThai: 'khoa' };
  if (!res.ok) return { trangThai: 'loi', status: res.status };
  return { trangThai: 'ok', payload: (await res.json()) as PayloadHocThu };
}

/** Các tính năng đóng với khách — khoá giao diện đọc cùng một danh sách để lời mời đăng nhập đồng giọng. */
export type TinhNang =
  | 'khoa-tinh'
  | 'ide'
  | 'dau-truong'
  | 'du-an'
  | 'de-on'
  | 'kiem-tra-phan'
  | 'ung-dung-may-tinh'
  | 'bai-tiep';

/** Câu mời đăng nhập theo tính năng (ngắn, cùng giọng với giao diện). */
export const LOI_MOI: Record<TinhNang, string> = {
  'khoa-tinh': 'Khoá này dành cho tài khoản đã đăng nhập.',
  ide: 'Bàn thí nghiệm dành cho tài khoản đã đăng nhập.',
  'dau-truong': 'Đấu trường dành cho tài khoản đã đăng nhập.',
  'du-an': 'Mini project dành cho tài khoản đã đăng nhập.',
  'de-on': 'Đề ôn tập dành cho tài khoản đã đăng nhập.',
  'kiem-tra-phan': 'Bài kiểm tra cuối phần dành cho tài khoản đã đăng nhập.',
  'ung-dung-may-tinh': 'Ứng dụng này dành cho tài khoản đã đăng nhập.',
  'bai-tiep': `Bạn đã học thử hết ${SO_BAI_HOC_THU} bài đầu. Đăng nhập để học tiếp.`,
};

/**
 * Địa chỉ nội bộ an toàn để quay lại sau đăng nhập — CHỐNG CHUYỂN HƯỚNG MỞ (`?next=//evil.com`). Chỉ nhận chuỗi:
 *  · bắt đầu bằng ĐÚNG MỘT dấu `/` (không `//`, không `/\`, không `http…`, không `javascript:`);
 *  · không chứa dấu `\` ở bất kỳ đâu và không chứa ký tự điều khiển (tab/xuống dòng): trình duyệt BỎ chúng khi phân tích
 *    URL nên `/<tab>/evil.com` thành `//evil.com`;
 *  · dài tối đa 500 ký tự (hash `#code=` của /ide dài hơn thì về `/` chứ không cắt).
 * Có thể kèm `?query` và `#hash` (Quán Mây dùng `/quan-may#ep4`). Sai thì `null` và người gọi về `/`.
 */
export function diaChiQuayLaiAnToan(giaTri: string | null | undefined): string | null {
  if (!giaTri || giaTri.length > 500) return null;
  if (!giaTri.startsWith('/') || giaTri.startsWith('//')) return null;
  if (giaTri.includes('\\') || /[\u0000-\u001f\u007f]/.test(giaTri)) return null;
  return giaTri;
}

/** `/login?next=…` hoặc `/register?next=…`; không `next` khi địa chỉ quay lại không hợp lệ. */
export function duongDangNhap(quayLai: string | null | undefined, trang: 'login' | 'register' = 'login'): string {
  const next = diaChiQuayLaiAnToan(quayLai);
  return next ? `/${trang}?next=${encodeURIComponent(next)}` : `/${trang}`;
}

/** Đọc `?next=` từ chuỗi truy vấn (`location.search`); null nếu thiếu hoặc không an toàn. */
export function docDiaChiQuayLai(search: string): string | null {
  return diaChiQuayLaiAnToan(new URLSearchParams(search).get('next'));
}

/** Vai trò hiện tại — mỏng, để component import một chỗ. */
export { vaiTro };
