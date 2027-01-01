# Rà hạ tầng và đo tải cho pilot 2 tuần

Ngày đo: 20/12/2026, trên `main` @ `6ef8c74` (mã `src/` giống hệt `fad23c8`). Người cần duyệt: **Kiên** (rate limit, proxy, quyết định GO/NO-GO kỹ thuật)
và **Nhân** (DB, staging, sao lưu). Liên quan: #141 (T-05), #142 (T-06), #26 (`docs/PHAT-HANH.md`).

> **Đây là số đo trên môi trường cô lập, KHÔNG phải sức chịu đã xác nhận của production.** Không request nào gửi tới
> production, Neon hay Render. Máy đo khác Render ở CPU, RAM và vị trí mạng; xem §4 trước khi dùng con số.

## 1. Kết luận ngắn

| # | Phát hiện | Mức | Bằng chứng | Ai quyết |
|---|---|---|---|---|
| 1 | **Cả lớp sau một NAT bị chặn ở cửa vào.** Đăng ký từ trình duyệt chưa có phiên: 10/phút/IP. Đăng nhập: 20/phút/IP. Đo: 40 người đăng ký trong 60 s → **30 nhận 429**; 40 người đăng nhập trong 30 s → **20 nhận 429**. | P0 | §3 lượt A40 và "đăng nhập 40" | Kiên |
| 2 | Không rõ `TRUST_PROXY_HOPS` trên Render. Nếu là 0, MỌI người dùng chưa đăng nhập trên Internet chung một bucket IP (IP của proxy Render), tức hạn 20 đăng nhập/phút là của cả hệ thống. Nếu đặt số hop sai lớn hơn thực tế, header giả qua mặt được rate limit. | P0 | `src/api-gateway/api-gateway.setup.ts:50`; Render không công bố số hop | Kiên (T-06) |
| 3 | Khi ngưỡng được nới, app không lỗi ở 10/40/100 người: **100% request thành công** ở mọi lượt. Nút thắt đầu tiên là **pool DB 50 kết nối**: 100 người dồn trong 5 s làm p95 tăng ~2,4 lần, không lỗi. | Thông tin | §3 lượt B, C, D | — |
| 4 | RAM tiến trình API lên **414 MB** khi 100 người dồn trong 5 s với DB ở xa. Render Free/Starter chỉ có 512 MB. | P1, chưa xác nhận trên Render | §3 lượt D | Kiên |
| 5 | Cold start: Render Free ngủ sau 15 phút, dậy ~60 s; Neon Free ngủ sau 5 phút. Buổi học đầu tiên sẽ chờ nếu không làm ấm trước. | P0 vận hành | `pilot-research` (hosting_limits) | Sơn đã chốt ping miễn phí; Kiên duyệt `lam-am.yml` |
| 6 | Neon Free chỉ giữ **6 giờ** lịch sử. Chưa có `pg_dump` hằng ngày, chưa diễn tập khôi phục lần nào (`docs/PHAT-HANH.md` §6 trống). | P0 | `docs/PHAT-HANH.md` §5–6 | Nhân (T-05) |
| 7 | Backend chưa báo đang chạy commit nào (`/health` không có SHA); frontend thì có `<meta name="pe-build">`. | P1 | `src/health/health.controller.ts` | Kiên (T-06) |
| 8 | Tài liệu ghi ba vùng khác nhau cho cùng hạ tầng: Neon "us-east-2" (`prisma.service.ts:32`), Neon "Singapore" (`PHAT-HANH.md` §5), Render "Oregon" (`cors.middleware.ts:36`). Khoảng cách Render↔Neon quyết định độ trễ mọi request (§3 lượt D). | P1 | ba tệp vừa nêu | Kiên + chủ dự án đọc bảng điều khiển |

## 2. Rà từng hạng mục trong code (đọc, không đổi gì)

- **Rate limit** (`src/common/guards/throttler/custom-throttler.guard.ts`): đã đăng nhập thì đếm theo `user:<id>`, chưa đăng nhập theo
  IP. Đúng hướng cho NAT, nhưng ba route trước khi có phiên vẫn theo IP: `POST /auth/login` 20/60 s, `POST /auth/register`
  10/60 s, `POST /auth/guest` 120/giờ. Frontend gọi `/auth/register` khi trình duyệt CHƯA có phiên khách, và
  `/api/auth/upgrade` (đếm theo user) khi đã có (`frontend/src/lib/auth-session.ts:212`). Pilot cho đăng ký ngay đầu buổi
  nên phần lớn đi đường `/auth/register`.
- **Chống dò mật khẩu theo tài khoản** đã có: 5 lần sai / 15 phút (`src/auth/login-attempt-limiter.ts`). Nhờ đó nới hạn IP
  của đăng nhập không mở cửa cho đoán mật khẩu một email cụ thể.
- **Bộ đếm rate limit và khoá đăng nhập nằm trong bộ nhớ một tiến trình.** Render restart là mất bộ đếm; chạy 2 bản là
  ngưỡng nhân đôi. Với 1 bản trên Render thì chấp nhận được.
- **Pool DB** (`src/prisma/prisma.service.ts`): `DB_POOL_MAX` mặc định 50, timeout kết nối 30 s (chịu được Neon thức dậy),
  idle 30 s. Neon pooler cho 10 000 kết nối phía client nên 50 không phải giới hạn phía Neon.
- **Lỗi DB tạm thời** (`src/common/db-errors.ts`): 503 có `Retry-After`, GET đọc lại một lần khi socket bị cắt. Đã có.
- **Vách ngăn hoàn thành bài**: tối đa 25 transaction song song (`COMPLETE_LESSON_MAX_CONCURRENT`). Trong các lượt đo,
  bước hoàn thành bài chậm nhất (p50 0,8 s ở DB gần) nhưng không lần nào trả 503.
- **Health**: `/health` luôn 200 cho Render, `/health/ready` 503 khi DB không với tới (`src/health/health.controller.ts`).
  Chưa có giám sát ngoài nào gọi `/health/ready` (chưa thấy cấu hình trong repo).
- **Rollback**: `docs/PHAT-HANH.md` đã có quy trình; còn 3 mục **[CẦN XÁC NHẬN]** ở Vercel/Render/Neon và chưa diễn tập.
- **Tách môi trường**: chưa có staging (T-05). Bộ đo trong PR này dựng được một bản cô lập hoàn toàn trên máy, xem §5.

## 3. Số đo

Môi trường: container Linux 4 nhân, 16 GB RAM; Postgres 16 cục bộ; API là bản build `main` (`node dist/main.js`, `NODE_ENV=development`,
`UV_THREADPOOL_SIZE=4`, `DB_POOL_MAX` mặc định 50). Driver Neon đi qua một proxy WebSocket cục bộ có **trễ nhân tạo** để giả
khoảng cách app↔DB: 35 ms mỗi chiều (RTT ~70 ms, như Oregon↔Ohio) hoặc 85 ms mỗi chiều (RTT ~170 ms, như hai bờ Thái Bình Dương).
Mọi request đến từ **một IP** (127.0.0.1), đúng như phòng lab sau NAT. Rate limit **bật** trừ khi ghi khác.

Mỗi người học đi: đăng ký → xem khoá → ghi danh → mở 3 bài → hoàn thành bài 1 → tổng quan Góc học → đăng nhập lại
→ đọc tiến độ bằng phiên mới (giả lập quay lại từ máy khác). "Trọn hành trình" = đi hết 8 bước với mã 200.

| Lượt | Người | Đến trong | Ngưỡng | RTT DB | Thành công | Trọn hành trình | p50 / p95 mở bài | p50 / p95 hoàn thành bài | Kết nối DB tối đa | RAM API tối đa |
|---|---|---|---|---|---|---|---|---|---|---|
| A10 | 10 | 60 s | mặc định | 70 ms | 100% | 10/10 | 151 / 153 ms | 812 / 819 ms | 15 | — |
| **A40** | 40 | 60 s | mặc định | 70 ms | **76,9%** | **10/40** (30 đăng ký nhận 429) | 150 / 153 ms | 805 / 886 ms | 17 | — |
| B10 | 10 | 60 s | nới* | 70 ms | 100% | 10/10 | 151 / 158 ms | 812 / 888 ms | 15 | 232 MB |
| B40 | 40 | 60 s | nới* | 70 ms | 100% | 40/40 | 149 / 152 ms | 804 / 811 ms | 16 | 253 MB |
| B100 | 100 | 60 s | nới* | 70 ms | 100% | 100/100 | 148 / 151 ms | 800 / 805 ms | 20 | 263 MB |
| C40 | 40 | 5 s | nới* | 70 ms | 100% | 40/40 | 150 / 157 ms | 806 / 896 ms | **51** | 266 MB |
| C100 | 100 | 5 s | nới* | 70 ms | 100% | 100/100 | 371 / 487 ms | 1 019 / 1 144 ms | **51** | 342 MB |
| D100 | 100 | 5 s | nới* | 170 ms | 100% | 100/100 | 1 351 / 2 027 ms | 2 948 / 3 563 ms | **51** | **414 MB** |

\* nới = `THROTTLE_REGISTER_LIMIT=1000`, `THROTTLE_LOGIN_LIMIT=1000` (cùng TTL 60 s). Mọi ngưỡng khác giữ mặc định.

Thêm một lượt riêng với ngưỡng **mặc định**: 40 tài khoản đã có đăng nhập rải trong 30 s từ cùng IP → **20 × 200, 20 × 429**.

Đọc bảng:
- Ở ngưỡng mặc định, lỗi không đến từ máy chủ yếu mà đến từ rate limit theo IP (A40, lượt đăng nhập 40).
- 51 kết nối = pool 50 + 1 kết nối của bộ lấy mẫu: pool đã đầy ở mọi lượt dồn trong 5 s. Request xếp hàng chờ pool
  (p95 mở bài 153 → 487 ms ở C100), chưa lỗi. Khi DB xa hơn (D100), mỗi truy vấn giữ kết nối lâu hơn nên hàng chờ dài ra:
  p95 hoàn thành bài 3,6 s.
- CPU tiến trình API tối đa 31% một nhân. Đăng ký/đăng nhập dùng scrypt (tốn CPU); Render ghi gói Free/Starter "dưới 1 CPU",
  nên trên Render đăng nhập dồn cục sẽ chậm hơn ở đây. **Chưa đo trên Render.**

Dữ liệu thô (JSON từng lượt) giữ ở máy đo, không commit vì không có giá trị lâu dài; chạy lại bằng §5 ra số tương đương.

## 4. Những gì số đo này KHÔNG nói

- Không nói Render chịu được bao nhiêu: CPU, RAM, mạng và cold start của Render không có ở đây.
- Trễ DB là giả lập bằng một hằng số; Neon thật có thêm thời gian thức dậy, thời gian xếp hàng ở pooler và biến thiên mạng.
- Không đo frontend (Vercel), Pyodide tải về máy người học, hay Wi-Fi phòng lab.
- Hành trình là kịch bản API, không phải trình duyệt: không có `/auth/refresh`, sự kiện học (`/api/events`), quiz.
- DB đo có 179 bài và vài trăm tài khoản thử; production có nhiều dữ liệu hơn.

## 5. Chạy lại trên máy khác (cô lập, không chạm production)

Tệp ở `scripts/loadtest-local/`. Cần Postgres 16 cục bộ; `ws` và `pg` cài tạm (`npm i --no-save ws pg`), không thêm vào `package.json`.

```bash
createdb pe_lt
DATABASE_URL=postgresql://postgres@127.0.0.1:5432/pe_lt DIRECT_URL=$DATABASE_URL npx prisma migrate deploy
node scripts/loadtest-local/seed.js                 # 1 giảng viên + khoá python_advanced 179 bài
DELAY_MS=35 node scripts/loadtest-local/wsproxy.js &  # driver Neon -> Postgres cục bộ, trễ 35 ms mỗi chiều
npm run build
NODE_OPTIONS="-r ./scripts/loadtest-local/preload.js" DATABASE_URL=... JWT_ACCESS_SECRET=... \
  node scripts/with-env.js node dist/main.js &
node scripts/loadtest-local/journey.js --users 40 --ramp 60 --tag A40
```

`journey.js` từ chối chạy khi `--base` trỏ tới tên miền production. `seed.js` từ chối DB của Neon. Hạn rate limit là theo cửa sổ
60 s: chờ một phút giữa hai lượt ở ngưỡng mặc định, nếu không lượt sau sẽ ăn phần quota lượt trước để lại.

Trên staging (#141) dùng cùng `journey.js` với `--base <URL staging>`, sau khi staging có DB riêng (nhánh Neon).

## 6. Đề xuất, chờ duyệt

Không mục nào dưới đây đã làm. Mọi thay đổi biến môi trường trên Render là thay đổi production.

1. **Rate limit cửa vào (Kiên).** Đề xuất cho pilot: đặt `THROTTLE_LOGIN_LIMIT` và `THROTTLE_REGISTER_LIMIT` khoảng **200 / 60 s**
   trên Render (chỉ đổi biến, không đổi mã; khoá 5 lần sai / 15 phút theo tài khoản vẫn chặn dò mật khẩu). Phương án khác:
   (b) đổi mã để đăng nhập đếm theo IP + email, (c) miễn hạn cho IP của phòng lab trong giờ học. (a) rẻ nhất và đảo lại được
   ngay; (b) là cách đúng lâu dài và hợp với T-06.
2. **Đo `TRUST_PROXY_HOPS` thật (Kiên, T-06).** Đọc giá trị trên Render, rồi thử từ ngoài một request có `X-Forwarded-For` giả và
   xem `req.ip` mà app thấy (log tạm trên staging, không trên production). Đừng chốt số hop theo đoán.
3. **Làm ấm Render bằng ping miễn phí (Sơn ĐÃ CHỐT 20/12/2026: không trả Render Starter).** PR này thêm
   `.github/workflows/lam-am.yml`: GitHub Actions gọi `GET /health/ready` mỗi 10 phút từ 06:00 tới 22:00 giờ Việt Nam, kèm
   nút chạy tay để làm ấm ngay trước buổi học. Kiên duyệt; nó chỉ có tác dụng sau khi merge vào `main`, tức merge chính là
   bước bật nó trên production. Đánh đổi:
   - Lịch của GitHub có thể trễ 5–30 phút, nên vẫn có lúc Render ngủ. Người phụ trách buổi học bấm "Run workflow" 5 phút trước giờ.
   - `/health/ready` chạy `SELECT 1`, nên mỗi lượt cũng đánh thức Neon (~5 phút compute). Ước tính ~60 CU-giờ/tháng trên trần
     100 của Neon Free. Thu hẹp khung giờ theo lịch học thật nếu sát trần.
   - Phương án khác cùng giá 0: dịch vụ cron ngoài (cron-job.org, UptimeRobot) gọi đúng URL đó, đúng giờ hơn GitHub nhưng
     cấu hình nằm ngoài repo, không ai review được.
4. **Sao lưu (Nhân, T-05).** `pg_dump` hằng ngày qua kết nối trực tiếp (không `-pooler`) và một lần diễn tập khôi phục trên nhánh
   Neon con, ghi vào `docs/PHAT-HANH.md` §6.
5. **Pool DB (Kiên).** Giữ 50 cho pilot. Chỉ nâng khi số đo trên staging cho thấy chờ pool là nút thắt VÀ Neon còn kết nối
   (0,25 CU có `max_connections` 112).
6. **Xác nhận vùng (Kiên + chủ dự án).** Ghi vùng thật của Render và Neon vào `docs/PHAT-HANH.md`; nếu khác vùng, cân nhắc
   dời một bên trước pilot vì RTT nhân lên ở mọi truy vấn (D100 so với C100).
