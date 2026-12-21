/**
 * Luật HỌC THỬ dành cho KHÁCH (người chưa đăng nhập tài khoản thật) — MỘT chỗ khai, mọi nơi đọc ở đây.
 *
 * Quyết định sản phẩm (21/12/2026): khách không có tài khoản trong DB, không có phiên, không để lại dấu vết nào
 * (không enrollment, không tiến độ, không sự kiện, không cache theo người). Cái duy nhất khách được là ĐỌC công khai
 * vài bài đầu của MỘT khoá để trải nghiệm; muốn học tiếp hay dùng tính năng khác thì phải đăng nhập.
 *
 * Số bài và mã khoá để ở đây chứ không rải vào controller/service: đổi "3 bài đầu" thành 5 là sửa một dòng, và
 * test đọc chính hằng này nên không có con số thứ hai để lệch.
 */

/** Khoá duy nhất cho học thử: giáo trình đang chạy (pe-da, "Python cho Data Analyst"). */
export const KHOA_HOC_THU = 'python_advanced';

/** Khách học thử các bài có `sort_order` từ 1 tới số này (bài đầu là 1). */
export const SO_BAI_HOC_THU = 3;

/** Bài `lessonNo` có nằm trong phần học thử không. Số không nguyên (NaN, 1.5) là KHÔNG. */
export function laBaiHocThu(lessonNo: number): boolean {
  return (
    Number.isInteger(lessonNo) && lessonNo >= 1 && lessonNo <= SO_BAI_HOC_THU
  );
}
