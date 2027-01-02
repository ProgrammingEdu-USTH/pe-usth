import { vaiTro, type VaiTro } from './auth-session.ts';

export const KHOA_HOC_THU = 'python_advanced';
export const SO_BAI_HOC_THU = 3;

export function laBaiHocThu(courseId: string, lessonNo: number): boolean {
  return courseId === KHOA_HOC_THU && Number.isInteger(lessonNo) && lessonNo >= 1 && lessonNo <= SO_BAI_HOC_THU;
}

export function moDuocBai(vt: VaiTro, courseId: string, lessonNo: number): boolean {
  return vt === 'nguoi-dung' || laBaiHocThu(courseId, lessonNo);
}

export type HuongTaiBai = 'nguoi-dung' | 'hoc-thu' | { chan: TinhNang };

export function huongTaiBai(vt: VaiTro, courseId: string, lessonNo: number, laKhoaTinh: boolean): HuongTaiBai {
  if (vt === 'nguoi-dung') return 'nguoi-dung';
  if (laKhoaTinh) return { chan: 'khoa-tinh' };
  return laBaiHocThu(courseId, lessonNo) ? 'hoc-thu' : { chan: 'bai-tiep' };
}

export const duongHocThu = (lessonNo: number) => `/api/hoc-thu/lessons/${lessonNo}/content`;

export type PayloadHocThu = { lesson?: { contentJson?: unknown; title?: string; xpReward?: number } };
export type KetQuaHocThu =
  | { trangThai: 'ok'; payload: PayloadHocThu }
  | { trangThai: 'khoa' }
  | { trangThai: 'loi'; status: number };

export async function layBaiHocThu(
  origin: string,
  lessonNo: number,
  fetchFn: typeof fetch = fetch,
): Promise<KetQuaHocThu> {
  const res = await fetchFn(`${origin}${duongHocThu(lessonNo)}`);
  if (res.status === 403) return { trangThai: 'khoa' };
  if (!res.ok) return { trangThai: 'loi', status: res.status };
  return { trangThai: 'ok', payload: (await res.json()) as PayloadHocThu };
}

export type TinhNang =
  | 'khoa-tinh'
  | 'dau-truong'
  | 'du-an'
  | 'de-on'
  | 'kiem-tra-phan'
  | 'ung-dung-may-tinh'
  | 'bai-tiep';

export const LOI_MOI: Record<TinhNang, string> = {
  'khoa-tinh': 'Khoá này dành cho tài khoản đã đăng nhập.',
  'dau-truong': 'Đấu trường dành cho tài khoản đã đăng nhập.',
  'du-an': 'Mini project dành cho tài khoản đã đăng nhập.',
  'de-on': 'Đề ôn tập dành cho tài khoản đã đăng nhập.',
  'kiem-tra-phan': 'Bài kiểm tra cuối phần dành cho tài khoản đã đăng nhập.',
  'ung-dung-may-tinh': 'Ứng dụng này dành cho tài khoản đã đăng nhập.',
  'bai-tiep': `Bạn đã học thử hết ${SO_BAI_HOC_THU} bài đầu. Đăng nhập để học tiếp.`,
};

export function diaChiQuayLaiAnToan(giaTri: string | null | undefined): string | null {
  if (!giaTri || giaTri.length > 500) return null;
  if (!giaTri.startsWith('/') || giaTri.startsWith('//')) return null;
  if (giaTri.includes('\\') || /[\u0000-\u001f\u007f]/.test(giaTri)) return null;
  return giaTri;
}

export function duongDangNhap(quayLai: string | null | undefined, trang: 'login' | 'register' = 'login'): string {
  const next = diaChiQuayLaiAnToan(quayLai);
  return next ? `/${trang}?next=${encodeURIComponent(next)}` : `/${trang}`;
}

export function docDiaChiQuayLai(search: string): string | null {
  return diaChiQuayLaiAnToan(new URLSearchParams(search).get('next'));
}

export { vaiTro };
