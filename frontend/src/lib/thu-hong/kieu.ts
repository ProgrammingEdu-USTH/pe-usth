/** Hợp đồng JSON của `public/static/py/pe_thu.py`. Đổi một bên thì đổi cả hai; `thu-hong.test.mjs` chạy bộ thử thật qua các kiểu này. */

/** `doi`: với chương trình có biến gán sẵn, biến này có khác bản người học viết không. */
export type DauVao = { ten: string | null; gt: string; doi?: boolean };
export type GiaDinh = { ten: string; dieu: MaGiaDinh };

type LuotDung<L extends string> = { loai: L; tenLoi: string; nhan: string; dong: number | null; in: string };
export type KetQuaLuot =
  | { loai: 'ra'; gt: string; in: string; trong: boolean }
  | LuotDung<'loi'>
  | LuotDung<'lau'>
  /** `raise` do chính người viết đặt, hoặc sys.exit(): cố ý, không phải lỗi. */
  | LuotDung<'tu-choi'>
  | LuotDung<'het-nhap'>;

export type MaGiaDinh =
  | 'khong-rong' | 'khong-am' | 'khac-0' | 'ptu-khong-am' | 'ptu-khac-0' | 'ptu-khong-rong' | 'tu-2' | 'khong-trung';

/** Một đầu vào cụ thể và điều xảy ra với nó. */
type MotLuot = {
  vao: DauVao[];
  /** `trung_binh([])`; null khi cả chương trình là đích thử. */
  goi: string | null;
  /** Đối số viết thành một list Python, để gửi lại cho bộ thử. */
  args: string;
  ra: KetQuaLuot;
  /** Mã đã thay phần chạy thử bằng đúng đầu vào này, giữ nguyên số dòng. */
  maXem: string;
};

export type PhatHien = MotLuot & {
  /** `khac`: lệch với bản mẫu của dự án nhỏ. `vi-du`: lệch với điều người học đã nói. */
  loai: 'loi' | 'lau' | 'quen-tra' | 'nho' | 'khac' | 'vi-du';
  /** Tên của phát hiện, sống qua lần sửa mã ở chỗ khác. */
  khoa: string;
  chayDuoc: { vao: DauVao[]; goi: string | null; ra: KetQuaLuot } | null;
  giaDinh: GiaDinh[];
  lan1?: string;
  lan2?: string;
  kia?: KetQuaLuot;
  mong?: string;
};

/** Một câu hỏi cho người học. `ra` là kết quả của mã: màn hình giữ kín cho tới khi họ trả lời. */
export type CauHoi = MotLuot & {
  ten: string | null;
  /** Hàm chỉ trả vài nhãn cố định thì cho bấm chọn thay vì gõ. */
  chon: string[] | null;
  /** Kết quả là chữ in ra màn hình, không phải giá trị trả về. */
  in: boolean;
};

export type KetQuaThu = {
  v: 1;
  ms: number;
  hetBoNho?: boolean;
  ham?: string[];
  daThu?: string[];
  kiemLai?: { khoa: string; on: boolean; ra: KetQuaLuot }[];
} & (
  | {
      loai: 'xong';
      dich: 'ham' | 'bien' | 'nhap';
      ten: string | null;
      soLuot: number;
      /** Trong số đó, bao nhiêu lượt chính người viết đã chặn bằng `raise`. */
      tuChoi: number;
      /** Điều chắc chắn xảy ra: báo lỗi, chạy mãi, quên trả về. Có thì nói trước, chưa hỏi gì. */
      thay: PhatHien[];
      hoi: CauHoi[];
      suaDauVao: { goi: string; truoc: string[]; sau: string[] } | null;
      ngauNhien: boolean;
    }
  | { loai: 'can-vi-du' | 'chua-ho-tro'; ten: string; goi: string | null }
  | { loai: 'khong-tra'; ten: string }
  | { loai: 'cu-phap' | 'cu-phap-ban-khac'; dong: number | null; nhan: string }
  | { loai: 'khong-mo-duoc' | 'khong-mo-duoc-ban-khac'; dong: number | null; tenLoi: string; nhan: string }
  | { loai: 'goi-ra-ngoai'; nhan: string }
  | { loai: 'doc-tep' }
  | { loai: 'khong-co-dau-vao' }
  /** Bộ thử đứng hẳn ở đầu vào này nên trang đã cắt worker. */
  | { loai: 'treo'; goi: string | null }
  | { loai: 'ban-khac-thieu-ham' | 'ban-khac-lech-tham-so'; ten?: string | null; ten2?: string | null }
  /** Trả lời cho `doi`: null = máy chưa hiểu người học gõ gì. */
  | { loai: 'doi'; khop: boolean | null; ra: KetQuaLuot }
);
export type ThuXong = Extract<KetQuaThu, { loai: 'xong' }>;

/** Một đầu vào từng làm hỏng, gửi kèm lượt thử sau để biết đã sửa được chưa. */
export type CaCu = { ten: string | null; loai: PhatHien['loai']; khoa: string; args: string; mong?: string };
/** Điều người học đã nói: với đầu vào này thì phải ra thế này. */
export type ViDu = { ten: string | null; vao: string; ra: string };

export type TuyChon = {
  ham?: string;
  banKhac?: string;
  giaDinh?: GiaDinh[];
  /** `khoa` của những điều người học đã nói là đúng ý mình. */
  boQua?: string[];
  viDu?: ViDu[];
  /** Những câu người học nói "không chắc": đừng hỏi lại. */
  khongChac?: Pick<ViDu, 'ten' | 'vao'>[];
  /** Tổng số câu được hỏi, kể cả câu đã trả lời. */
  soHoi?: number;
  kiemLai?: CaCu[];
  /** Chỉ đối chiếu một câu trả lời, không thử gì khác. */
  doi?: ViDu;
};
