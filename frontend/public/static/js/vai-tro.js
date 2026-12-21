/**
 * vai-tro.js — bản JS thuần của `src/lib/phien-token.ts` (vaiTroTuToken / subTuToken) cho các trang tĩnh
 * không import được TypeScript (Quán Mây, máy tính Góc học, Đấu trường).
 *
 * Gán `window.PE_VAI_TRO = { vaiTro(access?), sub(access?) }`. Không đối số thì đọc `localStorage.pe_access`, đúng nguồn
 * mà `src/lib/auth-session.ts` đọc. `e2e/unit/vai-tro.test.mjs` chạy tệp này và bản TS trên cùng một bộ token mẫu và đòi
 * cùng kết quả: sửa luật ở MỘT bên thì bên kia phải đi theo.
 *
 * Luật (quyết định của chủ dự án): ai chưa đăng nhập tài khoản THẬT đều là 'khach', kể cả người còn giữ phiên khách cũ.
 * 'nguoi-dung' khi payload có `loai === 'nguoi-dung'`, hoặc token cũ chưa có `loai` mà có email không phải `@guest.local`.
 * Chỉ ĐỌC, không kiểm chữ ký: đây là chuyện giao diện (hiện gì, lưu ở đâu), quyền thật do máy chủ quyết.
 */
(function () {
  'use strict';

  function docAccess() {
    try { return localStorage.getItem('pe_access'); } catch { return null; }
  }

  function payload(access) {
    if (!access) return null;
    try {
      var p = String(access).split('.')[1];
      if (!p) return null;
      var o = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch {
      return null;
    }
  }

  function vaiTro(access) {
    var p = payload(arguments.length ? access : docAccess());
    if (!p) return 'khach';
    if (p.loai !== undefined) return p.loai === 'nguoi-dung' ? 'nguoi-dung' : 'khach';
    var email = typeof p.email === 'string' ? p.email : null;
    return email !== null && !/@guest\.local$/.test(email) ? 'nguoi-dung' : 'khach';
  }

  function sub(access) {
    var p = payload(arguments.length ? access : docAccess());
    var s = p ? p.sub : null;
    return typeof s === 'string' || typeof s === 'number' ? String(s) : null;
  }

  window.PE_VAI_TRO = { vaiTro: vaiTro, sub: sub };
})();
