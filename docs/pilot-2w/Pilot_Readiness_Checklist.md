# Pilot Readiness Checklist — cổng G0–G3

Chỉ tích một ô khi có bằng chứng: SHA, lệnh, mã thoát, đường dẫn hoặc issue. Ô không có bằng chứng thì để trống,
kể cả khi "chắc là xong".

## G0 · Nền an toàn (trước khi agent ghi code mới) — mục tiêu 22/12

- [ ] T-01: máy làm việc đã sao lưu cả thay đổi chưa stage, đã stage và tệp chưa track; khôi phục thử được. Owner: Sơn.
- [ ] T-02 merge: `.gitattributes` mới; clone `core.autocrlf=true` → 0 dòng status. Bằng chứng nhánh: commit `a83f944`.
- [ ] Nhánh main được bảo vệ: PR + 7 check, không push thẳng (đã có theo ruleset; Kiên xác nhận lại).
- [ ] Không khoá production nào trên máy chạy agent.

## G1 · Sẵn sàng kỹ thuật — mục tiêu 25/12

- [ ] T-03 merge: phiên tách theo người, đua logout/refresh, hai tab; ablate có ghi số.
- [ ] T-06: `/health` có SHA build; proxy/throttle đã kiểm với header giả mạo.
- [ ] T-04: `node scripts/smoke-prod.mjs` thoát 0 với SHA của bản phát hành (frontend VÀ backend). Lệnh đã có ở commit `4ca4ee6`; chưa chạy được với production từ môi trường cloud (proxy chặn tên miền → thoát 2, đúng thiết kế).
- [ ] T-05: staging cô lập; khôi phục từ bản sao lưu đã diễn tập (#26); `pg_dump` hằng ngày có người chạy.
- [ ] CI xanh trên main: typecheck, jest, unit frontend (mốc 1113 ca sau T-04), e2e, các cổng của AGENTS.md.

## G2 · Chạy thử có kiểm soát — 27/12

- [ ] T-13: văn bản đồng ý được Long duyệt; server chặn khi thiếu đồng ý bắt buộc; mục tuỳ chọn bị từ chối không chặn việc học.
- [ ] T-07/T-08: khảo sát ≤ 6 câu, nộp đúng một lần, bỏ qua được; 390px không tràn; bàn phím dùng được.
- [ ] T-10: Form A được ít nhất một giảng viên duyệt; đề KHÔNG nằm trong repo (D-01).
- [ ] T-11: chẩn đoán chấm ở máy chủ, không lộ đáp án trong response, tách bỏ qua / sai / đúng một phần / đúng, AI tắt.
- [ ] Diễn tập NAT trường: 40 đăng ký/đăng nhập hợp lệ không dính 429 ngoài chính sách đã duyệt (staging).
- [ ] Thiết bị thật: 2 Android, 1 iOS, máy phòng lab. Ghi rõ máy nào CHƯA thử.
- [ ] Có người trực, có cách dừng nhận người mới ngay lập tức, có đường quay lui (`docs/PHAT-HANH.md`).

## G3 · Vận hành — 02–03/01

- [ ] T-12: báo cáo tổng hợp chạy trên fixture đúng; số thật chỉ người vận hành có quyền chạy; nhóm nhỏ bị ẩn.
- [ ] D7 ghi rõ là CHƯA đủ chín cho nhóm chạy thử 27–29/12 (chín 03–05/01 trở đi); 03/01 chỉ gửi số tạm.
- [ ] Danh sách lỗi, việc bỏ qua và lý do; backlog tháng 1.

## Dừng ngay khi

Lộ dữ liệu người học hoặc khoá; đăng nhập/phiên lẫn người; mất tiến độ; đáp án chẩn đoán lộ ra client. Khi đó: ngừng
nhận người mới, giữ bằng chứng tối thiểu, báo Kiên + Sơn, Long xử lý nghĩa vụ báo cáo (72 giờ với sự cố dữ liệu), quay lui.
