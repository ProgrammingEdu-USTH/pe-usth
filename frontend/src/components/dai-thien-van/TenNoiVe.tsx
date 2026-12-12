import css from './ten-noi-ve.module.css';

/**
 * Tên của nơi liên kết "về trang chủ" dẫn tới. Chọn Đài thiên văn (đang xem trước) thì `/` là phòng quan trắc, nên
 * chữ "Góc học" đưa người ta tới một phòng mang tên khác. Cả hai chữ cùng nằm trong HTML, CSS ẩn một: không nháy
 * sau hydrate, trình đọc màn hình bỏ qua chữ bị ẩn.
 */
export default function TenNoiVe() {
  return (
    <>
      <span className={css.chiLofi}>Góc học</span>
      <span className={css.chiDai}>Đài thiên văn</span>
    </>
  );
}
