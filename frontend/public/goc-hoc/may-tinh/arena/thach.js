// THÁCH BẠN BÈ bằng đường dẫn, không cần máy chủ: cả lời thách nằm sau dấu # nên trình duyệt không gửi nó đi đâu.
//
// Nội dung: đề nào, chế độ nào, và người gửi xong từng việc lúc nào. KHÔNG kèm mã nguồn. Ai cũng sửa được đường dẫn, nên màn
// nhận thách phải nói kết quả do người gửi tự gửi, và lời thách không bao giờ được tính XP hay Elo.
import { DE, CAU } from './de-theo-bai.js';

const TEN_DAI = 20, MS_DAI = 6 * 3600_000;
export const tongViec = (loai, de) => (loai === 'viet' ? de.thu.length : loai === 'bat' ? 2 : 5);

const sang64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tu64 = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

/** {loai, de?, loi?, cau?, ten, lich} thành phần sau dấu #. */
export const maHoa = (t) => `thach=${sang64(JSON.stringify({ v: 1, k: t.loai, d: t.de, l: t.loi, c: t.cau, t: t.ten.trim().slice(0, TEN_DAI), r: t.lich }))}`;

/** Đọc lời thách. Sai một chỗ là trả null: đường dẫn này do người khác đưa. */
export function giaiMa(hash) {
  const m = /^#?thach=([\w-]{1,4000})$/.exec(hash ?? '');
  if (!m) return null;
  try {
    const { v, k: loai, d, l, c, t: ten, r: lich } = JSON.parse(tu64(m[1]));
    if (v !== 1 || typeof ten !== 'string' || ten.length > TEN_DAI) return null;
    let de = null;
    if (loai === 'doan') {
      if (!Array.isArray(c) || c.length !== 5 || new Set(c).size !== 5 || !c.every((x) => CAU.some((y) => y.ma === x))) return null;
    } else {
      de = DE.find((x) => x.ma === d);
      if (!de || !['viet', 'bat'].includes(loai) || (loai === 'bat' && !de.loi[l]?.code)) return null;
    }
    const tong = tongViec(loai, de);
    if (!Array.isArray(lich) || !lich.length || lich.length > 40) return null;
    let [t0, n0] = [0, 0];
    for (const moc of lich) {
      if (!Array.isArray(moc) || moc.length !== 2) return null;
      const [t, n] = moc;
      if (!Number.isInteger(t) || !Number.isInteger(n) || t < t0 || t > MS_DAI || n < n0 || n > tong) return null;
      [t0, n0] = [t, n];
    }
    if (loai === 'doan' ? lich.length !== 5 : n0 !== tong) return null;
    return { loai, ...(de ? { de: de.ma } : { cau: c }), ...(loai === 'bat' ? { loi: l } : {}), ten: ten.trim(), lich };
  } catch { return null; }
}
