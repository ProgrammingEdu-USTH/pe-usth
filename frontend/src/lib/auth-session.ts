/**
 * Đăng nhập / đăng ký / nâng khách thành tài khoản — phần KHÔNG React, để node test được.
 *
 * VÌ SAO ĐĂNG KÝ CÓ HAI ĐƯỜNG (`/auth/register` và `/api/auth/upgrade`): frontend này cho mọi trình duyệt tự nhận một
 * tài khoản KHÁCH (`apiFetch` → POST /auth/guest) và học ngay, tiến độ lưu theo `user_id` của khách. Nếu trang đăng
 * ký luôn gọi `/auth/register` thì nó tạo MỘT user MỚI: tiến độ và XP ở lại tài khoản khách, người học "đăng ký xong
 * thấy mình về 0". `POST /api/auth/upgrade` (BE12; nằm DƯỚI `/api` vì gateway chỉ để ở gốc các path auth kế thừa từ Django, xem PREFIX_EXCLUDED) UPDATE chính hàng của khách nên `user_id` giữ nguyên và tiến độ đi theo.
 * Khách được nhận ra bằng email `@guest.local` trong payload của access token (mọi khách đều có, xem AuthService.guest).
 *
 * Đăng NHẬP một tài khoản có sẵn thì KHÔNG gộp tiến độ khách vào — backend cố ý không gộp (trùng dữ liệu thì không
 * biết giữ bên nào). Trang phải nói điều đó ra (AuthView), không im lặng.
 */
import { accessDangLuu, apiFetch, apiOrigin, datPhienTam, luuPhienMoi, xoaPhien } from './api.ts';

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
export function emailTuToken(access: string | null | undefined): string | null {
  if (!access) return null;
  try {
    const payload = access.split('.')[1];
    if (!payload) return null;
    const email = (JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { email?: unknown }).email;
    return typeof email === 'string' ? email : null;
  } catch {
    return null;
  }
}

/** `sub` (user_id ổn định của backend) trong payload access token — chỉ ĐỌC, hoặc null. Dùng làm distinct id của PostHog. */
export function idTuToken(access: string | null | undefined): string | null {
  if (!access) return null;
  try {
    const payload = access.split('.')[1];
    if (!payload) return null;
    const sub = (JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown }).sub;
    if (typeof sub === 'number' && Number.isFinite(sub)) return String(sub);
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}

/**
 * Báo PostHog biết người học là ai, ĐÚNG MỘT LẦN lúc đăng nhập / đăng ký / nâng khách / đăng nhập mạng xã hội thành công.
 * Chỉ tài khoản thật: khách (`@guest.local`) vẫn ẩn danh; khi khách nâng cấp, `user_id` giữ nguyên nên lịch sử ẩn danh được gộp
 * vào người đó. Email/sđt/tên là thuộc tính của PERSON, không bao giờ nằm trong event. Lỗi analytics không được làm hỏng đăng nhập.
 */
async function nhanDienPostHog(access: string | null, ten?: string): Promise<void> {
  try {
    const email = emailTuToken(access);
    const id = idTuToken(access);
    if (!email || !id || email.endsWith('@guest.local')) return;
    const { default: posthog } = await import('posthog-js');
    if (!posthog.__loaded) return;
    const props: Record<string, string> = email.endsWith('@phone.local') ? { phone: nhanTaiKhoan(email) } : { email };
    if (ten) props.name = ten;
    posthog.identify(id, props);
  } catch {
    /* analytics không được làm hỏng đăng nhập */
  }
}

/** Ghi một sự kiện PostHog. Nạp posthog-js lười để node test không kéo nó vào; lỗi analytics không bao giờ lan ra đường đăng nhập. */
async function chupPostHog(event: string, props?: Record<string, unknown>): Promise<void> {
  try {
    const { default: posthog } = await import('posthog-js');
    if (posthog.__loaded) posthog.capture(event, props);
  } catch {
    /* analytics không được làm hỏng đăng nhập */
  }
}

/** Đăng xuất: PostHog bắt đầu một người ẩn danh mới, không dính lịch sử của tài khoản vừa thoát. */
async function xoaDanhTinhPostHog(): Promise<void> {
  try {
    const { default: posthog } = await import('posthog-js');
    if (posthog.__loaded) posthog.reset();
  } catch {
    /* analytics không được làm hỏng đăng xuất */
  }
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

async function xuLy(res: Response, nangCap: boolean, phienTam = false, ten?: string): Promise<KetQua> {
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, loi: loiTuPhanHoi(res.status, body) };
  datPhienTam(phienTam); // trước khi lưu: cookie mốc đặt theo loại phiên
  if (!luuPhienMoi(body)) return { ok: false, loi: KHONG_PHIEN };
  await nhanDienPostHog((body as { access: string }).access, ten);
  return { ok: true, nangCap };
}

/**
 * `nhoPhien = false` (bỏ chọn "Ghi nhớ phiên học"): chỉ gửi `remember: false` khi đã bỏ chọn — máy chủ bản cũ từ
 * chối field lạ, mà ô này chỉ hiện khi máy chủ báo `ghiNho` (congDangBat).
 */
export async function dangNhap(dinhDanh: string, matKhau: string, nhoPhien = true): Promise<KetQua> {
  const d = dinhDanh.trim();
  if (!d || !matKhau) return { ok: false, loi: 'Nhập email hoặc số điện thoại và mật khẩu.' };
  try {
    // Backend nhận MỘT định danh ở field `email` rồi tự phân biệt email/số điện thoại (AuthService.login).
    const res = await fetch(`${apiOrigin()}/auth/login`, {
      ...JSON_POST,
      body: JSON.stringify({ email: d, password: matKhau, ...(nhoPhien ? {} : { remember: false }) }),
    });
    const kq = await xuLy(res, false, !nhoPhien);
    if (kq.ok) await chupPostHog('user_logged_in', { method: 'password' });
    return kq;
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
    const res = await fetch(`${apiOrigin()}/auth/refresh`, { ...JSON_POST, body: '{}' });
    const kq = await xuLy(res, false, false);
    if (kq.ok) await chupPostHog('user_logged_in', { method: 'social' });
    return kq;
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

export async function dangKy(f: FormDangKy, access: string | null = accessDangLuu()): Promise<KetQua> {
  const sai = kiemTraDangKy(f);
  if (sai) return { ok: false, loi: sai };
  const nangCap = laKhach(access);
  try {
    const opts = { ...JSON_POST, body: JSON.stringify(soanDangKy(f)) };
    // `apiFetch` (không phải fetch trần) cho upgrade: nó đính Bearer của khách và tự refresh nếu access đã hết hạn.
    const res = nangCap ? await apiFetch('/api/auth/upgrade', opts) : await fetch(`${apiOrigin()}/auth/register`, opts);
    const kq = await xuLy(res, nangCap, false, f.ten.trim());
    if (kq.ok) {
      await chupPostHog('user_signed_up', {
        upgraded_from_guest: nangCap,
        identifier_type: f.dinhDanh.includes('@') ? 'email' : 'phone',
      });
    }
    return kq;
  } catch {
    return { ok: false, loi: MANG };
  }
}

/**
 * Đăng xuất: thu hồi chuỗi phiên ở server (cookie refresh httpOnly đi kèm nhờ `credentials: 'include'`), rồi xoá phiên ở máy.
 * Mất mạng thì VẪN xoá phiên ở máy — người học bấm "Đăng xuất" thì không được còn bị coi là đã đăng nhập. Sau đó lời gọi API
 * kế tiếp tự nhận một tài khoản khách MỚI (apiFetch), tức tiến độ của tài khoản vừa thoát không dính sang phiên này.
 */
export async function dangXuat(): Promise<void> {
  try {
    await fetch(`${apiOrigin()}/auth/logout`, { ...JSON_POST, body: '{}' });
  } catch {
    /* ngoại tuyến: vẫn xoá phiên ở máy */
  }
  await chupPostHog('user_logged_out');
  xoaPhien();
  await xoaDanhTinhPostHog();
}
