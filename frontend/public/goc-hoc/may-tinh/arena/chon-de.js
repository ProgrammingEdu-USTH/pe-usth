// CHỌN ĐỀ theo bài đã học. Hàm thuần: nhận dữ liệu, trả đề kèm MỘT câu nói vì sao. Không đọc mạng, không đọc localStorage.
import { BAI, DE, CAU } from './de-theo-bai.js';

export const KHOA_HOC = 'python_advanced';
const THU = Object.fromEntries(BAI.map((b, i) => [b.ma, i]));
export const baiCua = (ma) => BAI[THU[ma]];
/** Đường dẫn mở đúng bài đó (chỉ số trong địa chỉ tính từ 0). */
export const duongBai = (ma) => `/lesson/${KHOA_HOC}?lesson=${baiCua(ma).so - 1}`;

const maCua = (ds) => (Array.isArray(ds) ? ds.filter((x) => x?.khoa === KHOA_HOC && x.ma in THU).map((x) => x.ma) : []);
export const baiMoiNhat = (ma) => [...ma].reduce((x, y) => (THU[y] > THU[x] ? y : x), BAI[0].ma);

const KET = { 'chua-duoc': 'Bạn chưa làm được', 'sai-lan-dau': 'Lần đầu bạn làm sai', 'can-goi-y': 'Bạn cần gợi ý khi làm' };
const NOI = {
  'bai-hoc': (so) => `bài tập viết mã của bài ${so}`, 'dau-truong': (so) => `một đề của bài ${so} ở Đấu trường`,
  'quan-may': (so) => `phần viết mã về bài ${so} ở Quán Mây`, playground: (so) => `bài viết mã về bài ${so} ở Playground`,
};
/**
 * Những lần MÃ CHẠY CHƯA ĐÚNG trong hồ sơ: [{ma, nguon, luc, vi: mã của đúng lần đó, noi: câu nói về nó}]. Trả lời nhầm một câu trắc nghiệm thì
 * không tính, vì bấm nhầm một lần không nên làm đổi đề. Bài học đứng đầu: nó không ghi giờ, nhưng còn trong hồ sơ nghĩa là bài
 * tập đó tới giờ vẫn chưa xong. Đề của Đấu trường chỉ lấy đề còn chưa làm được.
 */
function lanSaiCua(chup) {
  const ds = Array.isArray(chup.lanSai) ? chup.lanSai.filter((b) => b?.kieu === 'chay-ma' && Object.hasOwn(NOI, b.nguon) && Object.hasOwn(KET, b.ketQua) && (b.nguon !== 'dau-truong' || b.ketQua === 'chua-duoc')) : [];
  return ds.flatMap((b) => maCua(b.bai).map((ma) => ({ ma, nguon: b.nguon, luc: Number(b.luc) || 0, vi: `${b.nguon}:${b.muc}`, noi: `${KET[b.ketQua]} ${NOI[b.nguon](baiCua(ma).so)}.` })))
    .sort((a, b) => (b.nguon === 'bai-hoc') - (a.nguon === 'bai-hoc') || b.luc - a.luc || THU[b.ma] - THU[a.ma]);
}

/** Mục tiêu trong khảo sát, theo thứ tự người học thích. "Nhiều mảng" thì là các mảng đã bấm; "môn học ở trường" không nói thiên về đề nào. */
const TEN_MT = { 'du-lieu': 'làm việc với dữ liệu', ai: 'hiểu và xây mô hình AI', database: 'làm việc với cơ sở dữ liệu' };
const mucTieuCua = (ks) => (ks?.career_target === 'nhieu-mang' ? ks.areas ?? [] : [ks?.career_target]).filter((x) => Object.hasOwn(TEN_MT, x ?? ''));

/** Bản chụp có nói bài nào đã xong không. Không thì danh sách đó còn ở máy chủ, hỏi được thì nên hỏi. */
export const coBaiXong = (chup) => chup?.v === 1 && maCua(chup.xong).length > 0;

/**
 * Người chơi đã học những bài nào (`ma`) và từng vướng ở đâu (`sai`, `lanSai`). Bài đã học lấy theo thứ tự: chỗ họ tự chọn ở sảnh,
 * hồ sơ người học (bản chụp `pe-ho-so-chup-v1`), tiến độ trên máy chủ (số thứ tự bài, từ 1). Không có gì thì coi như mới học bài đầu.
 */
export function daHoc({ tuChon, chup, soBai } = {}) {
  const hoSo = chup?.v === 1 ? chup : {}, lanSai = lanSaiCua(hoSo), sai = new Set(maCua(hoSo.sai));
  const la = (nguon, ds) => ({ nguon, ma: new Set([BAI[0].ma, ...ds]), sai, lanSai, mucTieu: mucTieuCua(hoSo.khaoSat) });
  if (tuChon in THU) return la('tu-chon', BAI.slice(0, THU[tuChon] + 1).map((b) => b.ma));
  const xong = maCua(hoSo.xong), dangLam = lanSai.filter((x) => x.nguon === 'bai-hoc').map((x) => x.ma);
  const da = xong.length ? xong : BAI.filter((b) => soBai?.includes(b.so)).map((b) => b.ma);
  // Đã nộp bài tập viết mã ở cuối bài mà chưa qua thì bài đó chưa "xong", nhưng chính họ cần đề của bài đó nhất
  if (da.length) return la('du-lieu', [...da, ...dangLam]);
  // Danh sách bài đã xong nằm ở máy chủ, có lúc chưa về tới máy này. Người vừa nộp bài 14 thì không phải người mới học bài 1.
  return dangLam.length ? la('du-lieu', BAI.slice(0, THU[baiMoiNhat(dangLam)] + 1).map((b) => b.ma)) : la('chua-biet', []);
}

/** Bài còn thiếu để làm đề này. */
export const conThieu = (de, ma) => (de.can ?? [de.bai]).filter((b) => !ma.has(b));
const mucCua = (loai, x) => `${loai}/${x.ma}`;

/** Bài cần luyện lại trước: lần mã chạy chưa đúng mà ở đây có đề, và từ lúc đó chưa tự làm được đề nào của bài ấy. */
const canLuyenLai = (ds, lanSai, so) => lanSai.find((x) => ds.some((d) => d.bai === x.ma)
  && !Object.entries(so).some(([muc, k]) => muc.split('/')[1].startsWith(`${x.ma}-`) && (k.k === 'tu-lam' || k.k === 'sai-lan-dau') && k.luc > x.luc));

/**
 * Các đề vừa sức, đề nên làm trước đứng đầu: [{de, lyDo, xong}]. `xong` ở phần tử đầu nghĩa là không còn đề nào mới.
 * Thứ tự: đề lần trước chưa xong; bài có mã vừa chạy chưa đúng; bài học gần nhất; bài từng sai; các bài cũ hơn chưa luyện,
 * gần trước xa sau; đề từng cần gợi ý; cuối cùng là đề đã làm được, lâu chưa đụng tới thì trước.
 * Mục tiêu trong khảo sát chỉ chọn giữa các đề CÒN HOÀ sau thứ tự đó, tức các đề của cùng một bài: nó không đưa ra đề của bài
 * chưa học và không đứng trước một lần làm sai.
 */
export function xepDe(loai, { ma, nguon, sai = new Set(), lanSai = [], mucTieu = [], so = {} }) {
  const du = DE.filter((d) => !conThieu(d, ma).length && (loai !== 'bat' || d.loi.some((l) => l.code)));
  const moi = Math.max(...du.map((d) => THU[d.bai])), dungBaiMoi = BAI[moi].ma === baiMoiNhat(ma), lai = canLuyenLai(du, lanSai, so);
  return du.map((d, i) => {
    const cu = so[mucCua(loai, d)], b = baiCua(d.bai);
    const [nhom, phu, lyDo] = cu?.k === 'chua-duoc' ? [0, -cu.luc, 'Lần trước bạn chưa xong đề này.']
      : cu?.k === 'can-goi-y' ? [5, cu.luc, 'Lần trước bạn cần gợi ý ở đề này. Thử tự làm xem sao.']
        : cu ? [6, cu.luc, 'Bạn đã làm được đề này. Làm lại để xem còn nhớ không.']
          : lai?.ma === d.bai ? [1, 0, `${lai.noi} Đề này luyện lại đúng bài đó.`]
            : nguon === 'chua-biet' ? [2, 0, 'Đề cho người mới bắt đầu. Bạn đã học xa hơn thì chọn bài ở trên.']
              : THU[d.bai] === moi ? [2, 0, `Đề này luyện bài ${b.so}, bài ${dungBaiMoi ? 'gần nhất ' : ''}bạn đã học.`]
                : sai.has(d.bai) ? [3, -THU[d.bai], `Bạn từng trả lời sai ở bài ${b.so}.`]
                  : [4, -THU[d.bai], `Bạn đã học bài ${b.so} mà chưa ${loai === 'bat' ? 'bắt lỗi ở' : 'viết mã cho'} đề này.`];
    const mt = nhom > 1 && nhom < 5 ? mucTieu.findIndex((m) => d.mucTieu?.[m]) : -1;
    const them = mt < 0 ? '' : ` Gần với mục tiêu ${TEN_MT[mucTieu[mt]]} của bạn: ${d.mucTieu[mucTieu[mt]][1]}.`;
    return { de: d, lyDo: lyDo + them, xong: nhom === 6, vi: nhom === 1 ? lai.vi : '', x: [nhom, phu, mt < 0 ? mucTieu.length : mt, i] };
  }).sort((a, b) => a.x[0] - b.x[0] || a.x[1] - b.x[1] || a.x[2] - b.x[2] || a.x[3] - b.x[3]).map(({ x, ...con }) => con);
}

/**
 * Năm câu "Đoán kết quả": {cau, lyDo}. Câu từng sai trước, rồi một câu của bài có mã vừa chạy chưa đúng, hai câu của bài
 * mới nhất, còn lại lấy ngẫu nhiên trong các bài đã học.
 */
export function chonCau({ ma, lanSai = [], so = {} }, r = Math.random, n = 5) {
  const du = CAU.filter((c) => ma.has(c.bai)).map((c) => ({ c, x: r() })).sort((a, b) => a.x - b.x).map(({ c }) => c);
  const moi = Math.max(...du.map((c) => THU[c.bai])), lai = canLuyenLai(du, lanSai, so);
  const dau = du.filter((c) => so[mucCua('doan', c)]?.k === 'chua-duoc').slice(0, 2);
  dau.push(...du.filter((c) => c.bai === lai?.ma && !dau.includes(c)).slice(0, 1));
  dau.push(...du.filter((c) => THU[c.bai] === moi && !dau.includes(c)).slice(0, 2));
  // Câu chưa gặp đứng trước câu đã đúng
  const con = du.filter((c) => !dau.includes(c)).sort((a, b) => !!so[mucCua('doan', a)] - !!so[mucCua('doan', b)]);
  return {
    cau: [...dau, ...con].slice(0, n).sort((a, b) => THU[a.bai] - THU[b.bai]),
    vi: lai?.vi ?? '',
    lyDo: lai ? `${lai.noi} Trong 5 câu có câu của bài đó.` : 'Ưu tiên bài gần nhất và câu bạn từng sai.',
  };
}

/** Bản sai kế tiếp của đề cho chế độ Bắt lỗi: mỗi lần chơi lại là một lỗi khác. Trả chỉ số trong `de.loi`. */
export function chonLoi(de, so = {}) {
  const co = de.loi.flatMap((l, i) => (l.code ? [i] : []));
  return co[(so[mucCua('bat', de)]?.lan ?? 0) % co.length];
}
