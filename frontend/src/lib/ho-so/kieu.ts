/**
 * HỒ SƠ NGƯỜI HỌC: kiểu dữ liệu chung cho Lộ trình, bài học, Quán Mây, Playground và Đấu trường.
 *
 * Cả web chỉ có MỘT hồ sơ. Nó là bản ghép CHỈ ĐỌC: mỗi phần giữ và ghi dữ liệu của chính mình, rồi đưa ra một hàm đọc
 * trả `BangChung[]`; `docHoSo()` (doc.ts) gom lại. Làm ngược lại, tức mọi phần cùng ghi vào một khoá, thì hai bản của
 * cùng một kết quả sẽ lệch nhau và không ai biết bản nào đúng.
 *
 * Hợp đồng đầy đủ, kèm ví dụ cho từng phần: docs/ho-so-nguoi-hoc.md.
 */
import type { Mang, MucTieu } from '../lo-trinh/ghep.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';

/** Đổi nghĩa hay xoá một trường thì tăng số này; thêm trường tuỳ chọn thì giữ nguyên. */
export const PHIEN_BAN_HO_SO = 1;

/** Bản chụp hồ sơ cho trang tĩnh (chup.ts). Đứng ở đây để api.ts xoá được nó lúc đổi người mà không kéo theo đồ thị bài. */
export const KHOA_CHUP = 'pe-ho-so-chup-v1';

export const SO_THICH = ['music', 'game', 'football', 'cafe'] as const;
export type SoThich = (typeof SO_THICH)[number];

/** Số phút học mỗi tuần: lấy đầu thấp của khoảng, để lộ trình không hứa nhanh hơn thật. */
export const THOI_GIAN = { 'duoi-2h': 60, '2-4h': 120, '4-6h': 240, 'tren-6h': 360 } as const;
export type ThoiGian = keyof typeof THOI_GIAN;

export const NAM_HOC = ['1', '2', '3', '4'] as const;
export type NamHoc = (typeof NAM_HOC)[number];

/** Câu trả lời khảo sát. Tên trường trùng `POST /api/survey`; câu nào người học bỏ qua thì là null hoặc mảng rỗng. */
export type KhaoSat = {
  career_target: MucTieu | null;
  areas: Mang[];
  /** Việc người học nói đã làm được (`VIEC_DA_LAM`). Mới là lời khai, chưa phải bằng chứng. */
  skill_detail: string[];
  time: ThoiGian | null;
  interest: SoThich | null;
  year: NamHoc | null;
};

export type BaiRef = { khoa: KhoaTong; ma: string };
export type KhoaBai = `${KhoaTong}:${string}`;
export const khoaBai = (khoa: KhoaTong, ma: string): KhoaBai => `${khoa}:${ma}`;

export type NguonBangChung = 'bai-hoc' | 'hoi-nhanh' | 'quan-may' | 'playground' | 'dau-truong';

/**
 * Kết quả của MỘT mục (một câu hỏi, một chặng dự án, một tập, một đề), tính tới lúc đọc:
 *  · tu-lam        đúng ngay lần đầu, không xem gợi ý hay lời giải;
 *  · sai-lan-dau   lần đầu sai, sau đó tự làm được;
 *  · can-goi-y     làm được nhờ gợi ý hoặc lời giải;
 *  · chua-duoc     đã thử mà chưa làm được.
 * Chưa thử thì KHÔNG có dòng nào: thiếu bằng chứng khác với bằng chứng là chưa biết.
 */
export const KET_QUA = ['tu-lam', 'sai-lan-dau', 'can-goi-y', 'chua-duoc'] as const;
export type KetQua = (typeof KET_QUA)[number];

export type BangChung = {
  nguon: NguonBangChung;
  /** Mã của mục trong nguồn đó: `ep3`, `bao-cao-doanh-thu/theo-mon`. Mỗi mục một dòng. */
  muc: string;
  /** Bài học mà mục này cần tới. Rỗng nghĩa là giáo trình chưa có bài; vẫn hiện ra nhưng không dùng để gợi ý. */
  bai: BaiRef[];
  /** chay-ma: máy chạy mã của người học rồi chấm. tra-loi: chọn hoặc điền đáp án, có thể đoán trúng. */
  kieu: 'chay-ma' | 'tra-loi';
  ketQua: KetQua;
  /** Mili giây; 0 khi nguồn không giữ thời điểm. */
  luc: number;
  /** Lần đầu TỰ làm được mục này. Khác `luc`, là lần làm gần nhất. Thiếu khi nguồn không giữ, hoặc chưa lần nào tự làm được. */
  lucDau?: number;
  /**
   * Mã lỗi hiểu sai, chữ thường và gạch nối (`lech-mot`). Chỉ điền khi máy đã kiểm chứng: có một đầu vào làm mã chạy sai
   * và một chỗ sửa làm mã chạy đúng. Không chắc thì bỏ trống. Không bao giờ chứa mã nguồn hay chữ người học gõ.
   */
  loi?: string;
};

/** Mã của một bằng chứng, để gợi ý chỉ lại đúng lần làm đã sinh ra nó. */
export const khoaBangChung = (b: Pick<BangChung, 'nguon' | 'muc'>): string => `${b.nguon}:${b.muc}`;

/** Các lần làm có dính tới từng bài. */
export function lanTheoBai(ds: readonly BangChung[]): Map<KhoaBai, BangChung[]> {
  const ra = new Map<KhoaBai, BangChung[]>();
  for (const b of ds) for (const r of b.bai) {
    const k = khoaBai(r.khoa, r.ma);
    ra.set(k, [...(ra.get(k) ?? []), b]);
  }
  return ra;
}

/**
 * Trong các lần làm của MỘT bài, những lần viết mã chưa chạy đúng mà sau đó chưa có lần nào chạy đúng: chỗ đang vướng.
 *
 * Máy đã chạy mã thật, nên một lần như vậy nặng hơn vài câu trắc nghiệm đúng, thứ đoán trúng được. Viết được một bài mã khác
 * của cùng bài học thì hết vướng, không bắt làm lại đúng đề cũ.
 */
export function maConVuong(cuaBai: readonly BangChung[]): BangChung[] {
  const ma = cuaBai.filter((b) => b.kieu === 'chay-ma');
  const chayDung = Math.max(-1, ...ma.filter((b) => b.ketQua === 'tu-lam' || b.ketQua === 'sai-lan-dau').map((b) => b.luc));
  return ma.filter((b) => b.ketQua === 'chua-duoc' && b.luc >= chayDung);
}

/** Tóm tắt bằng chứng của một bài học, gộp mọi nguồn. */
export type TrangThaiBai = {
  /** Đã học xong bài (máy chủ ghi với khoá Python, máy này ghi với khoá tĩnh). Xong không có nghĩa là đã nắm. */
  xong: boolean;
  /** Số mục đúng ngay lần đầu không cần gợi ý. */
  dung: number;
  /** Số mục sai lần đầu, cần gợi ý hoặc chưa làm được. */
  sai: number;
  /**
   * `sai` khi còn bài viết mã chưa chạy đúng (`maConVuong`), dù trắc nghiệm đúng mấy câu, hoặc khi ít nhất một nửa số mục không
   * đúng ngay lần đầu. null khi chưa có mục nào.
   */
  lanDau: 'dung' | 'sai' | null;
};

export type HoSo = {
  phienBan: typeof PHIEN_BAN_HO_SO;
  /** null: chưa làm khảo sát, hoặc đã bấm "Để sau". Phân biệt hai trường hợp bằng `daHoi`. */
  khaoSat: KhaoSat | null;
  /** Đã hỏi khảo sát rồi, kể cả khi người học bấm "Để sau". Đúng thì đừng tự mở khảo sát lần nữa. */
  daHoi: boolean;
  bai: Partial<Record<KhoaBai, TrangThaiBai>>;
  /** id nút của bản đồ (`tong.ts`) đã đạt bài kiểm tra cuối phần. */
  phanVung: string[];
  bangChung: BangChung[];
  /** Người học chọn học từ bài 1 dù đã trả lời đúng vài phần ở "hỏi vài câu". */
  tuDau: boolean;
  /** Người học đã tắt gợi ý theo hồ sơ: mọi phần dùng thứ tự mặc định, và không đọc khảo sát hay bằng chứng để gợi ý. */
  tatGoiY: boolean;
};

export const HO_SO_TRONG: HoSo = { phienBan: PHIEN_BAN_HO_SO, khaoSat: null, daHoi: false, bai: {}, phanVung: [], bangChung: [], tuDau: false, tatGoiY: false };

export type LoaiGoiY = 'bai' | 'on-lai' | 'du-an' | 'quan-may' | 'dau-truong';

/** Thứ có thể đem ra gợi ý. Mỗi phần tự khai danh sách của mình; `xepHang()` (goi-y.ts) xếp chung một luật. */
export type UngVien = {
  loai: LoaiGoiY;
  id: string;
  ten: string;
  /** Bài phải biết trước. Thiếu một bài là ứng viên bị xếp sau mọi ứng viên đủ điều kiện. */
  can: BaiRef[];
  /** Bài mà mục này cho luyện. */
  luyen: BaiRef[];
  phut?: number | null;
};

export type GoiY = {
  loai: LoaiGoiY;
  id: string;
  /** 0 tới 1, chỉ để so các mục trong cùng một lần xếp. Đừng hiện cho người học. */
  diem: number;
  /** Một câu tiếng Việt nói vì sao, chỉ dùng dữ liệu người học thấy và sửa được. */
  lyDo: string;
  /** Hiện luôn là `luat`. `mo-hinh` để dành: ba vòng thử trên người học giả lập, mô hình chưa hơn luật. */
  nguon: 'luat' | 'mo-hinh';
  /** Bài còn thiếu trước khi làm được. Rỗng là làm được ngay. */
  thieu: BaiRef[];
  /**
   * Mã (`khoaBangChung`) của những lần làm mà câu lý do đang nói tới, lần gần nhất đứng đầu. Bỏ một lần trong đây khỏi hồ
   * sơ thì gợi ý hoặc câu lý do phải đổi theo. Rỗng: lý do dựa vào khảo sát, bài đã học hoặc thứ tự mặc định.
   */
  vi: string[];
};
