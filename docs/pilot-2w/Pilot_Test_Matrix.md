# Pilot Test Matrix

"Có" = ca đã tồn tại và đã chạy trong phiên đo (ghi kết quả). "Cần" = phải viết. Mọi ca mới phải ablate
(gỡ bản sửa → ca đỏ) và ghi số đỏ trong commit.

## 1. Theo thẻ

| Thẻ | Ca | Loại | Trạng thái |
|---|---|---|---|
| T-02 | Clone `autocrlf=true` → 0 status; `renormalize` chỉ đổi `.gitattributes`; `pe-doc/build.py --check` 0 | lệnh | Có, đạt 20/12 |
| T-04 | Đủ tốt → 0; SHA frontend lệch → 1; DB down → 1; ready 503 → 1; hết giờ → 1; thiếu meta / thiếu SHA → 2; build backend khớp/lệch; chỉ GET đúng 3 URL | unit (8) | Có, 8/8 đạt; ablate 3/1/1/1 |
| T-03 | Hai người trên một máy không lẫn phiên; logout giữa lúc refresh; hai tab; khách ≠ tài khoản | unit + e2e | Cần (Kiên) |
| T-05 | Khôi phục bản sao lưu ra DB tạm, đếm hàng + checksum; 40 người sau một NAT | thủ công, staging | Cần (Nhân) |
| T-06 | `/health` có `build`, không lộ lỗi DB; `X-Forwarded-For` giả mạo không đổi khoá rate limit | unit | Cần (Kiên) |
| T-08 | Nộp đúng một lần; bỏ qua; lỗi mạng giữ lựa chọn, không nộp đôi; khách không bị ép; 390px | e2e ≥ 5 | Cần (Trí Thành) |
| T-09 | 4 sở thích + giá trị lạ → mặc định; không ghi đè lựa chọn tay; `?goi=` vẫn thắng | unit ≥ 6 + e2e | Cần |
| T-11 | Chưa đăng nhập 401; người khác 403; response không có đáp án; bỏ qua ≠ sai ≠ đúng một phần; nộp lại idempotent; 2 lượt nộp đồng thời chỉ 1 ghi; quá hạn; client tự khai "có giám sát" bị bỏ qua | unit ≥ 8 + đồng thời | Cần (Claude Code, sau T-10) |
| T-12 | Biên ngày giờ VN (23:59/00:01); ngày 8 D7; sự kiện trùng; khách bị loại; nhóm chưa chín; đồng ý rút lại | fixture ≥ 6 | Cần (Nhân) |
| T-13 | Thiếu đồng ý bắt buộc → chặn; từ chối tuỳ chọn → vẫn học; dưới 18 → dừng; rút đồng ý; gọi API trực tiếp không đồng ý → 403 | e2e ≥ 4 + API | Cần |
| T-14 | 3 ngày học → 3 dấu; rỗng; nhiều tháng; khách | unit ≥ 4 | Cần |
| T-15 | Dry-run mặc định; chạy hai lần không đổi; không ghi đè cúp đã trao | unit | Cần |

## 2. Hồi quy có sẵn phải xanh trước mỗi lần phát hành

`npm run typecheck` · `npx jest --ci` (62 bộ / 867 ca) · `cd frontend && npm run test:unit` (1113 ca) ·
`npm run test:e2e` (57 ca) · `check-moc-chay`, `check-moc-nen`, `check-nguong`, `check-da-nap`, `check-duong-toi`.
Chạy từng lệnh một (AGENTS.md luật 10).

## 3. Kịch bản tải — CHỈ môi trường cô lập

Không chạy trên production. Không tắt rate limit để "cho qua".

| Kịch bản | Mục đích | Đạt khi |
|---|---|---|
| 10 người | Buổi thử nhỏ | p95 mở bài < 3 s, 0 lỗi 5xx |
| 40 người sau một IP (NAT phòng lab) | Đăng ký/đăng nhập cùng lúc | Không 429 ngoài chính sách đã duyệt; nếu vượt thì chia đợt mời, không nới bảo mật mù |
| 100 người hoàn thành bài dồn | Pool DB, vách ngăn 25 | Route đọc p95 không vượt 3 s; 503 có `Retry-After` |
| Máy chủ ngủ (Render free) | Lượt đầu sau 15 phút | Trang nói đang đánh thức; không mất bài đang làm |

Chú ý: 40 địa chỉ IP khác nhau KHÔNG chứng minh được 40 người sau một NAT.
