/* Móc giao diện cho TRANG TĨNH (Máy tính, Quán Mây, lab-sql, Đấu trường): chúng không chạy script trước-paint của
   React. Nạp đồng bộ trong <head>, SAU /pe-config.js (nơi phát hằng số) và TRƯỚC thẻ CSS để không chớp màu.
   Dùng data-giao-dien, KHÔNG data-theme: Quán Mây đã dùng data-theme cho sáng/tối. Luật giống script của React:
   đã chọn "Đài thiên văn" VÀ (đợt 2 đã mở HOẶC máy này có cookie xem trước). */
(function () {
  try {
    var tv = window.__PE_TV || {};
    var luu = localStorage.getItem('pe-giao-dien');
    var chon = luu === 'lofi' || luu === 'thien-van' ? luu : tv.chuaChon;
    var xemTruoc = /(?:^|;\s*)pe-tv-thu=1(?:;|$)/.test(document.cookie);
    if (chon === 'thien-van' && (tv.dot2 === true || xemTruoc)) document.documentElement.dataset.giaoDien = chon;
  } catch {
    /* kho bị chặn: trang giữ giao diện lofi */
  }
})();
