// SỔ KẾT QUẢ của Đấu trường, lưu trên máy người chơi. Hai nơi đọc: chon-de.js (đề nào nên ra tiếp) và hồ sơ người học chung
// (docs/ho-so-nguoi-hoc.md, hàm docDauTruong ở src/lib/ho-so khi phần đó lên main).
//
// Khoá `pe-dau-truong-v1`, tài khoản thật có đuôi `:u<id>`:
//   {v: 1, muc: {"viet/PY14-di-tre": {k: "tu-lam", luc: 1766…, lan: 2}}, luot: {"viet/PY14-di-tre": [[ms, số việc], …]}}
//   muc   mỗi đề (hoặc câu) MỘT dòng, làm lại thì sửa dòng cũ. k là một trong tu-lam | sai-lan-dau | can-goi-y | chua-duoc.
//         `loi` là kiểu sai ở lần nộp hỏng gần nhất, chỉ có khi máy đã sửa thử đúng một chỗ và mã chạy đúng (timChoSua).
//         k là lần gần nhất; `xong: 1` là đã từng làm xong, để làm lại mà bỏ dở thì sảnh không bớt đi một đề đã xong.
//         `dau` là lần đầu TỰ làm được, ghi một lần rồi giữ: sổ tay cần nó để biết hai lần làm cách nhau bao lâu.
//   luot  lượt nhanh nhất, để đua lại với chính mình.
// Không lưu mã nguồn, không lưu đối thủ. Người chơi sửa được tệp này, nên đừng dùng nó để cộng XP, Elo hay phát huy hiệu.
const KHOA = 'pe-dau-truong-v1';

/** Tài khoản đang đăng nhập, đọc từ token của app. Khách và người chưa đăng nhập dùng chung một sổ (đuôi rỗng). */
export function duoiTaiKhoan(token) {
  try {
    const t = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const id = Number(t.sub);
    return Number.isInteger(id) && id > 0 && typeof t.email === 'string' && !t.email.endsWith('@guest.local') ? `:u${id}` : '';
  } catch { return ''; }
}
const khoa = () => { let t = ''; try { t = localStorage.getItem('pe_access') ?? ''; } catch { /* chế độ riêng tư */ } return KHOA + duoiTaiKhoan(t); };

export function docSo() {
  try {
    const s = JSON.parse(localStorage.getItem(khoa()));
    if (s?.v === 1 && s.muc && s.luot) return s;
  } catch { /* hỏng hoặc chưa có: coi như sổ trắng */ }
  return { v: 1, muc: {}, luot: {} };
}
const luuSo = (s) => { try { localStorage.setItem(khoa(), JSON.stringify(s)); } catch { /* đầy hoặc chế độ riêng tư: vẫn chơi được */ } };

/**
 * Lượt chơi này nói gì về người chơi. null nghĩa là không nói gì, và khi đó KHÔNG ghi: bỏ dở mà chưa nộp sai lần nào, hay thua
 * vì chậm, không phải bằng chứng là chưa biết bài.
 */
export function ketQuaCua({ xong, soLanSai, goiY }) {
  if (xong) return goiY ? 'can-goi-y' : soLanSai ? 'sai-lan-dau' : 'tu-lam';
  return soLanSai ? 'chua-duoc' : null;
}

/** Đề này đã từng làm xong chưa. */
export const daLam = (x) => !!x && (x.xong === 1 || x.k !== 'chua-duoc');

const tuLam = (k) => k === 'tu-lam' || k === 'sai-lan-dau';

/** Ghi một lượt. Lần trước chưa tự làm được mà lần này làm được ngay thì là "sai lần đầu", vì đề đã quen. */
export function ghi(muc, k, luc = Date.now(), loi = null) {
  if (!k) return;
  const s = docSo(), cu = s.muc[muc], l = loi ?? cu?.loi;
  const dau = cu?.dau ?? (cu && tuLam(cu.k) ? cu.luc : tuLam(k) ? luc : undefined); // sổ cũ chưa có `dau`: lấy lần gần nhất còn biết
  s.muc[muc] = { k: k === 'tu-lam' && cu && cu.k !== 'tu-lam' ? 'sai-lan-dau' : k, luc, lan: (cu?.lan ?? 0) + 1, ...(k !== 'chua-duoc' || daLam(cu) ? { xong: 1 } : {}), ...(dau ? { dau } : {}), ...(l ? { loi: l } : {}) };
  luuSo(s);
}

export function ghiLuot(ten, lich) {
  const s = docSo(), cu = s.luot[ten];
  if (cu && cu[cu.length - 1][0] <= lich[lich.length - 1][0]) return;
  s.luot[ten] = lich;
  luuSo(s);
}
