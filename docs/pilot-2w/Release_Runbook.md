# Release Runbook — đi tới

Quay lui khi phát hành lỗi: [../PHAT-HANH.md](../PHAT-HANH.md). Tệp này chỉ viết chiều đi tới, không chép lại phần đó.

Merge vào `main` = lên production (Vercel dựng thẳng từ main). Chỉ người được uỷ quyền merge. Agent không merge,
không migrate, không nạp dữ liệu production.

## 1. Trước khi merge

1. PR có đủ 7 check xanh; không check nào bị bỏ qua hay nới để xanh.
2. Có migration? Người vận hành chạy `npm run migrate:deploy` lên DB production TRƯỚC khi bản cần nó lên (migration chỉ THÊM).
3. Có nội dung bài đổi? `node scripts/check-da-nap.mjs`; nạp bằng `update-lesson-content.ts` (không dùng seed).
4. Sao lưu: Neon Free chỉ giữ 6 giờ lịch sử. Trước một bản lớn, người vận hành chạy `pg_dump` ra nơi riêng tư
   (không vào repo, không vào máy chạy agent).
5. Ghi SHA sẽ phát hành.

## 2. Sau khi merge (trong 15 phút)

Lệnh `scripts/smoke-prod.mjs` đến từ PR #138; tham số và mã thoát dưới đây theo thiết kế T-04, đối chiếu lại với bản đã merge.

```bash
git fetch origin main
node scripts/smoke-prod.mjs                 # mặc định --sha = origin/main
node scripts/smoke-prod.mjs --json          # bản máy đọc, dán vào issue/PR làm bằng chứng
node scripts/check-da-deploy.mjs            # đối chiếu thêm
```

| Mã thoát | Nghĩa | Làm gì |
|---|---|---|
| 0 | Frontend đúng SHA, `/health` DB up, `/health/ready` 200 | Ghi bằng chứng, xong |
| 1 | SHA lệch / DB down / 5xx / ready ≠ 200 / hết giờ | Chờ 2–3 phút (Vercel dựng, Render đánh thức ~1 phút) rồi chạy lại MỘT lần; vẫn 1 → PHAT-HANH.md mục 0 |
| 2 | Không đo được (mạng, thiếu thẻ `pe-build`, không biết SHA) | Sửa chỗ đứng đo, không coi là đạt |

Lệnh chỉ GET `/`, `/health`, `/health/ready`. Không mở trang bài học (tạo tài khoản khách), không gọi `/api`, không chạy tải.
Tới khi T-06 xong, dòng backend in "chưa biết — chờ T-06": phải xác nhận backend bằng tay trên dashboard Render.

## 3. Trước buổi pilot

1. Đánh thức backend 5–10 phút trước giờ (mở `/health`).
2. Chạy lại smoke (mục 2).
3. Người trực có quyền: dừng nhận người mới, quay lui bản Vercel/Render.
4. Kênh báo lỗi cho người học đã thông báo.

## 4. Ghi lại

Mỗi lần phát hành: SHA, giờ (giờ Việt Nam), người merge, đầu ra `--json` của smoke, migration/nạp nội dung nếu có.
Ghi vào PR đã merge hoặc issue phát hành; không ghi khoá, URL DB hay dữ liệu người học.
