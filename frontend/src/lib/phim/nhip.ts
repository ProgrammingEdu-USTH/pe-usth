export const GIA = 15;
export const KHO = [1080, 720] as const;
export const NHIP = ['mo-man', 'cong', 'cat', 'nhanh', 'dem-hai', 'lo-ra'] as const;
export type Nhip = (typeof NHIP)[number];
export const GIAY: Record<Nhip, number> = { 'mo-man': 10.6, cong: 8, cat: 15, nhanh: 13.4, 'dem-hai': 7, 'lo-ra': 9.6 };

export const DOAN_DEM = ['dem-khop', 'dem-lech'] as const;
export type DoanDem = (typeof DOAN_DEM)[number];
export const GIAY_DEM = 5.1;
export const NHANH_DEM = 1.3;
export const LOAI = [
  ['webm', 'video/webm; codecs="vp9"'],
  ['mp4', 'video/mp4; codecs="avc1.64001f"'],
] as const;

export const tepPhim = (ten: string, duoi: string) => `/quan-may/phim/${ten}.${duoi}`;
