# Claude Code Execution Queue

Claude Code là công cụ, không phải người chịu trách nhiệm (Q-07). Thẻ được giao trực tiếp: **T-02, T-04, T-11, T-16**.
Ngoài ra chỉ hỗ trợ test, tài liệu, fixture khi owner của vùng đó nhờ. Không nhận thẻ của người khác.

Luật chạy mỗi thẻ: một thẻ, một nhánh hoặc worktree · đọc trạng thái trước khi viết · không đè việc agent khác ·
không mất thay đổi chưa commit · không push main, không force push, không merge · không migration/nạp dữ liệu production ·
không thêm dependency · không sửa test để che lỗi · chỉ khai đạt khi đã chạy · ablate mọi ca mới.

| # | Thẻ | Trạng thái | Bằng chứng / chờ gì |
|---|---|---|---|
| 1 | T-02 EOL | **Xong trên nhánh, chờ Kiên review** | Commit `a83f944` trên `claude/project-thread-6akunv` |
| 2 | T-04 smoke-prod | **Xong trên nhánh, chờ review** | Commit `4ca4ee6`; 8/8 ca đạt; cả bộ unit 1113/0; ablate 3/1/1/1. Đủ phần backend khi T-06 xong |
| 3 | Bộ tài liệu pilot | **Xong trên nhánh, chờ review** | `docs/pilot-2w/*` |
| 4 | T-16 kiểm kê IP/phụ thuộc | **Kế tiếp**, bản nháp riêng tư | Đọc manifest + tài nguyên đóng gói (Pyodide, Monaco, phông, wheel); đánh dấu "chưa biết" thay vì đoán; KHÔNG đăng public cho tới khi Long xem |
| 5 | T-11 API chẩn đoán | **Bị chặn** | Chờ T-10 (đề + quy tắc chấm, giảng viên duyệt), D-01 (kho câu), hợp đồng + cấp đường dẫn của Kiên, T-13a |

## T-11 — phạm vi khi được mở khoá

- Tệp mới dưới `src/quizzes/**` theo danh sách Kiên cấp; không đụng `module-test.ts`, auth, `prisma/**`.
- Đề Form A nạp riêng vào DB bởi người vận hành; không có trong repo hay frontend.
- Máy chủ chấm câu khách quan; trạng thái `skipped` / `incorrect` / `partial` / `correct` tách bạch; response không chứa đáp án.
- Bắt đầu/nộp idempotent và nguyên tử khi đồng thời (ràng buộc hoặc transaction có sẵn; cần migration thì DỪNG và xin thiết kế).
- "Có giám sát" do máy chủ xác nhận, client tự khai không tính. AI tắt.
- Không chạy mã người học trong tiến trình API (D-07).
- ≥ 8 ca + ca đồng thời, quyền, rò đáp án, nộp lại, bỏ qua, quá hạn.

## Dừng và hỏi khi

Thiếu hợp đồng/đặc tả đã duyệt · cần đổi schema · đụng vùng của người khác · số đo không khớp kế hoạch quá xa · cần quyền production.
