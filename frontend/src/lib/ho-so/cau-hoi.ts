/**
 * KHO CÂU HỎI của "hỏi vài câu": đọc một đoạn mã ngắn hoặc một bảng nhỏ rồi gõ kết quả. Mỗi mốc của thang có hai câu.
 *
 * Gõ kết quả chứ không chọn A, B, C: chọn thì đoán trúng được một phần tư, và một câu đoán trúng ở mốc này đổi chỗ bắt đầu
 * của cả chục bài. Câu và đáp án đều là câu LUYỆN, ai mở mã nguồn cũng thấy, nên không bao giờ dùng để xếp hạng hay chấm điểm.
 * `kho-cau-hoi.test.mjs` chạy thật từng câu và so với `dapAn`.
 */
import CAU_JSON from './cau-hoi.json' with { type: 'json' };

export type BangCauHoi = { ten: string; cot: string[]; hang: (string | number | null)[][] };
export type CauHoi = {
  id: string;
  /** Mã bài mà câu này kiểm tra, là một mốc của thang (thang.ts). */
  bai: string;
  /** tinh: không có mã để chạy, người học tính từ bảng. */
  loai: 'python' | 'sql' | 'tinh';
  de: string;
  ma: string;
  bang: BangCauHoi[];
  dapAn: string;
  giaiThich: string;
  /** Đáp án sai có nguyên nhân rõ, và một câu nói đang hiểu nhầm ở đâu. */
  saiHayGap: { dapAn: string; vi: string }[];
};

export const KHO_CAU = CAU_JSON as CauHoi[];

/** Câu của một mốc. Lần làm lại thì đổi thứ tự hai câu, để không gặp lại đúng câu vừa xem lời giải. */
export function chonCau(ma: string, lan: 0 | 1, luot = 0): CauHoi {
  const hai = KHO_CAU.filter((c) => c.bai === ma);
  return hai[(lan + luot) % hai.length];
}

/**
 * Bỏ khác biệt về cách gõ: dấu cách thừa, dấu nháy bao ngoài, dấu phẩy thập phân. Cả câu chỉ có đúng một con số thì lấy con số
 * đó, nên "gấp 6 lần" và "B = 9" đều được nhận. Hai con số thì giữ nguyên chữ: "13 14" không phải là 13.
 */
function chuan(go: string): string | number {
  const s = go.normalize('NFC').trim().replace(/^(["'`])([^]*)\1$/, '$2').trim().replace(/\s+/g, ' ').replace(/−/g, '-');
  const so = s.match(/[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)/g);
  return so?.length === 1 ? Number(so[0].replace(',', '.')) : s.toLocaleLowerCase('vi');
}

export type KetQuaCau = { dung: boolean; /** Câu nói đang hiểu nhầm ở đâu, khi đáp án sai trùng một lỗi hay gặp. */ vi: string | null };

export function chamCau(cau: CauHoi, go: string): KetQuaCau {
  const x = chuan(go);
  if (x === chuan(cau.dapAn)) return { dung: true, vi: null };
  return { dung: false, vi: cau.saiHayGap.find((s) => chuan(s.dapAn) === x)?.vi ?? null };
}
