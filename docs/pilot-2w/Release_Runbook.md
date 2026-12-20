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

Lệnh `scripts/smoke-prod.mjs` đến từ PR #138 (đối chiếu với bản đó ngày 20/12/2026). Mỗi lần chạy là 5 GET.
Phải truyền `--sha`: không truyền thì dòng SHA frontend in "CHƯA ĐO" mà vẫn thoát 0. Chạy sau proxy thì đặt `NODE_USE_ENV_PROXY=1`
(fetch của Node không tự đọc `HTTPS_PROXY`).

```bash
git fetch origin main
SHA=$(git rev-parse origin/main)
node scripts/smoke-prod.mjs --sha "$SHA"
node scripts/smoke-prod.mjs --sha "$SHA" --json   # bản máy đọc, dán vào issue/PR làm bằng chứng
node scripts/check-da-deploy.mjs                    # đối chiếu thêm
```

| Mã thoát | Nghĩa | Làm gì |
|---|---|---|
| 0 | Frontend đúng SHA, `/health` DB up, `/health/ready` 200, không lộ thông tin | Ghi bằng chứng, xong |
| 1 | SHA lệch, DB down, 5xx, ready ≠ 200, hết giờ, lỗi mạng, thiếu thẻ `pe-build` hoặc `pe-build="dev"`, lộ thông tin (`x-powered-by`, stack trace, `/health` có trường lạ) | Đọc lỗi in nguyên văn: lỗi mạng của máy đo thì sửa chỗ đứng đo. Lỗi production thì chờ 2–3 phút (Vercel dựng, Render đánh thức ~1 phút) và chạy lại MỘT lần; vẫn 1 → PHAT-HANH.md mục 0 |
| 2 | Tham số sai | Sửa lệnh |

Lệnh chỉ GET, không mở trang bài học (tạo tài khoản khách), không gọi `/api`, không chạy tải.
Tới khi T-06 xong, dòng backend in "CHƯA ĐO … (chờ T-06)": xác nhận backend bằng tay trên dashboard Render. Khi T-06 xong, thêm
`--doi-backend-sha` để dòng đó đỏ nếu thiếu hoặc lệch SHA.

## 3. Trước buổi pilot

1. Đánh thức backend 5–10 phút trước giờ (mở `/health`).
2. Chạy lại smoke (mục 2).
3. Người trực có quyền: dừng nhận người mới, quay lui bản Vercel/Render.
4. Kênh báo lỗi cho người học đã thông báo.

## 4. Ghi lại

Mỗi lần phát hành: SHA, giờ (giờ Việt Nam), người merge, đầu ra `--json` của smoke, migration/nạp nội dung nếu có.
Ghi vào PR đã merge hoặc issue phát hành; không ghi khoá, URL DB hay dữ liệu người học.
