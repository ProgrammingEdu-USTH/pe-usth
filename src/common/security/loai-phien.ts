/**
 * Khoá VAI TRÒ ĐỘC LẬP trong access token: claim `loai`.
 *
 * Vì sao cần một claim riêng thay vì suy từ email: trước 21/12/2026 token của khách và của người thật trông y hệt
 * nhau (`{sub, email, role}`), và chỗ duy nhất phân biệt là đuôi `@guest.local` của email — thứ đổi được ở
 * `/auth/upgrade` hay `PATCH /user`. Nay chỉ tài khoản thật được ký token mang `loai: "nguoi-dung"`, và
 * `JwtStrategy` từ chối (401) mọi token thiếu claim này. Hệ quả có chủ ý:
 *  · token cũ của người thật hết hiệu lực trong ≤ 30 phút (hạn access), frontend tự refresh để lấy token mới;
 *  · token của khách cũ bị từ chối hẳn, và refresh của khách bị chặn (xem `RefreshTokenService`).
 *
 * Khách KHÔNG có token — "chưa đăng nhập" nghĩa là không gửi Authorization — nên không có giá trị `loai` cho khách:
 * thiếu claim chính là dấu hiệu "không phải người dùng".
 */
export const LOAI_NGUOI_DUNG = 'nguoi-dung';
