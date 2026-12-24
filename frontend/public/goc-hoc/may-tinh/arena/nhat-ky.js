const KHOA = 'pe-dau-truong-v1';

export function duoiTaiKhoan(token) {
  try {
    const t = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const id = Number(t.sub);
    return Number.isInteger(id) && id > 0 && typeof t.email === 'string' && !t.email.endsWith('@guest.local') ? `:u${id}` : '';
  } catch { return ''; }
}
const khoa = () => { let t = ''; try { t = localStorage.getItem('pe_access') ?? ''; } catch { } return KHOA + duoiTaiKhoan(t); };

export function docSo() {
  try {
    const s = JSON.parse(localStorage.getItem(khoa()));
    if (s?.v === 1 && s.muc && s.luot) return s;
  } catch { }
  return { v: 1, muc: {}, luot: {} };
}
const luuSo = (s) => { try { localStorage.setItem(khoa(), JSON.stringify(s)); } catch { } };

export function ketQuaCua({ xong, soLanSai, goiY }) {
  if (xong) return goiY ? 'can-goi-y' : soLanSai ? 'sai-lan-dau' : 'tu-lam';
  return soLanSai ? 'chua-duoc' : null;
}

export const daLam = (x) => !!x && (x.xong === 1 || x.k !== 'chua-duoc');

export function ghi(muc, k, luc = Date.now(), loi = null) {
  if (!k) return;
  const s = docSo(), cu = s.muc[muc], l = loi ?? cu?.loi;
  s.muc[muc] = { k: k === 'tu-lam' && cu && cu.k !== 'tu-lam' ? 'sai-lan-dau' : k, luc, lan: (cu?.lan ?? 0) + 1, ...(k !== 'chua-duoc' || daLam(cu) ? { xong: 1 } : {}), ...(l ? { loi: l } : {}) };
  luuSo(s);
}

export function ghiLuot(ten, lich) {
  const s = docSo(), cu = s.luot[ten];
  if (cu && cu[cu.length - 1][0] <= lich[lich.length - 1][0]) return;
  s.luot[ten] = lich;
  luuSo(s);
}
