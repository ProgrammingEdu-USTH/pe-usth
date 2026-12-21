/**
 * Đọc payload của access token — CHỈ ĐỌC, không kiểm chữ ký (quyền do máy chủ quyết, trình duyệt chỉ cần biết "đang là ai").
 *
 * Tách khỏi `auth-session.ts` vì `api.ts` cũng cần đọc (dọn phiên khách cũ ở `apiFetch`) mà `auth-session.ts` import
 * `api.ts` — để lại ở một chỗ thì thành vòng import. Tệp này KHÔNG import gì: node test được, trang tĩnh chép được
 * (bản JS thuần `public/static/js/vai-tro.js` phải cho cùng kết quả — `e2e/unit/vai-tro.test.mjs` đo).
 *
 * VAI TRÒ (quyết định của chủ dự án, T-03): ai chưa đăng nhập tài khoản THẬT đều là KHÁCH, kể cả người còn giữ phiên
 * tài khoản khách cũ. Máy chủ đánh dấu token tài khoản thật bằng claim `loai: "nguoi-dung"`.
 */

export type VaiTro = 'khach' | 'nguoi-dung';

export function docPayload(access: string | null | undefined): Record<string, unknown> | null {
  if (!access) return null;
  try {
    const payload = access.split('.')[1];
    if (!payload) return null;
    const o: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Email trong payload, hoặc null nếu không đọc được. */
export function emailTuToken(access: string | null | undefined): string | null {
  const email = docPayload(access)?.email;
  return typeof email === 'string' ? email : null;
}

/** `sub` (id người dùng) dạng chuỗi, hoặc null. Dùng đặt hậu tố cho khoá dữ liệu học (`kho-hoc.ts`). */
export function subTuToken(access: string | null | undefined): string | null {
  const sub = docPayload(access)?.sub;
  return typeof sub === 'string' || typeof sub === 'number' ? String(sub) : null;
}

/**
 * `'nguoi-dung'` khi token là của tài khoản thật:
 *  · có claim `loai === 'nguoi-dung'`; HOẶC
 *  · token CŨ chưa có claim `loai` nhưng có email không phải `@guest.local` — để người thật không bị coi là khách trong
 *    tối đa ~30 phút chờ refresh cấp token mới có claim.
 * Mọi trường hợp khác (không token, token hỏng, `loai` lạ, email khách) là `'khach'`.
 */
export function vaiTroTuToken(access: string | null | undefined): VaiTro {
  const p = docPayload(access);
  if (!p) return 'khach';
  if (p.loai !== undefined) return p.loai === 'nguoi-dung' ? 'nguoi-dung' : 'khach';
  const email = typeof p.email === 'string' ? p.email : null;
  return email !== null && !email.endsWith('@guest.local') ? 'nguoi-dung' : 'khach';
}
