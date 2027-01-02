# Quay lại bản cũ khi phát hành lỗi

Dành cho: ai trong nhóm cũng làm theo được khi bản mới hỏng (issue #26).

> **Còn BA chỗ chưa xác nhận**, đánh dấu **[CẦN XÁC NHẬN]**: chúng nằm trong trang quản trị
> Vercel/Render/Neon mà repo không chứa. Mọi chỗ khác đã đối chiếu với `main` ngày 16/12/2026.
> **Chưa diễn tập khôi phục lần nào** — bảng ở §6 còn trống.

## 0. Quyết định trong 2 phút

| Triệu chứng sau khi lên bản mới | Làm gì |
|---|---|
| Giao diện hỏng, API vẫn ổn | §1 — quay lại bản giao diện ở Vercel |
| API trả 5xx hoặc không khởi động | §2 — quay lại bản API ở Render |
| Hỏng sau khi đã áp migration | §2 trước. **Không** hoàn tác migration (§3) |
| `/health/ready` trả 503 `db: down` hoặc không trả lời | §4 — đây thường là DB hoặc cấu hình, KHÔNG phải mã; quay lại mã chưa chắc giúp |
| Dữ liệu bị xoá hoặc sai | §5 — khôi phục DB. Chậm, rủi ro; hỏi chủ dự án trước |

Quay lại **mã** thì rẻ và hoàn tác được; quay lại **dữ liệu** thì mất mọi thứ ghi sau thời điểm đó.
Luôn thử quay lại mã trước.

## 1. Giao diện (Vercel)

- `main` là production: Vercel dựng thẳng từ `main`.
- `main` có ruleset: bắt buộc qua PR và 7 kiểm tra phải xanh (`backend`, `frontend`, `e2e`, `thay-doi`,
  `giao-trinh`, `giao-trinh-da`, `hinh-ly-thuyet`). Số lượt duyệt bắt buộc là **0** — tức người mở PR
  tự gộp được khi CI xanh, và gộp xong là lên production. CI xanh không có nghĩa là đã có ai xem.
- Quay lại: Vercel → dự án → **Deployments** → chọn bản Production tốt gần nhất →
  **⋯ → Promote to Production** (hoặc **Instant Rollback**). Không cần dựng lại.
  **[CẦN XÁC NHẬN]** gói hiện dùng cho phép quay về những bản nào (gói miễn phí thường chỉ về bản liền trước).
- Quay lại trên Vercel **không** đổi gì ở git: lần gộp kế tiếp sẽ lên lại đúng bản lỗi nếu chưa
  sửa `main`. Dập lửa xong thì làm §7.
- Deploy thật và nạp DB chỉ **team Production** làm (CONTRIBUTING.md).

## 2. API (Render)

- Quay lại: Render → service backend → **Deploys** → bản thành công gần nhất → **Rollback**.
  **[CẦN XÁC NHẬN]** nút này có ở gói đang dùng, và Render có tự deploy từ `main` hay không. Nếu có,
  tạm tắt auto-deploy trong lúc quay lại, kẻo lần gộp kế ghi đè.
- Kiểm sau khi quay lại: `GET /health` phải 200 (máy chủ sống) và `GET /health/ready` phải 200 `db: up`
  (chạm DB). Hai route này khác nhau, xem §4.
- Biến môi trường là cấu hình RIÊNG, không quay theo bản deploy. Lỗi do đổi biến
  (`JWT_REFRESH_EXPIRES`, `DB_*`, `THROTTLE_*`…) thì đặt lại biến cũ, đừng chỉ rollback.

## 3. Migration: vì sao thường KHÔNG cần hoàn tác

Luật repo: migration chỉ THÊM (bảng, cột nullable/có default, chỉ mục). Đã kiểm 16/12/2026: trên `main`
không migration nào `DROP` bảng/cột hay đổi kiểu; các `DROP INDEX` chỉ có trong chú thích hoàn tác.
Nên mã **cũ** chạy được trên schema **mới**, và quay lại bản API là đủ.

- Chiều ngược lại mới nguy hiểm: mã **mới** trên schema **cũ** (chưa áp migration) có thể lỗi. Ví dụ
  PR "XP theo ngày bằng upsert" cần `uq_daily_xp_user_date` có sẵn, nếu thiếu thì mọi lần hoàn thành
  bài đều lỗi. Vì vậy thứ tự là: kiểm bất biến → **áp migration** → deploy mã.
- Hoàn tác từng migration: đầu mỗi `migration.sql` ghi sẵn cách (thường là `DROP INDEX IF EXISTS …`).
  Dùng khi chỉ mục gây hại, không dùng để "quay lại bản cũ".
- Không `DROP` bảng/cột do migration thêm trên DB đã có người học: ví dụ bảng lịch sử khi học lại khoá
  là bằng chứng chặn cộng thưởng lần hai.
- Sau mọi lần sửa DB: `npx ts-node scripts/check-db-invariants.ts` (chỉ đọc, thoát mã 1 nếu trượt).

## 4. `/health/ready` báo DB down

- `/health` chỉ nói tiến trình còn sống. `/health/ready` chạy `SELECT 1`, nên 503 `db: down` nghĩa là
  API **không nói chuyện được với DB**. Mã mới có thể vô can: đã chạy bản `main` cục bộ với DB tốt
  thì ra 200, còn sai mật khẩu, sai tên role hay sai host đều ra đúng 503 `db: down` trong ~0,2 giây.
  Từ bên ngoài **không phân biệt được** ba nguyên nhân đó.
- **Dòng log "Health check DB thất bại" nêu lý do** (`name`, `code`, `cause` của lỗi, từ #134; trước đó dòng này
  để trống vì lỗi của adapter Neon có `message` rỗng). Đọc dòng đó trước; chưa rõ thì tìm trong log Render các dòng
  lỗi của yêu cầu thật, hoặc thử nối tay (bước 3).
- Làm theo thứ tự:
  1. Neon Console: dự án/branch còn hoạt động không (có thể bị tạm dừng, hết hạn mức, hoặc bị xoá).
  2. Render → Environment: `DATABASE_URL` còn đúng host (có `-pooler`) và mật khẩu role còn khớp không.
     Ai vừa đổi mật khẩu hoặc xoay khoá thì đây là nghi phạm số một.
  3. Từ máy có quyền, nối thử bằng đúng chuỗi đó. Không nối được thì lỗi nằm ở Neon hoặc chuỗi kết nối,
     không phải ở mã.
  4. Chỉ khi 1–3 đều ổn mới quay lại bản API (§2).
- Khi DB tạm trục trặc, API trả 503 kèm `Retry-After`; ba loại lỗi (`pool-timeout`, `connection-dropped`,
  `unreachable`) tách ở `src/common/db-errors.ts`. Lúc không trả lời hẳn (timeout) thì thường là service
  đang khởi động lại hoặc quá tải, không phải lỗi DB đơn thuần.
- Thông báo cho học viên: cả lớp mở bài cùng lúc cũng cho 503 tạm thời; đừng nhầm với DB chết.

## 5. Dữ liệu (Neon, Singapore)

- **Sao lưu theo thời điểm (PITR): chưa xác nhận.** **[CẦN XÁC NHẬN]** chủ dự án mở Neon Console →
  Settings → Storage rồi ghi vào đây: PITR có bật không và cửa sổ lịch sử là bao nhiêu (phụ thuộc gói).
- Cách khôi phục an toàn, không đè DB thật: Neon Console → **Branches → Create branch** từ production tại
  một thời điểm → so `SELECT count(*)` các bảng chính với hiện tại → nếu đúng bản cần, trỏ
  `DATABASE_URL`/`DIRECT_URL` của API sang branch đó, hoặc chép riêng phần dữ liệu cần về.
  **Không "restore" đè lên branch production** khi chưa sao lưu bản hiện tại: mọi thứ ghi sau thời điểm
  khôi phục sẽ mất.
- **Sao lưu hằng đêm (#141):** lịch chạy ở repo riêng tư `tai-lieu` (workflow `sao-luu-db.yml`), để bản sao lưu không
  nằm ở repo công khai. Nó lấy `scripts/sao-luu/sao-luu.sh` của repo này ở một commit ghim sẵn: đổi script thì phải
  cập nhật commit ghim bên đó. Mặc định TẮT tới khi người có quyền thêm secret và bật biến `SAO_LUU_BAT`. Khôi phục:
  `scripts/sao-luu/khoi-phuc-thu.sh` (chỉ vào DB trống). Runbook: `tai-lieu`, `van-hanh/sao-luu-db.md`.
- Trước mọi thay đổi lớn: tạo branch sao lưu của Neon từ production và xuất hàng sắp sửa ra `backups/`
  (git bỏ qua thư mục này; **không commit**, repo công khai và file chứa dữ liệu người dùng).
- `DIRECT_URL` của `prisma migrate` phải là host KHÔNG có `-pooler`, không thì có thể treo vì khoá advisory.

## 6. Diễn tập (chưa làm)

Diễn tập trên một Neon branch con, **không** trên DB thật, rồi ghi vào bảng:

| Ngày | Người làm | Bước đã chạy | Kết quả |
|---|---|---|---|
| _chưa làm_ | | | |

## 7. Sau khi dập lửa

1. `git revert <commit lỗi>` rồi mở PR, để CI xanh mới gộp. Không `reset --force` trên `main`.
2. Ghi vào issue: giờ phát hiện, giờ quay lại, bản nào, vì sao hỏng.
3. Có đụng migration: chạy `check-db-invariants.ts`.
4. Bật lại auto-deploy ở Render nếu đã tắt ở §2.

## 8. Còn thiếu để đóng issue #26

- [ ] Chủ dự án cấp quyền xem Vercel, Render, Neon (hoặc điền hộ) cho ba mục **[CẦN XÁC NHẬN]**.
- [ ] Ghi số giờ/ngày giữ sao lưu thật vào §5.
- [ ] Diễn tập khôi phục và ghi vào §6.

## 9. Giám sát tự động (issue #25)

`.github/workflows/giam-sat.yml` chạy `scripts/giam-sat.mjs` khoảng 15 phút một lần, chỉ sau khi tệp có mặt trên `main`.
Mỗi lượt gọi đúng hai địa chỉ công khai: trang chủ và `/health` của API. Không đăng nhập, không gửi dữ liệu người dùng.

- **Hỏng** là: không trả HTTP 200, quá 45 giây, không kết nối được, hoặc `/health` báo `db` khác `up`. Hỏng lượt đầu thì chờ 60 giây
  rồi thử lại, nên máy chủ vừa ngủ dậy không bị báo.
- Hỏng cả hai lượt thì mở **một** issue "Production không trả lời (giám sát tự động)" và gán `PCBoiz`. Các lượt sau sửa chính
  issue đó, không bình luận thêm. Trả lời lại thì ghi khoảng thời gian hỏng rồi tự đóng.
- Chạy tay: tab Actions → "Giám sát production" → Run workflow. Ở máy mình: `node scripts/giam-sat.mjs`, không có token nên chỉ in
  kết quả, không mở issue.
- **Giới hạn:** lịch của GitHub có thể trễ khi họ đông việc, và tự tắt nếu repo công khai 60 ngày không có hoạt động. Hỏng rồi sống
  lại giữa hai lượt thì không thấy.
- **Chi phí cần để ý:** `/health` chạy một câu `SELECT 1`, nên mỗi lượt có thể đánh thức DB của Neon. Xem số giờ tính toán ở Neon Console sau
  vài ngày; tốn quá thì giãn lịch. Việc gọi đều cũng có thể giữ máy chủ Render không ngủ, đừng coi đó là tính năng khi chưa đọc
  điều khoản của gói đang dùng.
