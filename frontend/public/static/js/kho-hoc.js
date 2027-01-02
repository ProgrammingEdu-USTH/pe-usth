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
      try { var s = ls(); if (s) s.removeItem(that); } catch {  }
    },
  };
})();
