import { DE, CAU } from './de-theo-bai.js';
import { lucXong, xongLuc } from './doi-thu.js';
import { tongViec } from './thach.js';

const KHOA = 'pe-dau-truong-tran';
export const deCua = (M) => DE.find((d) => d.ma === M.de);
export const cauCua = (M, i = M.i) => CAU.find((c) => c.ma === M.cau[i]);
export const loiCua = (M) => deCua(M).loi[M.loi];
export const tongCua = (M) => tongViec(M.loai, M.de && deCua(M));
export const tenLuot = (M) => `${M.loai}/${M.de}${M.loai === 'bat' ? `#${M.loi}` : ''}`;

export function tao({ loai, de = null, loi = null, cau = null, doi = null }, luc = Date.now()) {
  const M = {
    v: 1, loai, de, loi, cau, doi, batDau: luc, nghi: 0, nghiTu: null, moc: [], het: null,
    soLanSai: 0, goiY: false, saiCuoi: null,
    code: null, buoc: loai === 'bat' ? 1 : 2, thu: [],
    i: 0, chon: [],
  };
  if (loai === 'viet') M.code = maDau(deCua(M));
  return M;
}
export function maDau(de) {
  const ten = de.vao.map((k) => k.ten).join(', ');
  return de.kieu === 'ham' ? `def solve(${ten}):\n    ` : `# Đề đã cho sẵn: ${ten}\n# Gán kết quả vào: ${de.ra}\n`;
}

export const daQua = (M, luc = Date.now()) => (M.het ? M.het.luc : (M.nghiTu ?? luc) - M.batDau - M.nghi);
export const dangDung = (M) => M.nghiTu != null;
export function nghi(M, luc = Date.now()) { if (!M.het) M.nghiTu ??= luc; }
export function choiTiep(M, luc = Date.now()) { if (M.nghiTu != null) { M.nghi += luc - M.nghiTu; M.nghiTu = null; } }

export function toiMoc(M, n, luc) {
  const cu = M.moc.at(-1)?.[1] ?? 0;
  if (n > cu || M.loai === 'doan') M.moc.push([Math.max(0, daQua(M, luc)), n]);
}
export const daXong = (M) => M.moc.at(-1)?.[1] ?? 0;

export function traLoi(M, chon, luc = Date.now()) {
  const c = cauCua(M), dung = chon === c.dung;
  M.chon.push(chon);
  toiMoc(M, daXong(M) + dung, luc);
  nghi(M, luc);
  return dung;
}
export const dangXem = (M) => M.chon.length > M.i;

export function ketThuc(M, { boCuoc = false, daThu } = {}, luc = Date.now()) {
  const qua = boCuoc ? daQua(M, luc) : M.moc.at(-1)[0];
  choiTiep(M, luc);
  M.het = { luc: qua, boCuoc, daThu };
}

export function ketCuc(M) {
  if (M.het.boCuoc) return 'bo';
  if (!M.doi) return 'mot-minh';
  const toi = M.het.luc, ho = lucXong(M.doi.lich);
  if (M.loai === 'doan') {
    const a = daXong(M), b = M.doi.lich.at(-1)[1];
    return a === b ? 'hoa' : a > b ? 'thang' : 'sau';
  }
  return toi === ho ? 'hoa' : toi < ho ? 'thang' : 'sau';
}
export const doiDaXong = (M, luc) => (M.doi ? xongLuc(M.doi.lich, daQua(M, luc)) : 0);
export const doiXongTruoc = (M, luc) => !!M.doi && !M.het && daQua(M, luc) >= lucXong(M.doi.lich);

export const cat = (M) => { try { if (M) sessionStorage.setItem(KHOA, JSON.stringify(M)); else sessionStorage.removeItem(KHOA); } catch { } };
export function lay() {
  try {
    const M = JSON.parse(sessionStorage.getItem(KHOA));
    if (M?.v !== 1 || (M.doi && !M.doi.lich?.length)) return null;
    return (M.loai === 'doan' ? M.cau.length === 5 && M.cau.every((_, i) => cauCua(M, i)) : deCua(M) && (M.loai !== 'bat' || loiCua(M)?.code)) ? M : null;
  } catch { return null; }
}
