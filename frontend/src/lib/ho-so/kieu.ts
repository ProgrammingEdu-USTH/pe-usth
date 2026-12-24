import type { Mang, MucTieu } from '../lo-trinh/ghep.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';

export const PHIEN_BAN_HO_SO = 1;

export const KHOA_CHUP = 'pe-ho-so-chup-v1';

export const SO_THICH = ['music', 'game', 'football', 'cafe'] as const;
export type SoThich = (typeof SO_THICH)[number];

export const THOI_GIAN = { 'duoi-2h': 60, '2-4h': 120, '4-6h': 240, 'tren-6h': 360 } as const;
export type ThoiGian = keyof typeof THOI_GIAN;

export const NAM_HOC = ['1', '2', '3', '4'] as const;
export type NamHoc = (typeof NAM_HOC)[number];

export type KhaoSat = {
  career_target: MucTieu | null;
  areas: Mang[];
  skill_detail: string[];
  time: ThoiGian | null;
  interest: SoThich | null;
  year: NamHoc | null;
};

export type BaiRef = { khoa: KhoaTong; ma: string };
export type KhoaBai = `${KhoaTong}:${string}`;
export const khoaBai = (khoa: KhoaTong, ma: string): KhoaBai => `${khoa}:${ma}`;

export type NguonBangChung = 'bai-hoc' | 'hoi-nhanh' | 'quan-may' | 'playground' | 'dau-truong';

export const KET_QUA = ['tu-lam', 'sai-lan-dau', 'can-goi-y', 'chua-duoc'] as const;
export type KetQua = (typeof KET_QUA)[number];

export type BangChung = {
  nguon: NguonBangChung;
  muc: string;
  bai: BaiRef[];
  kieu: 'chay-ma' | 'tra-loi';
  ketQua: KetQua;
  luc: number;
  loi?: string;
};

export const khoaBangChung = (b: Pick<BangChung, 'nguon' | 'muc'>): string => `${b.nguon}:${b.muc}`;

export function lanTheoBai(ds: readonly BangChung[]): Map<KhoaBai, BangChung[]> {
  const ra = new Map<KhoaBai, BangChung[]>();
  for (const b of ds) for (const r of b.bai) {
    const k = khoaBai(r.khoa, r.ma);
    ra.set(k, [...(ra.get(k) ?? []), b]);
  }
  return ra;
}

export function maConVuong(cuaBai: readonly BangChung[]): BangChung[] {
  const ma = cuaBai.filter((b) => b.kieu === 'chay-ma');
  const chayDung = Math.max(-1, ...ma.filter((b) => b.ketQua === 'tu-lam' || b.ketQua === 'sai-lan-dau').map((b) => b.luc));
  return ma.filter((b) => b.ketQua === 'chua-duoc' && b.luc >= chayDung);
}

export type TrangThaiBai = {
  xong: boolean;
  dung: number;
  sai: number;
  lanDau: 'dung' | 'sai' | null;
};

export type HoSo = {
  phienBan: typeof PHIEN_BAN_HO_SO;
  khaoSat: KhaoSat | null;
  daHoi: boolean;
  bai: Partial<Record<KhoaBai, TrangThaiBai>>;
  phanVung: string[];
  bangChung: BangChung[];
  tuDau: boolean;
  tatGoiY: boolean;
};

export const HO_SO_TRONG: HoSo = { phienBan: PHIEN_BAN_HO_SO, khaoSat: null, daHoi: false, bai: {}, phanVung: [], bangChung: [], tuDau: false, tatGoiY: false };

export type LoaiGoiY = 'bai' | 'on-lai' | 'du-an' | 'quan-may' | 'dau-truong';

export type UngVien = {
  loai: LoaiGoiY;
  id: string;
  ten: string;
  can: BaiRef[];
  luyen: BaiRef[];
  phut?: number | null;
};

export type GoiY = {
  loai: LoaiGoiY;
  id: string;
  diem: number;
  lyDo: string;
  nguon: 'luat' | 'mo-hinh';
  thieu: BaiRef[];
  vi: string[];
};
