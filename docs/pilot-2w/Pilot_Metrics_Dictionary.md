# Pilot Metrics Dictionary

Bản này để Nam đối chiếu và CHỐT; nó không phải định nghĩa đã duyệt (Q-08). Không thêm sự kiện mới hay bên xử lý mới
(PostHog…) khi chưa duyệt. Chỉ dùng dữ liệu có mục đích và đồng ý phù hợp — có quyền đọc bảng vận hành không có nghĩa
là được dùng cho nghiên cứu.

## 1. Quy ước chung

| Quy ước | Giá trị |
|---|---|
| Múi giờ | `Asia/Ho_Chi_Minh` (UTC+7) cho mọi ranh giới ngày; lưu UTC |
| Đơn vị đếm | người dùng riêng biệt (`user_id`), không phải sự kiện |
| Loại trừ | tài khoản khách; tài khoản thử của nhóm; người chưa đồng ý mục đích tương ứng; người đã rút đồng ý (theo chính sách Long duyệt) |
| Khử trùng | theo `(user_id, kind, ngày VN)` cho chỉ số theo ngày; theo `eid` (UUID v4) cho sự kiện |
| Khoảng tin cậy | Wilson 95% cho mọi tỉ lệ; ghi n. Ví dụ n=30, x=15 → [0,332; 0,668] |
| Nhóm nhỏ | không báo nhóm < 5 người (ngưỡng do Long chốt) |
| Hoạt động bắt buộc | thao tác trong buổi có giám sát KHÔNG tính là hoạt động tự nguyện |

## 2. Sự kiện có thật (hôm nay)

Nguồn: `src/learning-events/learning-event-kinds.ts` — danh sách đóng 15 `kind` theo ProgSnap2, cổng đồng ý ở
máy chủ, hạn đồng ý 90 ngày: `X-Lesson.Open`, `X-Lesson.Heartbeat`, `X-Lesson.Abandon`, `Run.Test`, `Submit`,
`X-Repeat.Fail`, `X-Run.Interrupted`, `X-Runtime.Failure`, `Resource.View`, `X-Quiz.Answer`, `X-Screen.View`,
`X-Predict.Submit`, `X-Answer.Reveal`, `X-Review.Answer`, `X-IDE.Open`.
Bảng vận hành: `users`, `enrollments`, `lesson_progress`, `surveys`. Truy vấn có sẵn: `scripts/learning-events/truy-van.sql` (a)–(n),
`scripts/pheu-tien-do.ts`, `scripts/giu-chan.ts` (chưa chạy với dữ liệu thật).

Chưa có: sự kiện chẩn đoán (đến từ bảng của T-11, không phải learning events), sự kiện khảo sát, sự kiện đồng ý theo mục đích.

## 3. Chỉ số

| Chỉ số | Tử số | Mẫu số | Nguồn | Ghi chú |
|---|---|---|---|---|
| Kích hoạt | người có ≥ 1 `Run.Test` hoặc `Submit` trong 24 giờ sau đăng ký | người đăng ký trong nhóm, đủ điều kiện | events + users | |
| Hoàn thành khảo sát | người có bản khảo sát hợp lệ | người tới màn khảo sát | surveys (sau #108) | Bỏ qua là lựa chọn hợp lệ, báo riêng |
| Hoàn thành chẩn đoán | lượt chẩn đoán trạng thái "đã nộp" | người được mời làm | bảng T-11 | Tách có giám sát / không giám sát |
| Kết quả chẩn đoán | điểm theo chiều kỹ năng | câu đã trả lời; bỏ qua báo riêng | T-11 | Nhãn "tham khảo"; không xếp hạng |
| Hoàn thành bài | bài có `lesson_progress.completed` | bài đã mở | lesson_progress | **Tiến độ ≠ thành thạo** |
| Đã vững (mastery) | phần đạt bài kiểm tra cuối phần (4/5) | phần đã làm bài kiểm tra | module-test | Chỉ chỉ số này nói về thành thạo |
| D7 tự nguyện | người có hoạt động học tự nguyện trong ngày 6–8 tính từ D0 | người có D0 đủ ≥ 8 ngày trước ngày cắt | events | D0 = ngày ghi danh (Nam chốt); nhóm chưa chín thì KHÔNG báo |
| Thời gian học | trung vị phút có `Heartbeat` mỗi người | người hoạt động | events | Trung vị, không trung bình |
| Kẹt bài | người có `X-Repeat.Fail` ở bài | người mở bài | events, truy vấn (a) | |

## 4. Cỡ mẫu (để đọc kết quả cho đúng)

Pre/post ghép cặp: hiệu ứng d=0,5 cần ~34 người; d=0,3 cần ~90. Điểm làm không giám sát thường cao hơn ~0,2 SD.
Pilot 2 tuần là để kiểm QUY TRÌNH, không chứng minh hiệu quả.
