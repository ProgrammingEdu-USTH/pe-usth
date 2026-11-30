/**
 * MỘT CỜ quyết trang chủ là gì. Bật = `/` hiện phòng quan trắc (rewrite trong next.config.ts), phòng lofi "Góc học"
 * dọn sang `/goc-hoc` và đài trỏ tới đó cho ôn tập, thành tựu. Tắt (mặc định, như trên main) = `/` vẫn là Góc học và đài ở
 * `/dai-thien-van`. Muốn đổi trang chủ trên nhánh nào chỉ sửa đúng dòng dưới; e2e đọc cờ này nên không phải sửa test.
 */
export const DAI_LA_TRANG_CHU: boolean = false;

/** Đường của phòng lofi theo cờ trên. */
export const PHONG_CU: string = DAI_LA_TRANG_CHU ? '/goc-hoc' : '/';
