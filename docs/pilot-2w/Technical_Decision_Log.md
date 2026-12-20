# Technical Decision Log — pilot 2 tuần

Mỗi mục: **đã quyết** (ai, khi nào, ở đâu) hoặc **đang mở** (phương án, đề xuất, ai quyết). Agent KHÔNG tự đổi
một quyết định đã có; chỉ ghi mâu thuẫn và đưa phương án.

## Đã quyết

| Mã | Quyết định | Ai / khi nào | Nguồn |
|---|---|---|---|
| Q-01 | Sáu điểm của issue #106 đều chọn phương án (a) | Chủ dự án, 20/12/2026 | #106 (đã đóng) |
| Q-02 | Bảng việc chung là GitHub Project của org; "không còn bảng việc ở máy riêng" | Org | `.github/docs/VAN-HANH.md` |
| Q-03 | Nội dung giáo trình soạn ở Giao_Trinh_PE, repo này chỉ giữ bản chép ghim SHA | Chủ dự án, 23/11/2026 | AGENTS.md |
| Q-04 | Migration chỉ được THÊM (DB dùng chung với bản Django) | Cố định | AGENTS.md |
| Q-05 | Không bật PostHog/bên xử lý mới khi chưa duyệt; PR #69 giữ ở nháp | Chủ dự án, 20/12/2026 | Chỉ thị pilot |
| Q-06 | Ưu tiên T-11, T-12, T-13 trước việc thêm cho Quán Mây/Arena/Playground | Chủ dự án, 20/12/2026 | Chỉ thị pilot |
| Q-07 | Claude Code không là tech lead thứ hai; Kiên chịu trách nhiệm kỹ thuật | Chủ dự án, 20/12/2026 | Chỉ thị pilot |
| Q-08 | Không dựng dashboard trước khi biết đo gì: Nam định nghĩa chỉ số, Long phạm vi dữ liệu, rồi Kiên làm | Chủ dự án, 20/12/2026 | Chỉ thị pilot |
| Q-10 | Kho hậu kiểm/luyện tập hiện có giữ như #106 (coi là kho LUYỆN TẬP, không làm bằng chứng); đề chẩn đoán Form A (T-10) KHÔNG bao giờ commit: người vận hành nạp riêng vào DB, đáp án chỉ ở máy chủ | Chủ dự án, 20/12/2026 (thẻ quyết định trong thread dự án) | D-01 |
| Q-11 | T-04 dùng PR #138 (thread T-04, đã chạy thật lên production); phần T-04 trùng trong #139 gỡ bằng commit revert | Chủ dự án, 20/12/2026 (thẻ quyết định) | #138, #139 |
| Q-12 | Kiên giữ #107 (mốc giữ chân hiện tại); Nhân làm T-12 ở #148 (funnel + D7 pilot); hai người phối hợp, dùng chung `giu-chan.ts`, không làm lặp | Chủ dự án, 20/12/2026 | #107, #148 |
| Q-09 | T-02: `* text=auto eol=lf` + `scripts/pe-doc/source/** -text`; không renormalize hàng loạt | Thiết kế của Claude Code, chờ Kiên review | Nhánh `claude/project-thread-6akunv` |

## Đang mở

### D-01 · Kho câu kiểm tra nằm trong repo PUBLIC (#106 điểm 6) — ĐÃ QUYẾT 20/12: phương án 1 (Q-10)

- **Đã quyết (#106, 20/12):** bản đầu của kho câu vẫn để trong repo; khi bài kiểm tra cho XP/cúp thì chuyển sang
  nạp thẳng DB kèm bộ câu mới, vì đáp án cũ đã nằm trong lịch sử git.
- **Mâu thuẫn:** góp ý của chủ dự án cùng ngày: tính toàn vẹn cần ngay từ khi PE dùng bài kiểm tra để chứng minh
  giá trị với giảng viên/ban giám khảo, không đợi tới XP/cúp. Hiện `post-test-bank.json` (516 câu kèm đáp án) đã public.
- **Phương án:**
  1. *(đề xuất)* Giữ quyết định cũ cho kho hậu kiểm/luyện tập hiện có (coi là kho LUYỆN TẬP, không dùng làm bằng chứng),
     còn **đề chẩn đoán Form A (T-10) không bao giờ commit**: người vận hành nạp riêng vào DB, đáp án chỉ ở máy chủ.
     Rẻ, không đụng code đang chạy, đúng nhu cầu chứng minh giá trị.
  2. Chuyển MỌI kho câu đánh giá ra khỏi repo ngay; soạn bộ hậu kiểm mới. Mạnh nhất, tốn công soạn lại 516 câu.
  3. Giữ nguyên quyết định #106. Rẻ nhất, nhưng kết quả hậu kiểm không dùng làm bằng chứng được.
- **Kết quả:** chủ dự án chọn phương án 1 ngày 20/12/2026 (Q-10).

### D-02 · Kanzo (AGENTS.md, LOOP.md) và GitHub Project (VAN-HANH.md)

AGENTS.md nói hàng đợi ở Kanzo `localhost:4242`; VAN-HANH.md nói không còn bảng ở máy riêng. Đề xuất: GitHub Project là
nguồn duy nhất cho việc của NGƯỜI; Kanzo (nếu còn dùng) chỉ là bộ nhớ tạm của agent trên một máy, không được giữ việc
không có issue. Sửa câu trong AGENTS.md/LOOP.md khi Kiên đồng ý (tệp "nóng", không tự sửa).

### D-03 · #106 điểm 1 và lộ trình ở localStorage

Lộ trình hiện là đồ thị tĩnh, tiến độ ở localStorage (`frontend/src/lib/lo-trinh*`); #105 luật 1 nói gợi ý là luật chạy
trong trình duyệt. Cá nhân hoá "thật" theo góp ý (khảo sát → nhu cầu → gợi ý → giải thích → người học chỉnh → LƯU lựa chọn)
cần lựa chọn lưu ở máy chủ (theo #108), không chỉ localStorage. Đề xuất: luật vẫn chạy ở trình duyệt, lựa chọn đã lưu
đọc từ hồ sơ máy chủ. Kiên chốt hợp đồng ở #108.

### D-04 · Owner T-14

Kế hoạch giao Trí Thành; issue #113 đang có owner khác. Giữ owner hiện có của #113; Kiên điều chỉnh nếu cần. Không tạo issue trùng.

### D-05 · Gói hosting

Vercel Hobby không nối Git được với repo của org (cần kiểm tài khoản đang dùng); Render free ngủ sau 15 phút, lạnh ~1 phút;
Neon Free chỉ giữ 6 giờ lịch sử khôi phục ⇒ cần `pg_dump` hằng ngày do người vận hành chạy (T-05). Nâng gói có phí:
chỉ chủ dự án duyệt.

### D-06 · Backend chưa lộ SHA build

`/health` không có trường build. Smoke test T-04 (PR #138) báo "chưa biết — chờ T-06" thay vì xanh. T-06 (Kiên) thêm
trường `build` (SHA ngắn, không thông tin nhạy cảm) vào `/health`.

### D-07 · Mã chạy được trong chẩn đoán

Không chạy mã người học trong tiến trình API. Nếu máy chấm cô lập chưa được Kiên xác minh, Form A chỉ gồm câu khách
quan / đọc vết / Parsons; phần "viết mã" hoãn và báo rõ là chưa đo được.

### D-08 · Giấy phép

`package.json` `UNLICENSED`, không có LICENSE, repo PUBLIC. T-16 chỉ lập bản kiểm kê nháp; chọn giấy phép là việc của
chủ dự án + Long + người có chuyên môn.
