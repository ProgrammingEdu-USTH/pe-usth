import { toStudyDate } from 'src/common/streak/streak.service';
import { SO_CAU_DE, diemDat, laDat } from './module-test';

/**
 * CÚP KỸ NĂNG: mỗi phần của khoá có một cúp, hai bậc, cả hai đều do máy chủ chấm (chủ dự án chọn ngày 23/12/2026).
 *
 *  · Lần 1, bài kiểm tra cuối phần (`module_test:<phần>`) như trước giờ: đạt là CÓ CÚP.
 *  · Lần 2, đề kiểm tra lại (`cup_check:<phần>`), chỉ mở sau `SO_NGAY_CUP` ngày và chỉ gồm câu khác hẳn lần 1: đạt là CÚP VÀNG.
 *
 * Vì sao có bậc vàng: đạt một lần rồi quên sau một tuần thì chưa phải kỹ năng. XP, chuỗi ngày, số bài đã xong và thời gian
 * ngồi máy KHÔNG đi vào đây dưới bất kỳ hình thức nào.
 *
 * KHÔNG CÓ BẢNG MỚI, cùng lý do như `module-test.ts`: cúp được ĐỌC RA từ `quizzes.kind` và `review_quiz_results`, nên không
 * cần migration và không có bản ghi "đã cấp" nào lệch được với lịch sử nộp bài.
 *
 * Câu hai lần khác nhau vì lấy từ hai kho (`post-test.ts`). Kho của lần 2, `cup-bank.json`, có 8 bản khác số cho mỗi bài, đáp
 * án do chạy mã mà có (`scripts/cup/`). Mỗi bài được hỏi lại nhiều nhất một lần mỗi 7 ngày, lần nào cũng bằng bản chưa gặp.
 *
 * GIỚI HẠN: câu trắc nghiệm hỏi "đoạn mã này cho kết quả gì", nên cúp nói về ĐỌC HIỂU mã, chưa nói gì về việc tự viết
 * được mã. Người học làm bài ở nhà và tra cứu được, nên cúp không phải chứng chỉ. Hơn nữa kho câu nằm trong repo CÔNG KHAI kèm
 * đáp án, nên theo quyết định #106 điểm 6 cúp là mốc của riêng người học, không phải bằng chứng đưa cho trường hay nhà
 * tuyển dụng.
 *
 * NGƯỜI CHỈ CHÉP ĐÁP ÁN: mỗi lượt nộp hiện đáp án, nên với một câu cố định cho mỗi bài thì chọn bừa rồi chép lại là lên vàng
 * sau 2 tới 3 tuần, 200/200 lần. Có nhiều bản thì trong 30 ngày họ lên vàng nhiều nhất 5/200 lần ở mỗi phần (người học
 * giả, 23/12/2026). Người chọn theo dáng đáp án cũ: nhiều nhất 9/200. Người nhớ cả đáp án đúng lẫn phương án sai cũ rồi so:
 * tới 27/200 ở pandas. Chỗ hở này để nguyên: chặn bằng cách bắt chờ 7 ngày sau mỗi lần trượt thì người học thật chịu thiệt.
 *
 * Khi có kho đánh giá riêng (nạp thẳng vào DB) thì đổi nguồn ở đúng một chỗ: `khoCupCua` trong `post-test.ts`.
 */
export const TIEN_TO_CUP = 'cup_check:';

/**
 * Hai lần đạt phải cách nhau ít nhất từng này ngày. Tính theo NGÀY VIỆT NAM, không theo giờ: đạt tối thứ Tư thì sáng thứ Tư
 * sau làm được, vì "đủ 168 giờ" là một mốc không ai nhớ nổi.
 */
export const SO_NGAY_CUP = 7;

/**
 * Đề lần 2 có ít nhất 8 câu. Mỗi câu ba lựa chọn: đoán bừa đạt 7/8 là khoảng 0,26%, còn đạt 4/5 (cỡ nhỏ nhất của lần 1)
 * là 4,5%.
 */
export const SO_CAU_CUP_TOI_THIEU = 8;

const MOT_NGAY_MS = 86_400_000;

export const nhanCup = (phan: string): string => `${TIEN_TO_CUP}${phan}`;

/** Lấy id phần từ `kind`, hoặc null khi `kind` không phải đề lên vàng của cúp. */
export function phanTuNhanCup(kind: string | null | undefined): string | null {
  return typeof kind === 'string' && kind.startsWith(TIEN_TO_CUP)
    ? kind.slice(TIEN_TO_CUP.length)
    : null;
}

/** Một lượt đã nộp và đã chấm. */
export interface LuotNop {
  score: number;
  total: number;
  submittedAt: Date;
}
/** Lượt nộp đề lần 2, kèm lúc phát đề. */
export interface LuotCup extends LuotNop {
  issuedAt: Date;
}

export interface LanDat {
  score: number;
  total: number;
  /** Ngày Việt Nam, `YYYY-MM-DD`. */
  on: string;
}

export interface TrangThaiCup {
  /**
   * none: chưa có cúp · waiting: có cúp, chưa tới ngày làm lần 2 · open: có cúp, làm được lần 2 ngay ·
   * earned: cúp vàng · unavailable: phần chưa đủ câu cho lần 2.
   */
  state: 'none' | 'waiting' | 'open' | 'earned' | 'unavailable';
  /** Ngày làm được lần 2, chỉ có khi `waiting`. */
  opens_on: string | null;
  /** Số câu và ngưỡng đạt của đề lần 2 kế tiếp; khi `waiting` thì là đề của ngày mở. */
  question_count: number;
  pass_mark: number;
  first: LanDat | null;
  second: LanDat | null;
  /** Số lần đã nộp đề lần 2. */
  attempts: number;
}

const soNgay = (d: Date): number => toStudyDate(d).getTime() / MOT_NGAY_MS;
const chuNgay = (n: number): string =>
  new Date(n * MOT_NGAY_MS).toISOString().slice(0, 10);
const lanDat = (l: LuotNop): LanDat => ({
  score: l.score,
  total: l.total,
  on: chuNgay(soNgay(l.submittedAt)),
});

/**
 * Số câu của đề lần 2 nếu phát vào ngày `ngay`: câu đã hiện đáp án trong 7 ngày trước đó thì chưa hỏi lại. Các đề lần 2 trong
 * cùng 7 ngày không trùng câu nhau (chính luật này giữ điều đó), nên cộng `total` là ra số câu đã lộ.
 */
function soCauNgay(ngay: number, lan2: LuotCup[], soBai: number): number {
  const daLo = lan2
    .filter((l) => ngay - soNgay(l.submittedAt) < SO_NGAY_CUP)
    .reduce((s, l) => s + l.total, 0);
  return Math.min(SO_CAU_DE, Math.max(0, soBai - daLo));
}

/**
 * Trạng thái cúp của MỘT phần. Hàm thuần: chỉ điểm và thời điểm của các lượt đã nộp.
 *
 * @param lan1  lượt nộp bài kiểm tra cuối phần, thứ tự bất kỳ
 * @param lan2  lượt nộp đề lần 2, thứ tự bất kỳ
 * @param soBai số bài của phần có câu dành cho lần 2 (mỗi bài một câu)
 */
export function xetCup(
  lan1: LuotNop[],
  lan2: LuotCup[],
  soBai: number,
  bayGio: Date = new Date(),
): TrangThaiCup {
  const theoGio = (a: LuotNop, b: LuotNop) =>
    a.submittedAt.getTime() - b.submittedAt.getTime();
  const dau = lan1.filter((l) => laDat(l.score, l.total)).sort(theoGio)[0];
  const sau = [...lan2].sort(theoGio);

  const chung = {
    opens_on: null,
    first: dau ? lanDat(dau) : null,
    second: null,
    attempts: sau.length,
  };
  const de = (n: number) => ({ question_count: n, pass_mark: diemDat(n) });

  if (dau) {
    const mo = soNgay(dau.submittedAt) + SO_NGAY_CUP;
    const cup = sau.find(
      (l, i) =>
        l.total >= SO_CAU_CUP_TOI_THIEU &&
        laDat(l.score, l.total) &&
        soNgay(l.submittedAt) >= mo &&
        /* Hai đề phát cùng lúc (bấm đúp) có thể trùng câu: nộp đề này xem đáp án rồi nộp đề kia. Chỉ đề phát SAU lượt nộp
           trước mới chắc chắn né những câu đã lộ, nên chỉ đề đó được tính. */
        (i === 0 || sau[i - 1].submittedAt < l.issuedAt),
    );
    if (cup) {
      return {
        ...chung,
        ...de(cup.total),
        state: 'earned',
        second: lanDat(cup),
      };
    }
  }

  if (soBai < SO_CAU_CUP_TOI_THIEU) {
    return { ...chung, ...de(0), state: 'unavailable' };
  }
  if (!dau) {
    return { ...chung, ...de(Math.min(SO_CAU_DE, soBai)), state: 'none' };
  }

  /* Ngày sớm nhất làm được lần 2: đủ 7 ngày sau lần 1, không cùng ngày với lượt nộp trước (đọc lại bài đã), và còn đủ câu
     chưa lộ đáp án. Vòng lặp dừng chắc chắn: 7 ngày sau lượt nộp cuối thì mọi câu đều dùng lại được. */
  const homNay = soNgay(bayGio);
  let ngay = Math.max(homNay, soNgay(dau.submittedAt) + SO_NGAY_CUP);
  if (sau.length > 0) {
    ngay = Math.max(ngay, soNgay(sau[sau.length - 1].submittedAt) + 1);
  }
  while (soCauNgay(ngay, sau, soBai) < SO_CAU_CUP_TOI_THIEU) ngay += 1;

  return {
    ...chung,
    ...de(soCauNgay(ngay, sau, soBai)),
    state: ngay <= homNay ? 'open' : 'waiting',
    opens_on: ngay <= homNay ? null : chuNgay(ngay),
  };
}
