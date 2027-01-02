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
