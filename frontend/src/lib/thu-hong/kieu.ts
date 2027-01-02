export type DauVao = { ten: string | null; gt: string; doi?: boolean };
export type GiaDinh = { ten: string; dieu: MaGiaDinh };

type LuotDung<L extends string> = { loai: L; tenLoi: string; nhan: string; dong: number | null; in: string };
export type KetQuaLuot =
  | { loai: 'ra'; gt: string; in: string; trong: boolean }
  | LuotDung<'loi'>
  | LuotDung<'lau'>
  | LuotDung<'tu-choi'>
  | LuotDung<'het-nhap'>;

export type MaGiaDinh =
  | 'khong-rong' | 'khong-am' | 'khac-0' | 'ptu-khong-am' | 'ptu-khac-0' | 'ptu-khong-rong' | 'tu-2' | 'khong-trung';

type MotLuot = {
  vao: DauVao[];
  goi: string | null;
  args: string;
  ra: KetQuaLuot;
  maXem: string;
};

export type PhatHien = MotLuot & {
  loai: 'loi' | 'lau' | 'quen-tra' | 'nho' | 'khac' | 'vi-du';
  khoa: string;
  chayDuoc: { vao: DauVao[]; goi: string | null; ra: KetQuaLuot } | null;
  giaDinh: GiaDinh[];
  lan1?: string;
  lan2?: string;
  kia?: KetQuaLuot;
  mong?: string;
};

export type CauHoi = MotLuot & {
  ten: string | null;
  chon: string[] | null;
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
      tuChoi: number;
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
  | { loai: 'treo'; goi: string | null }
  | { loai: 'ban-khac-thieu-ham' | 'ban-khac-lech-tham-so'; ten?: string | null; ten2?: string | null }
  | { loai: 'doi'; khop: boolean | null; ra: KetQuaLuot }
);
export type ThuXong = Extract<KetQuaThu, { loai: 'xong' }>;

export type CaCu = { ten: string | null; loai: PhatHien['loai']; khoa: string; args: string; mong?: string };
export type ViDu = { ten: string | null; vao: string; ra: string };

export type TuyChon = {
  ham?: string;
  banKhac?: string;
  giaDinh?: GiaDinh[];
  boQua?: string[];
  viDu?: ViDu[];
  khongChac?: Pick<ViDu, 'ten' | 'vao'>[];
  soHoi?: number;
  kiemLai?: CaCu[];
  doi?: ViDu;
};
