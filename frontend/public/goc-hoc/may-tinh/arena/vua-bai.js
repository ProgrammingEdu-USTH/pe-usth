// ĐẤU VỚI NGƯỜI THẬT: đề và câu hỏi có thuộc bài hai người đã học không. Máy chủ xét (src/arena/bai-da-hoc.ts), tệp này chỉ đổi kết quả
// thành chữ. Máy chủ cũ chưa gửi các trường này thì trả chuỗi rỗng, không đoán.
import { baiCua } from './chon-de.js';

const so = (ds) => ds.map((ma) => baiCua(ma)?.so).filter(Boolean).sort((a, b) => a - b);
const baiSo = (ds) => { const x = so(ds); return x.length > 4 ? `bài ${x.slice(0, 3).join(', ')} và ${x.length - 3} bài nữa` : `bài ${x.join(', ')}`; };

const thieu = (p, daHoc) => p.lessons.filter((ma) => !daHoc.includes(ma));
/** Đề này đủ bài để làm chưa. null khi máy chủ chưa gửi đủ dữ liệu để biết. */
export const vuaBai = (p, daHoc) => (Array.isArray(daHoc) && Array.isArray(p.lessons) ? !thieu(p, daHoc).length : null);

/** Sảnh đấu code: đề được chọn thế nào, và người này đã đủ bài cho bao nhiêu đề. `daHoc` là mã bài đã hoàn thành, null khi chưa biết. */
export function noiSanh(daHoc, de) {
  if (!Array.isArray(daHoc) || !de.length || de.some((p) => !p.lessons)) return '';
  const n = de.filter((p) => vuaBai(p, daHoc)).length;
  if (n) return `Đề lấy trong những bài <b>cả hai đã hoàn thành</b>. Bạn đã đủ bài cho ${n} trong ${de.length} đề.`;
  return 'Đề nào cũng cần viết hàm (<b>bài 16</b>) và bạn chưa hoàn thành đủ bài cho đề nào. Vẫn đấu được, nhưng đề sẽ có chỗ bạn chưa học ở đây. <b>Đoán kết quả</b> hợp hơn lúc này.';
}

/** Dòng nhỏ ở mỗi đề trong danh sách. */
export function noiDe(p, daHoc) {
  const v = vuaBai(p, daHoc);
  if (v === null) return '';
  const ds = v ? [] : thieu(p, daHoc);
  return v ? 'vừa bài bạn đã học' : ds.length > 3 ? `cần học tới bài ${Math.max(...so(ds))}` : `còn thiếu ${baiSo(ds)}`;
}

/** Trong phòng thi: {vua, chu}. `fit.missing` chỉ là bài của người xem; đối thủ thiếu gì thì máy chủ không nói. */
export function noiTran(fit, congKhai) {
  if (!fit) return null;
  if (fit.shared) return { vua: true, chu: 'Cả hai đã học đủ bài cho đề này.' };
  const vi = congKhai ? 'Hai bạn chưa có đề nào cùng đủ bài. ' : '';
  return { vua: false, chu: vi + (fit.missing?.length ? `Đề này dùng ${baiSo(fit.missing)} mà bạn chưa hoàn thành.` : 'Bạn đã học đủ bài cho đề này, đối thủ thì chưa.') };
}

/** Đoán kết quả: luật ở sảnh, và câu nói lúc đếm ngược. */
export function noiSanhDoan(n) {
  if (!Number.isFinite(n)) return '';
  return n >= 5 ? `Câu hỏi lấy trong những bài cả hai đã hoàn thành. Bạn đã đủ bài cho ${n} câu.`
    : `Câu hỏi ưu tiên bài cả hai đã hoàn thành. Bạn mới đủ bài cho ${n} câu, nên trận sẽ có câu ngoài bài, và câu đó được ghi rõ.`;
}
export function noiTranDoan(ngoai, tong) {
  if (!Number.isFinite(ngoai)) return '';
  return !ngoai ? `Cả ${tong} câu thuộc bài hai bạn đã học` : ngoai >= tong ? 'Hai bạn chưa có bài học chung, nên câu hỏi lấy từ các bài đầu' : `${tong - ngoai} câu thuộc bài hai bạn đã học, ${ngoai} câu cuối thì không`;
}
export const NGOAI_BAI = 'Câu này ngoài những bài cả hai đã học.';
