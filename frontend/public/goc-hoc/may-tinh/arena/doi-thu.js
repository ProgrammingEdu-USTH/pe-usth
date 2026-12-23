// ĐỐI THỦ khi luyện: một dãy mốc [[ms, số việc đã xong], …] có sẵn từ đầu trận. Máy, kỷ lục của chính người chơi và lượt chơi
// của bạn gửi qua đường dẫn đều có dạng này, nên màn đấu không cần biết đang đua với ai.
//
// MÁY LÀ KỊCH BẢN MÔ PHỎNG, KHÔNG PHẢI AI: nó không đọc đề và không viết mã, chỉ là lịch hẹn giờ. Giao diện phải nói vậy.
// Các con số dưới đây là giả định, chưa đo với người học. Khi có số đo thật thì chỉnh ở đây.
export const MUC = [
  { id: 'de', ten: 'Máy dễ', nhip: [2, 3], cau: 25, trung: 0.5 },
  { id: 'vua', ten: 'Máy vừa', nhip: [1.2, 1.7], cau: 15, trung: 0.7 },
  { id: 'kho', ten: 'Máy khó', nhip: [0.6, 0.9], cau: 8, trung: 0.9 },
];
const giua = (r, a, b) => a + r() * (b - a);

/** Thời gian ước tính (giây) để người đã học bài đó làm xong. */
const uocTinh = (loai, soDong) => (loai === 'bat' ? 60 + 15 * soDong : 60 + 30 * soDong);

/** Lịch của máy. `tong` là số việc phải xong (bài thử, hai bước, hoặc năm câu). `r` cho số ngẫu nhiên trong [0, 1). */
export function lichMay(muc, loai, { soDong = 1, tong }, r = Math.random) {
  const m = MUC.find((x) => x.id === muc) ?? MUC[0];
  if (loai === 'doan') {
    let t = 0, dung = 0;
    return Array.from({ length: tong }, () => { t += Math.round(m.cau * 1000 * giua(r, 0.7, 1.3)); dung += r() < m.trung; return [t, dung]; });
  }
  const het = Math.round(uocTinh(loai, soDong) * 1000 * giua(r, ...m.nhip));
  const chang = loai === 'bat' ? [[0.45, 1], [1, 2]] : [[0.45, Math.ceil(tong / 2)], [0.75, tong - 1], [1, tong]];
  return chang.map(([p, n]) => [Math.round(het * p), n]);
}

/** Đối thủ đã xong mấy việc ở thời điểm `ms` của trận. */
export const xongLuc = (lich, ms) => lich.reduce((n, [t, x]) => (t <= ms ? x : n), 0);
export const lucXong = (lich) => lich[lich.length - 1][0];
