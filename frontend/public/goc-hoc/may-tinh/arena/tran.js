// MỘT TRẬN LUYỆN: trạng thái và luật, không đụng DOM. Trạng thái là JSON thuần, cất ở sessionStorage sau mỗi thay đổi nên tải
// lại trang hay lỡ bấm Back không mất bài đang viết.
//
// Luật cho người mới: không có hạn giờ, không giới hạn số lần nộp, đối thủ xong trước thì trận vẫn mở tới khi người chơi làm
// xong hoặc tự dừng. Đồng hồ chạy lên, và đứng lại khi họ đọc lời giải thích hoặc rời trang.
import { DE, CAU } from './de-theo-bai.js';
import { lucXong, xongLuc } from './doi-thu.js';
import { tongViec } from './thach.js';

const KHOA = 'pe-dau-truong-tran';
export const deCua = (M) => DE.find((d) => d.ma === M.de);
export const cauCua = (M, i = M.i) => CAU.find((c) => c.ma === M.cau[i]);
export const loiCua = (M) => deCua(M).loi[M.loi];
export const tongCua = (M) => tongViec(M.loai, M.de && deCua(M));
/** Tên để ghi sổ và để đua lại: mỗi bản sai của chế độ Bắt lỗi là một đường đua riêng. */
export const tenLuot = (M) => `${M.loai}/${M.de}${M.loai === 'bat' ? `#${M.loi}` : ''}`;

/** `doi` là đối thủ {kieu, ten, lich} hoặc null. */
export function tao({ loai, de = null, loi = null, cau = null, doi = null }, luc = Date.now()) {
  const M = {
    v: 1, loai, de, loi, cau, doi, batDau: luc, nghi: 0, nghiTu: null, moc: [], het: null,
    soLanSai: 0, goiY: false, saiCuoi: null,    // Viết mã, Bắt lỗi
    code: null, buoc: loai === 'bat' ? 1 : 2, thu: [], // Bắt lỗi: bước 1 tìm đầu vào, bước 2 sửa mã
    i: 0, chon: [],                                     // Đoán kết quả
  };
  if (loai === 'viet') M.code = maDau(deCua(M));
  return M;
}
/** Dòng chú thích đầu ô soạn mã. Chạy được ngay, nên người mới bấm Chạy thử sớm vẫn nhận câu "chưa gán", không phải lỗi cú pháp. */
export function maDau(de) {
  const ten = de.vao.map((k) => k.ten).join(', ');
  return de.kieu === 'ham' ? `def solve(${ten}):\n    ` : `# Đề đã cho sẵn: ${ten}\n# Gán kết quả vào: ${de.ra}\n`;
}

/** Số ms đã chơi, không kể lúc nghỉ. */
export const daQua = (M, luc = Date.now()) => (M.het ? M.het.luc : (M.nghiTu ?? luc) - M.batDau - M.nghi);
export const dangDung = (M) => M.nghiTu != null;
export function nghi(M, luc = Date.now()) { if (!M.het) M.nghiTu ??= luc; }
export function choiTiep(M, luc = Date.now()) { if (M.nghiTu != null) { M.nghi += luc - M.nghiTu; M.nghiTu = null; } }

/** Ghi mốc "đã xong n việc". `luc` là lúc người chơi BẤM, để thời gian nạp Python không tính vào trận. */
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
/** Đang xem lời giải thích của câu hiện tại (đồng hồ đứng). */
export const dangXem = (M) => M.chon.length > M.i;

/** `daThu`: số đầu vào khác nhau mà máy đã thử ở lần nộp đạt, để màn kết quả nói bằng chứng trước, thời gian sau. */
export function ketThuc(M, { boCuoc = false, daThu } = {}, luc = Date.now()) {
  const qua = boCuoc ? daQua(M, luc) : M.moc.at(-1)[0];
  choiTiep(M, luc);
  M.het = { luc: qua, boCuoc, daThu };
}

/** Kết cục so với đối thủ: thang | sau | hoa | mot-minh | bo. Đoán kết quả chỉ so số câu đúng, trả lời nhanh không được thêm gì. */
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

export const cat = (M) => { try { if (M) sessionStorage.setItem(KHOA, JSON.stringify(M)); else sessionStorage.removeItem(KHOA); } catch { /* chế độ riêng tư */ } };
/** Trận dở của tab này. Đề đã đổi từ lúc đó thì bỏ. */
export function lay() {
  try {
    const M = JSON.parse(sessionStorage.getItem(KHOA));
    if (M?.v !== 1 || (M.doi && !M.doi.lich?.length)) return null;
    return (M.loai === 'doan' ? M.cau.length === 5 && M.cau.every((_, i) => cauCua(M, i)) : deCua(M) && (M.loai !== 'bat' || loiCua(M)?.code)) ? M : null;
  } catch { return null; }
}
