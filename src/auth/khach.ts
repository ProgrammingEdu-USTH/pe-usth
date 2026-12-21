import type { User } from 'src/generated/prisma';

/**
 * Tài khoản khách CŨ: mật khẩu rỗng + email @guest.local + không OAuth.
 *
 * Từ 21/12/2026 hệ thống không còn tạo hay cấp token cho loại này (`POST /auth/guest` luôn 403). Hàm còn lại để
 * NHẬN RA các hàng khách đã nằm sẵn trong DB và chặn chúng ở mọi cửa: refresh, đăng nhập, access token, Arena.
 * Tách khỏi `auth.service.ts` để `RefreshTokenService` dùng được mà không import vòng tròn.
 */
export function isGuestUser(
  u: Pick<User, 'password' | 'email' | 'oauthProvider'>,
): boolean {
  return (
    u.password === '' && u.email.endsWith('@guest.local') && !u.oauthProvider
  );
}
