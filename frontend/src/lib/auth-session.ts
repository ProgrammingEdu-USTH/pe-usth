/**
 * Đăng nhập / đăng ký — phần KHÔNG React, để node test được.
 *
 * KHÔNG CÒN TÀI KHOẢN KHÁCH (T-03, quyết định của chủ dự án 21/12/2026): chưa đăng nhập tài khoản thật thì là KHÁCH,
 * và khách không lưu gì ở máy chủ (không user, không tiến độ, không sự kiện). Vì vậy đăng ký luôn đi `/auth/register`,
 * không còn đường "nâng khách" (`/api/auth/upgrade` giờ trả 403 GUEST_DISABLED) và `apiFetch` không còn tạo khách.
 * Vai trò đọc từ claim `loai` của access token — xem `phien-token.ts`; bản JS thuần cho trang tĩnh ở `vai-tro.js`.
 *
 * Đăng NHẬP trên máy còn dữ liệu học cũ không gắn tài khoản thì hộp `HoiDuLieuCu` hỏi đó có phải của người này không.
 */
import {
  accessDangLuu, apiOrigin, datPhienTam, ghiMocDangXuat, hanGiuKhoa, lanLuot, luuPhienMoi, xoaPhien,
} from './api.ts';
import { emailTuToken, subTuToken, vaiTroTuToken, type VaiTro } from './phien-token.ts';

export type { VaiTro };

/** Chép NGUYÊN từ `src/auth/dto/register.dto.ts` (backend). Test đọc cả hai tệp và đòi bằng nhau. */
export const PHONE_REGEX = /^(0\d{9}|\+\d{1,3}\d{9})$/;
export const MAT_KHAU_TOI_THIEU = 8;
export const MAT_KHAU_TOI_DA = 128;
export const TEN_TOI_DA = 100;

export type FormDangKy = { ten: string; dinhDanh: string; matKhau: string; nhapLai: string };
export type KetQua = { ok: true; nangCap: boolean } | { ok: false; loi: string };

const MANG =
  'Không kết nối được máy chủ. Nếu máy chủ vừa được đánh thức thì đợi khoảng 30 giây rồi thử lại.';
const KHONG_PHIEN = 'Máy chủ không trả phiên đăng nhập. Thử lại sau ít phút.';

/** Email trong payload của access token — chỉ ĐỌC, không kiểm chữ ký (quyền do server quyết) — hoặc null nếu không đọc được. */
export { emailTuToken };

/**
 * VAI TRÒ ở trình duyệt (T-03): `'nguoi-dung'` chỉ khi access token đang lưu là của tài khoản THẬT; mọi trường hợp
 * khác — chưa đăng nhập, token hỏng, phiên tài khoản khách cũ — là `'khach'`. Luật nằm ở `phien-token.ts` (có bản JS
 * thuần `public/static/js/vai-tro.js` cho trang tĩnh). Đây là chuyện giao diện (hiện gì, lưu ở đâu); quyền thật do máy chủ.
 */
export function vaiTro(access: string | null | undefined = accessDangLuu()): VaiTro {
  return vaiTroTuToken(access);
}

/** `sub` của người đang đăng nhập (tài khoản thật), hoặc null khi là khách. Hậu tố khoá dữ liệu học dùng nó. */
export function subHienTai(access: string | null | undefined = accessDangLuu()): string | null {
  return vaiTroTuToken(access) === 'nguoi-dung' ? subTuToken(access) : null;
}

export type LoaiTaiKhoan = 'khong' | 'khach' | 'that';

/** Không có phiên / tài khoản khách (email `@guest.local`) / tài khoản thật. */
export function loaiTaiKhoan(access: string | null | undefined): LoaiTaiKhoan {
  const email = emailTuToken(access);
  return email === null ? 'khong' : email.endsWith('@guest.local') ? 'khach' : 'that';
}

/** Access token này là của tài khoản KHÁCH? */
export function laKhach(access: string | null | undefined): boolean {
  return loaiTaiKhoan(access) === 'khach';
}

/** Nhãn hiện cho người học: người đăng ký bằng số điện thoại có email giả `<sđt>@phone.local` — chỉ hiện số. */
export function nhanTaiKhoan(email: string): string {
  return email.replace(/@phone\.local$/, '');
}

/** Câu báo lỗi cho người học: ưu tiên câu của backend (`error.message`, chuỗi hoặc mảng), rồi mới tới câu theo mã. */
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

/** Kiểm trước khi gọi mạng — cùng luật với backend để người học khỏi chờ một vòng chỉ để nghe "mật khẩu ngắn". */
export function kiemTraDangKy(f: FormDangKy): string | null {
  const ten = f.ten.trim();
  const d = f.dinhDanh.trim();
  if (!ten) return 'Nhập tên của bạn.';
  if (ten.length > TEN_TOI_DA) return `Tên tối đa ${TEN_TOI_DA} ký tự.`;
  if (!d) return 'Nhập email hoặc số điện thoại.';
  if (!d.includes('@') && !PHONE_REGEX.test(d)) {
    return 'Số điện thoại phải có 10 số (VD: 0912345678) hoặc +mã quốc gia và 9 số.';
  }
  if (f.matKhau.length < MAT_KHAU_TOI_THIEU) return `Mật khẩu phải có ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.`;
  if (f.matKhau.length > MAT_KHAU_TOI_DA) return `Mật khẩu tối đa ${MAT_KHAU_TOI_DA} ký tự.`;
  if (f.matKhau !== f.nhapLai) return 'Hai mật khẩu chưa giống nhau.';
  return null;
}

/** Body gửi lên: có `@` là email, không thì số điện thoại (backend đòi ít nhất một trong hai). */
export function soanDangKy(f: FormDangKy): Record<string, string> {
  const d = f.dinhDanh.trim();
  return { name: f.ten.trim(), password: f.matKhau, ...(d.includes('@') ? { email: d } : { phone: d }) };
}

const JSON_POST = {
  method: 'POST',
  credentials: 'include' as const, // refresh token là cookie httpOnly do backend đặt: không có dòng này thì cookie bị bỏ
  headers: { 'Content-Type': 'application/json' },
};

async function xuLy(res: Response, nangCap: boolean, phienTam = false): Promise<KetQua> {
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, loi: loiTuPhanHoi(res.status, body) };
  datPhienTam(phienTam); // trước khi lưu: cookie mốc đặt theo loại phiên
  return luuPhienMoi(body) ? { ok: true, nangCap } : { ok: false, loi: KHONG_PHIEN };
}

/**
 * `nhoPhien = false` (bỏ chọn "Ghi nhớ phiên học"): chỉ gửi `remember: false` khi đã bỏ chọn — máy chủ bản cũ từ
 * chối field lạ, mà ô này chỉ hiện khi máy chủ báo `ghiNho` (congDangBat).
 */
export async function dangNhap(dinhDanh: string, matKhau: string, nhoPhien = true): Promise<KetQua> {
  const d = dinhDanh.trim();
  if (!d || !matKhau) return { ok: false, loi: 'Nhập email hoặc số điện thoại và mật khẩu.' };
  try {
    // `lanLuot`: đợi lượt refresh đang bay xong, để cookie của người cũ không đè lên cookie vừa đăng nhập.
    // Backend nhận MỘT định danh ở field `email` rồi tự phân biệt email/số điện thoại (AuthService.login).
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

/** Máy chủ đang bật được gì. Máy chủ bản cũ (404), lỗi mạng hay phản hồi lạ ⇒ tắt hết: không bao giờ có nút chết. */
export type Cong = { google: boolean; facebook: boolean; ghiNho: boolean; quenMatKhau: boolean };
export const CONG_TAT: Cong = { google: false, facebook: false, ghiNho: false, quenMatKhau: false };

export async function congDangBat(): Promise<Cong> {
  try {
    // fetch TRẦN, không token: không bao giờ kéo theo việc tạo tài khoản khách.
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

/** Trang bắt đầu của máy chủ — đi bằng điều hướng cả trang (OAuth redirect). */
export function diaChiMangXaHoi(p: 'google' | 'facebook'): string {
  return p === 'google' ? `${apiOrigin()}/auth/google` : `${apiOrigin()}/auth/facebook`;
}

/** Câu cho từng mã `reason` máy chủ gửi về khi đăng nhập mạng xã hội hỏng — KHÔNG hiện chữ lấy từ URL. */
export const LY_DO_MANG_XA_HOI: Record<string, string> = {
  het_han: 'Phiên đăng nhập mạng xã hội đã hết hạn. Bấm thử lại.',
  co_mat_khau: 'Email này đã đăng ký bằng mật khẩu. Hãy đăng nhập bằng mật khẩu.',
  chua_xac_minh: 'Email này đang gắn với một tài khoản chưa xác minh. Liên hệ nhóm phát triển.',
  khac: 'Đăng nhập mạng xã hội không thành công. Thử lại hoặc dùng mật khẩu.',
};

/**
 * Sau khi Google/Facebook trả về: máy chủ ĐÃ đặt cookie refresh, nên lấy phiên bằng /auth/refresh. Cố ý KHÔNG tin
 * `access` trong fragment — ai cũng dựng được link mang token của họ để người khác dùng chung tài khoản.
 */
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

export async function quenMatKhau(email: string): Promise<{ ok: boolean; loi: string }> {
  const e = email.trim();
  if (!e.includes('@')) return { ok: false, loi: 'Nhập email đã đăng ký.' };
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

export async function datLaiMatKhau(token: string, matKhau: string, nhapLai: string): Promise<{ ok: boolean; loi: string }> {
  if (matKhau.length < MAT_KHAU_TOI_THIEU) return { ok: false, loi: `Mật khẩu phải có ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.` };
  if (matKhau.length > MAT_KHAU_TOI_DA) return { ok: false, loi: `Mật khẩu tối đa ${MAT_KHAU_TOI_DA} ký tự.` };
  if (matKhau !== nhapLai) return { ok: false, loi: 'Hai mật khẩu chưa giống nhau.' };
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

/**
 * Đăng ký LUÔN đi `/auth/register`: không còn tài khoản khách để nâng cấp (khách không lưu gì ở máy chủ, nên không có
 * tiến độ nào để "đi theo"). Token đang lưu không còn quyết đường đi.
 */
export async function dangKy(f: FormDangKy): Promise<KetQua> {
  const sai = kiemTraDangKy(f);
  if (sai) return { ok: false, loi: sai };
  try {
    const opts = { ...JSON_POST, body: JSON.stringify(soanDangKy(f)) };
    return await lanLuot(async () =>
      xuLy(await fetch(`${apiOrigin()}/auth/register`, { ...opts, signal: hanGiuKhoa() }), false));
  } catch {
    return { ok: false, loi: MANG };
  }
}

/**
 * Đăng xuất: thu hồi chuỗi phiên ở server (cookie refresh httpOnly đi kèm nhờ `credentials: 'include'`), rồi xoá phiên ở máy.
 * Mất mạng thì VẪN xoá phiên ở máy — người học bấm "Đăng xuất" thì không được còn bị coi là đã đăng nhập. Sau đó người này
 * là KHÁCH (không có phiên nào, và `apiFetch` không còn tạo tài khoản khách): dữ liệu học chỉ-ở-máy của người vừa thoát
 * nằm trong ngăn `:u<sub>` của họ (`kho-hoc.ts`) nên khách không thấy.
 */
export async function dangXuat(): Promise<void> {
  // Xoá ở máy TRƯỚC, không đợi mạng: lượt refresh / tạo khách đang bay thấy ngay là không được ghi.
  ghiMocDangXuat();
  xoaPhien();
  // Bộ nhớ đệm danh sách khoá + tiến độ ghi danh của trang cũ (`main.js`, sessionStorage): của người vừa thoát, không để lại.
  try {
    sessionStorage.removeItem('edu_courses_cache_v1');
  } catch {
    /* bị chặn */
  }
  try {
    // Gửi SAU lượt đang bay, để cookie máy chủ xoá là cookie mới nhất.
    await lanLuot(() => fetch(`${apiOrigin()}/auth/logout`, { ...JSON_POST, signal: hanGiuKhoa(), body: '{}' }));
  } catch {
    /* ngoại tuyến: phiên ở máy đã xoá rồi */
  }
}
