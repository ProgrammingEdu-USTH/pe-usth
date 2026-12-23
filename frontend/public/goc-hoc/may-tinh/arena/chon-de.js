// CHỌN ĐỀ theo bài đã học. Hàm thuần: nhận dữ liệu, trả đề kèm MỘT câu nói vì sao. Không đọc mạng, không đọc localStorage.
import { BAI, DE, CAU } from './de-theo-bai.js';

export const KHOA_HOC = 'python_advanced';
const THU = Object.fromEntries(BAI.map((b, i) => [b.ma, i]));
export const baiCua = (ma) => BAI[THU[ma]];
/** Đường dẫn mở đúng bài đó (chỉ số trong địa chỉ tính từ 0). */
export const duongBai = (ma) => `/lesson/${KHOA_HOC}?lesson=${baiCua(ma).so - 1}`;

const maCua = (ds) => (Array.isArray(ds) ? ds.filter((x) => x?.khoa === KHOA_HOC && x.ma in THU).map((x) => x.ma) : []);

/**
 * Người chơi đã học những bài nào. Theo thứ tự: chỗ họ tự chọn ở sảnh, hồ sơ người học (bản chụp `pe-ho-so-chup-v1`), tiến độ
 * trên máy chủ (số thứ tự bài, từ 1). Không có gì thì coi như mới học bài đầu.
 */
export function daHoc({ tuChon, chup, soBai } = {}) {
  if (tuChon in THU) return { nguon: 'tu-chon', ma: new Set(BAI.slice(0, THU[tuChon] + 1).map((b) => b.ma)) };
  const xong = chup?.v === 1 ? maCua(chup.xong) : [];
  if (xong.length) return { nguon: 'du-lieu', ma: new Set([BAI[0].ma, ...xong]) };
  const so = BAI.filter((b) => soBai?.includes(b.so)).map((b) => b.ma);
  if (so.length) return { nguon: 'du-lieu', ma: new Set([BAI[0].ma, ...so]) };
  return { nguon: 'chua-biet', ma: new Set([BAI[0].ma]) };
}
export const baiTungSai = (chup) => new Set(chup?.v === 1 ? maCua(chup.sai) : []);
export const baiMoiNhat = (ma) => [...ma].reduce((x, y) => (THU[y] > THU[x] ? y : x), BAI[0].ma);

/** Bài còn thiếu để làm đề này. */
export const conThieu = (de, ma) => (de.can ?? [de.bai]).filter((b) => !ma.has(b));
const mucCua = (loai, x) => `${loai}/${x.ma}`;

/**
 * Các đề vừa sức, đề nên làm trước đứng đầu: [{de, lyDo}].
 * Thứ tự: đề lần trước chưa xong; bài học gần nhất; bài từng sai; các bài cũ hơn chưa luyện, gần trước xa sau; đề từng cần
 * gợi ý; cuối cùng là đề đã làm được, lâu chưa đụng tới thì trước.
 */
export function xepDe(loai, { ma, nguon, sai = new Set(), so = {} }) {
  const du = DE.filter((d) => !conThieu(d, ma).length && (loai !== 'bat' || d.loi.some((l) => l.code)));
  const moi = Math.max(...du.map((d) => THU[d.bai]));
  return du.map((d, i) => {
    const cu = so[mucCua(loai, d)], b = baiCua(d.bai);
    const [nhom, phu, lyDo] = cu?.k === 'chua-duoc' ? [0, -cu.luc, 'Lần trước bạn chưa xong đề này.']
      : cu?.k === 'can-goi-y' ? [4, cu.luc, 'Lần trước bạn cần gợi ý ở đề này. Thử tự làm xem sao.']
        : cu ? [5, cu.luc, 'Bạn đã làm được đề này. Làm lại để xem còn nhớ không.']
          : nguon === 'chua-biet' ? [1, 0, 'Đề cho người mới bắt đầu. Bạn đã học xa hơn thì chọn bài ở trên.']
            : THU[d.bai] === moi ? [1, 0, `Đề này luyện bài ${b.so}, bài gần nhất bạn đã học.`]
              : sai.has(d.bai) ? [2, -THU[d.bai], `Bạn từng trả lời sai ở bài ${b.so}.`]
                : [3, -THU[d.bai], `Bạn đã học bài ${b.so} mà chưa làm đề này.`];
    return { de: d, lyDo, x: [nhom, phu, i] };
  }).sort((a, b) => a.x[0] - b.x[0] || a.x[1] - b.x[1] || a.x[2] - b.x[2]).map(({ de, lyDo }) => ({ de, lyDo }));
}

/** Năm câu "Đoán kết quả": câu từng sai trước, rồi hai câu của bài mới nhất, còn lại lấy ngẫu nhiên trong các bài đã học. */
export function chonCau({ ma, so = {} }, r = Math.random, n = 5) {
  const du = CAU.filter((c) => ma.has(c.bai)).map((c) => ({ c, x: r() })).sort((a, b) => a.x - b.x).map(({ c }) => c);
  const moi = Math.max(...du.map((c) => THU[c.bai]));
  const tungSai = du.filter((c) => so[mucCua('doan', c)]?.k === 'chua-duoc').slice(0, 2);
  const cuaMoi = du.filter((c) => THU[c.bai] === moi && !tungSai.includes(c)).slice(0, 2);
  const dau = [...tungSai, ...cuaMoi];
  // Câu chưa gặp đứng trước câu đã đúng
  const con = du.filter((c) => !dau.includes(c)).sort((a, b) => !!so[mucCua('doan', a)] - !!so[mucCua('doan', b)]);
  return [...dau, ...con].slice(0, n).sort((a, b) => THU[a.bai] - THU[b.bai]);
}

/** Bản sai kế tiếp của đề cho chế độ Bắt lỗi: mỗi lần chơi lại là một lỗi khác. Trả chỉ số trong `de.loi`. */
export function chonLoi(de, so = {}) {
  const co = de.loi.flatMap((l, i) => (l.code ? [i] : []));
  return co[(so[mucCua('bat', de)]?.lan ?? 0) % co.length];
}
