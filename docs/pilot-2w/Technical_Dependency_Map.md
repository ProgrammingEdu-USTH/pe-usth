# Technical Dependency Map — pilot 2 tuần

## 1. Thẻ ↔ owner ↔ issue

Owner ghi theo kế hoạch; tài khoản GitHub do chủ dự án gán (bản này không đoán tên đăng nhập).
"Mới" = chưa có issue, cần tạo đúng một issue.

| Thẻ | Owner | Ưu tiên | Issue | Chặn bởi |
|---|---|---|---|---|
| T-01 đóng băng + sao lưu | Sơn (+ Kiên) | P0 | #19 (liên quan) · mới | — |
| T-02 EOL | Claude Code | P0 | mới | T-01 |
| T-03 PE-001/003 phiên + đồng ý | Kiên | P0 | mới | T-01, T-02 |
| T-04 smoke chỉ đọc | Claude Code | P0 | PR #138 | T-06 (cho SHA backend) |
| T-05 staging, restore, NAT | Nhân (+ Kiên) | P0 | #26 (quay lui) · mới | T-01, T-06 |
| T-06 SHA build + proxy/throttle | Kiên | P0 | #134 (đã merge, liên quan) · mới | T-03 |
| T-07 hợp đồng khảo sát | Nam + Sơn; Kiên chốt DTO | P0 | GT#14, #108 | Bản đồ dữ liệu (Long) |
| T-08 UI khảo sát | Trí Thành | P0 | #109 | T-03, T-07, T-13 |
| T-09 Quán Mây chọn gói | Trí Thành | P1 | #110 | PE-005, T-08 |
| T-10 đề + chấm chẩn đoán | Sơn (người) | P0 | mới (không chứa đề) | Phạm vi, giám sát (kho riêng: Q-10) |
| T-11 API chẩn đoán | Claude Code | P0 | mới | T-10, hợp đồng của Kiên; T-08 để tích hợp |
| T-12 funnel/D7 | Nhân (phối hợp Kiên ở #107) | P0 | #148 · #107 (chồng phần, Q-12) | Định nghĩa chỉ số (Nam), T-11 fixture, T-13 |
| T-13a đồng ý: server | Kiên | P0 | mới | T-03, văn bản Long |
| T-13b đồng ý: UI | Trí Thành | P0 | mới | T-13a |
| T-14 Góc học lịch | owner hiện tại của #113 | P1 | #113 | #132 |
| T-15 cúp dry-run | Nhân | P1 | #111 | Danh mục #105 được duyệt |
| T-16 kiểm kê IP | Claude Code | P0 (nháp) | mới (không đăng nội dung nhạy cảm) | — |

Việc của Nam/Long (giao thức nghiên cứu, văn bản đồng ý, pháp lý, đối tác) chứa dữ liệu không nên public: đề xuất là
mục nháp trên Project, không phải issue trong repo public.

## 2. Đồ thị chặn

```
T-01 ─► T-02 ─► T-03 ─► T-06 ─► T-04 (đủ SHA backend)
                  │        └──► T-05
                  └──► T-13a ─► T-13b ─┐
T-07 ───────────────────────────────────┼─► T-08 ─► T-09
T-10 ─► T-11 ◄── hợp đồng Kiên          │
          └──────────────► T-12 ◄───────┘ (đồng ý + định nghĩa chỉ số)
```

Đường găng tới G2 (27/12): T-01 → T-03 → T-13a → T-08, song song T-10 → T-11.

## 3. Vùng tệp (một vùng, một người viết tại một thời điểm)

| Vùng | Owner khi đang mở | Đường dẫn |
|---|---|---|
| Nền / auth / bảo mật | Kiên | `src/auth/**`, `src/health/**`, `src/common/{filters,guards,middleware}/**`, gateway, `frontend/src/lib/{api,auth-session,log-consent,learning-events,lesson-load}.ts` |
| UI onboarding | Trí Thành | `frontend/src/app/bat-dau/**`, `frontend/src/components/khao-sat/**`, phần `lib/ca-nhan/**` được chia |
| Dịch vụ chẩn đoán | Claude Code (T-11) | tệp MỚI dưới `src/quizzes/**` sau khi Kiên cấp; KHÔNG `module-test.ts`, auth, prisma |
| Đo lường | Nhân | `src/course-admin/giu-chan.ts`, `scripts/giu-chan.ts`, fixture |
| Vận hành | Claude Code | `.gitattributes`, `scripts/smoke-prod.mjs` (PR #138), `docs/pilot-2w/**` |
| Tệp nóng | Kiên giao từng PR | `prisma/**`, package/lockfile, CI/deploy, env validation, AGENTS/LOOP |
