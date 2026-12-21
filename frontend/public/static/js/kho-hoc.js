/**
 * kho-hoc.js — bản JS thuần của `src/lib/kho-hoc.ts` cho trang tĩnh (máy tính Góc học, Đấu trường).
 * PHẢI nạp SAU `vai-tro.js` (nó đọc `window.PE_VAI_TRO`). Gán `window.PE_KHO = { doc, ghi, xoa }`.
 *
 *  · KHÁCH: một `Map` ở bộ nhớ trang, không chạm localStorage/sessionStorage; tải lại là mất.
 *  · NGƯỜI DÙNG: localStorage, khoá gắn hậu tố `:u<sub>` — hai tài khoản chung một trình duyệt không thấy dữ liệu nhau.
 *
 * Khoá tính ở MỖI lần đọc/ghi (phiên có thể đổi giữa chừng). Khuôn khoá phải bằng `kho-hoc.ts`:
 * `e2e/unit/kho-hoc.test.mjs` chạy cả hai bản trên cùng một chuỗi thao tác và đòi cùng khoá.
 * Khoá cũ không hậu tố (trước T-03) khách KHÔNG đọc; người dùng được hỏi ở React (`HoiDuLieuCu`), không ở đây.
 */
(function () {
  'use strict';

  var boNho = {};

  function ls() {
    try { return window.localStorage; } catch { return null; }
  }

  function khoaThat(khoa) {
    var vt = window.PE_VAI_TRO;
    if (!vt || vt.vaiTro() !== 'nguoi-dung') return null;
    var sub = vt.sub();
    return sub === null ? null : khoa + ':u' + sub;
  }

  window.PE_KHO = {
    doc: function (khoa) {
      var that = khoaThat(khoa);
      if (that === null) return Object.prototype.hasOwnProperty.call(boNho, khoa) ? boNho[khoa] : null;
      try { var s = ls(); return s ? s.getItem(that) : null; } catch { return null; }
    },
    ghi: function (khoa, giaTri) {
      var that = khoaThat(khoa);
      if (that === null) { boNho[khoa] = String(giaTri); return true; }
      try { var s = ls(); if (!s) return false; s.setItem(that, giaTri); return true; } catch { return false; }
    },
    xoa: function (khoa) {
      var that = khoaThat(khoa);
      if (that === null) { delete boNho[khoa]; return; }
      try { var s = ls(); if (s) s.removeItem(that); } catch { /* bỏ qua */ }
    },
  };
})();
