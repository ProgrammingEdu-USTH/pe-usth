import {
  accessDangLuu, apiOrigin, datPhienTam, ghiMocDangXuat, hanGiuKhoa, lanLuot, luuPhienMoi, xoaPhien,
} from './api.ts';
import { quenDaHoi } from './da-hoi-dong-y.ts';
import { emailTuToken, subTuToken, vaiTroTuToken, type VaiTro } from './phien-token.ts';

export type { VaiTro };

export const PHONE_REGEX = /^(0\d{9}|\+\d{1,3}\d{9})$/;
export const MAT_KHAU_TOI_THIEU = 8;
export const MAT_KHAU_TOI_DA = 128;
export const TEN_TOI_DA = 100;

export type FormDangKy = { ten: string; dinhDanh: string; matKhau: string; nhapLai: string };
export type KetQua = { ok: true; nangCap: boolean } | { ok: false; loi: string; o?: string };

const MANG =
  'Không kết nối được máy chủ. Nếu máy chủ vừa được đánh thức thì đợi khoảng 30 giây rồi thử lại.';
const KHONG_PHIEN = 'Máy chủ không trả phiên đăng nhập. Thử lại sau ít phút.';

export { emailTuToken };

export function vaiTro(access: string | null | undefined = accessDangLuu()): VaiTro {
  return vaiTroTuToken(access);
}

export function subHienTai(access: string | null | undefined = accessDangLuu()): string | null {
  return vaiTroTuToken(access) === 'nguoi-dung' ? subTuToken(access) : null;
}

export type LoaiTaiKhoan = 'khong' | 'khach' | 'that';

export function loaiTaiKhoan(access: string | null | undefined): LoaiTaiKhoan {
  const email = emailTuToken(access);
  return email === null ? 'khong' : email.endsWith('@guest.local') ? 'khach' : 'that';
}

export function laKhach(access: string | null | undefined): boolean {
  return loaiTaiKhoan(access) === 'khach';
}

export function nhanTaiKhoan(email: string): string {
  return email.replace(/@phone\.local$/, '');
}

export function loiTuPhanHoi(status: number, body: unknown): string {
  const m = (body as { error?: { message?: unknown } } | null)?.error?.message;
  const text = Array.isArray(m)
    ? m.filter((x): x is string => typeof x === 'string').join(' · ')
    : typeof m === 'string'
      ? m
      : '';
  if (text) return text;
  if (status === 401) return 'Email/số điện thoại hoặc mật khẩu không đúng';
  if (status === 429) return 'Thử quá nhiều lần. Đợi vài phút rồi thử lại.';
  if (status >= 500) return 'Máy chủ đang bận. Thử lại sau ít phút.';
  return 'Chưa thực hiện được. Thử lại sau.';
}

type Sai = { o: keyof FormDangKy; loi: string };

function saiMatKhau(matKhau: string, nhapLai: string): Sai | null {
  if (matKhau.length < MAT_KHAU_TOI_THIEU) return { o: 'matKhau', loi: `Mật khẩu phải có ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.` };
  if (matKhau.length > MAT_KHAU_TOI_DA) return { o: 'matKhau', loi: `Mật khẩu tối đa ${MAT_KHAU_TOI_DA} ký tự.` };
  if (matKhau !== nhapLai) return { o: 'nhapLai', loi: 'Hai mật khẩu chưa giống nhau.' };
  return null;
}

export function kiemTraDangKy(f: FormDangKy): Sai | null {
  const ten = f.ten.trim();
  const d = f.dinhDanh.trim();
  if (!ten) return { o: 'ten', loi: 'Nhập tên của bạn.' };
  if (ten.length > TEN_TOI_DA) return { o: 'ten', loi: `Tên tối đa ${TEN_TOI_DA} ký tự.` };
  if (!d) return { o: 'dinhDanh', loi: 'Nhập email hoặc số điện thoại.' };
  if (!d.includes('@') && !PHONE_REGEX.test(d)) {
    return { o: 'dinhDanh', loi: 'Số điện thoại phải có 10 số (VD: 0912345678) hoặc +mã quốc gia và 9 số.' };
  }
  return saiMatKhau(f.matKhau, f.nhapLai);
}

export function soanDangKy(f: FormDangKy): Record<string, string> {
  const d = f.dinhDanh.trim();
  return { name: f.ten.trim(), password: f.matKhau, ...(d.includes('@') ? { email: d } : { phone: d }) };
}

const JSON_POST = {
  method: 'POST',
  credentials: 'include' as const,
  headers: { 'Content-Type': 'application/json' },
};

async function xuLy(res: Response, nangCap: boolean, phienTam = false): Promise<KetQua> {
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, loi: loiTuPhanHoi(res.status, body) };
  datPhienTam(phienTam);
  return luuPhienMoi(body) ? { ok: true, nangCap } : { ok: false, loi: KHONG_PHIEN };
}

export async function dangNhap(dinhDanh: string, matKhau: string, nhoPhien = true): Promise<KetQua> {
  const d = dinhDanh.trim();
  if (!d || !matKhau) return { ok: false, loi: 'Nhập email hoặc số điện thoại và mật khẩu.', o: d ? 'matKhau' : 'dinhDanh' };
  try {
    return await lanLuot(async () => {
      const res = await fetch(`${apiOrigin()}/auth/login`, {
        ...JSON_POST,
        signal: hanGiuKhoa(),
        body: JSON.stringify({ email: d, password: matKhau, ...(nhoPhien ? {} : { remember: false }) }),
      });
      return xuLy(res, false, !nhoPhien);
    });
  } catch {
    return { ok: false, loi: MANG };
  }
}

export type Cong = { google: boolean; facebook: boolean; ghiNho: boolean; quenMatKhau: boolean };
export const CONG_TAT: Cong = { google: false, facebook: false, ghiNho: false, quenMatKhau: false };

export async function congDangBat(): Promise<Cong> {
  try {
    const res = await fetch(`${apiOrigin()}/api/auth/providers`);
    if (!res.ok) return CONG_TAT;
    const b = (await res.json()) as Record<string, unknown>;
    return {
      google: b.google === true,
      facebook: b.facebook === true,
      ghiNho: b.ghiNho === true,
      quenMatKhau: b.quenMatKhau === true,
    };
  } catch {
    return CONG_TAT;
  }
}

export function diaChiMangXaHoi(p: 'google' | 'facebook'): string {
  return p === 'google' ? `${apiOrigin()}/auth/google` : `${apiOrigin()}/auth/facebook`;
}

export const LY_DO_MANG_XA_HOI: Record<string, string> = {
  het_han: 'Phiên đăng nhập mạng xã hội đã hết hạn. Bấm thử lại.',
  co_mat_khau: 'Email này đã đăng ký bằng mật khẩu. Hãy đăng nhập bằng mật khẩu.',
  chua_xac_minh: 'Email này đang gắn với một tài khoản chưa xác minh. Liên hệ nhóm phát triển.',
  khac: 'Đăng nhập mạng xã hội không thành công. Thử lại hoặc dùng mật khẩu.',
};

export async function nhanPhienMangXaHoi(): Promise<KetQua> {
  try {
    return await lanLuot(async () => {
      const res = await fetch(`${apiOrigin()}/auth/refresh`, { ...JSON_POST, signal: hanGiuKhoa(), body: '{}' });
      return xuLy(res, false, false);
    });
  } catch {
    return { ok: false, loi: MANG };
  }
}

type KetQuaNgan = { ok: boolean; loi: string; o?: string };

export async function quenMatKhau(email: string): Promise<KetQuaNgan> {
  const e = email.trim();
  if (!e.includes('@')) return { ok: false, loi: 'Nhập email đã đăng ký.', o: 'email' };
  try {
    const res = await fetch(`${apiOrigin()}/api/auth/forgot-password`, { ...JSON_POST, body: JSON.stringify({ email: e }) });
    const body: unknown = await res.json().catch(() => null);
    return res.ok
      ? { ok: true, loi: String((body as { message?: unknown } | null)?.message ?? 'Đã gửi. Xem hộp thư.') }
      : { ok: false, loi: loiTuPhanHoi(res.status, body) };
  } catch {
    return { ok: false, loi: MANG };
  }
}

export async function datLaiMatKhau(token: string, matKhau: string, nhapLai: string): Promise<KetQuaNgan> {
  const sai = saiMatKhau(matKhau, nhapLai);
  if (sai) return { ok: false, ...sai };
  try {
    const res = await fetch(`${apiOrigin()}/api/auth/reset-password`, {
      ...JSON_POST,
      body: JSON.stringify({ token, password: matKhau }),
    });
    const body: unknown = await res.json().catch(() => null);
    return res.ok ? { ok: true, loi: '' } : { ok: false, loi: loiTuPhanHoi(res.status, body) };
  } catch {
    return { ok: false, loi: MANG };
  }
}

export async function dangKy(f: FormDangKy): Promise<KetQua> {
  const sai = kiemTraDangKy(f);
  if (sai) return { ok: false, ...sai };
  try {
    const opts = { ...JSON_POST, body: JSON.stringify(soanDangKy(f)) };
    return await lanLuot(async () =>
      xuLy(await fetch(`${apiOrigin()}/auth/register`, { ...opts, signal: hanGiuKhoa() }), false));
  } catch {
    return { ok: false, loi: MANG };
  }
}

export async function dangXuat(): Promise<void> {
  quenDaHoi();
  ghiMocDangXuat();
  xoaPhien();
  try {
    sessionStorage.removeItem('edu_courses_cache_v1');
  } catch {
  }
  try {
    await lanLuot(() => fetch(`${apiOrigin()}/auth/logout`, { ...JSON_POST, signal: hanGiuKhoa(), body: '{}' }));
  } catch {
  }
}
