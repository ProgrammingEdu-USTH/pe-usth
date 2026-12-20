# Technical Gap Analysis — pilot 2 tuần

Đo trên `main` = `6ef8c74` ngày 20/12/2026, bằng đọc mã và chạy lệnh trong bản clone sạch.
"Đã chạy" nghĩa là chính phiên này chạy lệnh và thấy kết quả; còn lại ghi "đọc mã".

Trạng thái: **IMPLEMENTED** · **PARTIAL** (có phần, thiếu phần người dùng cần) · **PROTOTYPE** (chạy được nhưng
không phải dạng thật: tĩnh, localStorage, giống nhau cho mọi người) · **IN DEV** (có PR/nhánh đang làm) ·
**PLANNED** (chỉ có issue) · **BLOCKED** · **DEPRECATED/ABSENT** · **UNVERIFIED** (chưa đo được từ đây).

## 1. 28 tính năng

| # | Tính năng | Trạng thái | Bằng chứng | Khoảng trống cho pilot |
|---|---|---|---|---|
| 1 | Đăng ký / đăng nhập | IMPLEMENTED | `src/auth/**`; `auth.account.spec.ts`, `auth.be12.spec.ts`; e2e `dang-nhap.spec.ts` | Cách ly phiên 2 tab, đua logout/refresh: PE-001/003 cục bộ, chưa vào main (T-03) |
| 2 | Khách → tài khoản thật | IMPLEMENTED | `AuthService.upgrade` giữ `user_id`; `auth.be12.spec.ts` | — |
| 3 | Onboarding (`/bat-dau`) | ABSENT | Không có route `bat-dau`, không có `components/khao-sat` | T-08 (#109) |
| 4 | Khảo sát đầu vào | PARTIAL | `POST /api/survey` (`UserService.submitSurvey`); DTO mọi trường optional, chữ tự do; không GET; nộp lại thêm hàng mới; frontend không gọi | Hợp đồng T-07 (GT#14), sửa API #108 |
| 5 | Hồ sơ người học | PARTIAL | Chỉ `surveys.data_json` dạng tự do | Theo hợp đồng #108 |
| 6 | Lộ trình cá nhân | PROTOTYPE | `frontend/src/lib/lo-trinh*`: đồ thị tĩnh giống nhau cho mọi người, tiến độ ở localStorage; backend roadmap trả `nodesJson: []`; `POST me/roadmap/ai` là stub, không spec | Epic #105; mâu thuẫn D-03 |
| 7 | Tiến độ bài học | IMPLEMENTED | `POST lessons/:n/complete`, khoá `LessonProgress`; `lessons.service.spec.ts` | Tiến độ ≠ thành thạo (xem Metrics) |
| 8 | "Đã vững" (mastery) theo phần | IMPLEMENTED | `module-test.spec.ts` 13 ca; luật 4/5 | Chỉ phần có bài kiểm tra cuối phần |
| 9 | Góc học — tổng quan | IMPLEMENTED | `GET /api/me/overview` (#112), `me.service.spec.ts`; ngày học theo UTC+7 | Lịch `study_days` chưa vẽ: T-14 (#113) |
| 10 | Python Studio `/ide` | IMPLEMENTED | `/ide`; unit `ide-*` | — |
| 11 | Chạy code | IMPLEMENTED | Pyodide 314 trong trình duyệt mặc định; `POST /api/python/run` chỉ tài khoản thật khi có runner | Runner Azure cần image mới (AGENTS.md) — UNVERIFIED |
| 12 | Chấm bài tập | IMPLEMENTED (client) | `check-practice.mjs` 143 bài/480 ca; chấm ở trình duyệt | Không dùng làm bằng chứng đánh giá được (client tin được tới đâu) |
| 13 | Trắc nghiệm trong bài | IMPLEMENTED (client) | Đáp án nằm trong `content_json` và `public/static/courses` | Không dùng cho chẩn đoán |
| 14 | Bài chẩn đoán đầu vào (pre-test) | ABSENT | Không có route/service | T-10 → T-11 |
| 15 | Hậu kiểm (post-test) | PARTIAL | Backend có; `post-test-bank.json` 516 câu kèm đáp án trong repo PUBLIC | Quyết định #106 điểm 6, mâu thuẫn D-01 |
| 16 | Bài kiểm tra cuối phần | IMPLEMENTED | `module-test.spec.ts`; kho chia đôi với hậu kiểm | — |
| 17 | Cúp / thành tích | PARTIAL | Engine có, danh mục rỗng, không seed | T-15 (#111) |
| 18 | Gia sư AI | PARTIAL | Chatbot bật bằng `GEMINI_API_KEY` (mặc định rỗng); prompt chung, không Socratic; chỉ trang java/htmlcss; trần ngày giữ trong bộ nhớ | Tắt trong chẩn đoán; Socratic là P2 |
| 19 | Nhật ký học (learning events) | IMPLEMENTED | `src/learning-events/**`, 15 `kind` đóng (ProgSnap2), cổng đồng ý server; `truy-van.sql` (a)–(n) | Không dashboard; hạn 90 ngày chưa có job xoá |
| 20 | Đồng ý dữ liệu | PARTIAL | Đồng ý ghi nhật ký có phiên bản + hạn 90 ngày | Đồng ý theo từng mục đích (nghiên cứu/liên hệ/AI) chưa có: T-13 |
| 21 | Báo cáo funnel/D7 | PARTIAL | `scripts/pheu-tien-do.ts`, `scripts/giu-chan.ts` (CHỈ ĐỌC, chưa chạy dữ liệu thật) | T-12 (#107 chồng một phần) |
| 22 | Báo cáo cho giảng viên | PLANNED | — | P3 |
| 23 | Quán Mây | PROTOTYPE | Trang tĩnh `public/quan-may`, localStorage; `check-quan-may-solo.mjs` | Chọn gói theo khảo sát: T-09 (#110) |
| 24 | Đấu trường (Arena) | IMPLEMENTED (backend) | `src/arena*`, 3 migration; online cần runner | Không ưu tiên trong pilot |
| 25 | Mini project | PROTOTYPE | 1 dự án, localStorage; `du-an.spec.ts` không nằm trong CI | — |
| 26 | Health / quan sát | PARTIAL | `/health`, `/health/ready`; frontend có `<meta name="pe-build">`; backend KHÔNG lộ SHA; không cảnh báo tự động | T-06; T-04 (PR #138) đã có lệnh smoke |
| 27 | Sao lưu / khôi phục | PARTIAL | `docs/PHAT-HANH.md`: PITR chưa xác nhận, chưa diễn tập (#26). Neon Free giữ 6 giờ lịch sử | T-05 |
| 28 | CI/CD, toàn vẹn DB | PARTIAL | `ci.yml` chạy trên `main`/PR, không CD; `check-db-invariants.ts` chưa chạy trên DB thật, không có trong CI; không IaC | T-05/T-06 |

Phụ: rate limit (login 20/60s, register 10/60s, upgrade 10/60s, khách 120/giờ, IP 1000/giờ · 10000/ngày; khoá đăng nhập
5 lần/15 phút giữ trong bộ nhớ; `THROTTLE_DISABLED` bị từ chối ở production) — đọc mã, chưa diễn tập NAT chung (T-05/T-06).
Giấy phép: `package.json` ghi `UNLICENSED`, không có tệp LICENSE (T-16).

## 2. Backlog theo ưu tiên

Không xoá P2/P3; chúng chờ sau pilot.

| Ưu tiên | Việc | Thẻ / issue |
|---|---|---|
| **P0** | Đóng băng + sao lưu máy làm việc | T-01 (#19) |
| P0 | Chính sách EOL | T-02 — xong trên nhánh, chờ review |
| P0 | Cách ly phiên + đồng ý (PE-001/003) | T-03 |
| P0 | Smoke production chỉ đọc | T-04 — PR #138; đủ khi T-06 có SHA backend |
| P0 | Staging, sao lưu/khôi phục, NAT trường | T-05 (#26 chồng phần quay lui) |
| P0 | SHA build ở `/health` + proxy/throttle | T-06 (#134 đã merge, liên quan) |
| P0 | Hợp đồng khảo sát + sửa API | T-07 (GT#14, #108) |
| P0 | Giao diện khảo sát | T-08 (#109) |
| P0 | Đề + quy tắc chấm chẩn đoán (người) | T-10 |
| P0 | API chẩn đoán | T-11 — chặn bởi T-10 + hợp đồng của Kiên |
| P0 | Báo cáo funnel/D7 chỉ đọc | T-12 (#148; #107 chồng phần, Q-12) |
| P0 | Đồng ý theo mục đích, server thi hành | T-13 (a: backend Kiên, b: UI Trí Thành) |
| P0 | Kiểm kê IP/phụ thuộc (bản nháp riêng) | T-16 |
| **P1** | Quán Mây chọn gói theo khảo sát | T-09 (#110) |
| P1 | Góc học lịch | T-14 (#113) |
| P1 | Cúp seed dry-run | T-15 (#111) |
| **P2** | Gia sư AI Socratic; chạy hậu kiểm trên máy chấm; e2e `du-an`/`lo-trinh`/`arena` vào CI; job xoá nhật ký 90 ngày | — |
| **P3** | Báo cáo giảng viên; IaC; Arena/Playground mới; PostHog (#69, giữ) | — |

Thứ tự ưu tiên của chủ dự án (20/12): **T-11, T-12, T-13 trước** mọi việc thêm cho Quán Mây, Arena, Playground.
