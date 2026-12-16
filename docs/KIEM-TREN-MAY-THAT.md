# Phiếu kiểm trên điện thoại thật (issue #15, #16)

Máy: ______  Hệ điều hành + phiên bản: ______  Trình duyệt: ______  Ngày: ______

Trước khi bắt đầu: mở `https://api.programmingedu.io.vn/health/ready`, phải thấy `"db":"up"`.
Nếu `down` thì dừng, mọi lỗi đăng nhập/bài học lúc đó không phải lỗi của máy.

Ghi mỗi dòng: **ổn** / **lỗi** (kèm ảnh chụp màn hình).

## #15 Tài khoản (dùng email thử, không dùng email của người khác)

| Bước | Cần thấy | Kết quả |
|---|---|---|
| Đăng ký: chạm ô email | bàn phím có `@` | |
| Đăng ký: chạm ô số điện thoại (nếu có) | bàn phím số | |
| Đăng ký xong | vào được, không kẹt ở trang đăng ký | |
| Trình quản lý mật khẩu | đề nghị lưu mật khẩu | |
| Đăng xuất, đăng nhập lại | trình quản lý mật khẩu điền được | |
| Sai mật khẩu | báo lỗi đọc được, không bị bàn phím che | |
| "Ghi nhớ đăng nhập", đóng trình duyệt, mở lại sau 1 ngày | vẫn còn phiên | |
| Quên mật khẩu | **chưa kiểm được**: `/api/auth/providers` đang trả `quenMatKhau:false` (chờ #56) | |

## #16 iPhone Safari

| Bước | Cần thấy | Kết quả |
|---|---|---|
| Trang chủ → vào bài 1 → chạy code | có kết quả chạy | |
| Quán Mây: mở màn đầu, bấm các nút | bấm trúng, không tràn ngang | |
| `/ide` gõ bằng bàn phím ảo | ô soạn không bị che, trang không tự phóng to | |
| Xoay ngang ở trang chủ, bài học, `/ide` | bố cục không vỡ | |
| Giấy nhớ trang chủ: chạm từng tờ (dọc và ngang) | mở đúng tờ được chạm | |
| `/lo-trinh` | không có hai thanh trên cùng chồng nhau | |
| Chia sẻ → Thêm vào màn hình chính | có biểu tượng, mở được | |
| (Có iPad) 768×1024 | như trên | |

## Ghi lỗi

Mỗi lỗi một issue theo mẫu Lỗi: mẫu máy, phiên bản iOS/Android, bước làm, ảnh. Cuối cùng ghi
tổng kết vào #15 / #16: luồng nào ổn, luồng nào lỗi.
