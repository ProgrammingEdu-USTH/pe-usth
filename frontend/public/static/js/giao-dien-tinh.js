(function () {
  try {
    var tv = window.__PE_TV || {};
    var luu = localStorage.getItem('pe-giao-dien');
    var chon = luu === 'lofi' || luu === 'thien-van' ? luu : tv.chuaChon;
    var xemTruoc = /(?:^|;\s*)pe-tv-thu=1(?:;|$)/.test(document.cookie);
    if (chon === 'thien-van' && (tv.dot2 === true || xemTruoc)) document.documentElement.dataset.giaoDien = chon;
  } catch {
  }
})();
