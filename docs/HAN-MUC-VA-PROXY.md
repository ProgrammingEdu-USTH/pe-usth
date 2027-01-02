# Hạn mức đăng nhập/đăng ký và số hop proxy trên Render

Viết 21/12/2026 cho T-06 (#142). Người quyết các giá trị trên Render: **Kiên**. Tài liệu này KHÔNG đổi gì trên production;
mọi thay đổi biến môi trường trên Render là thay đổi production và làm dịch vụ khởi động lại.

## 1. Vấn đề

Trước khi có phiên, `/auth/login`, `/auth/register` và `/auth/guest` đếm hạn mức **theo IP**. Cả lớp ngồi chung một Wi-Fi thì
chung một IP (NAT), nên chia nhau một hạn mức. Đo ở môi trường cô lập (PR #150, `docs/KIEM-TAI-PILOT.md` §3): ở mức mặc định,
40 người đăng ký trong 60 giây thì **30 người nhận 429**; 40 người đăng nhập trong 30 giây thì **20 người nhận 429**.

Khi đã đăng nhập, mọi route đếm theo tài khoản (`user:<id>`, xem `custom-throttler.guard.ts`), nên NAT không còn là vấn đề.
`/auth/upgrade` (khách lên tài khoản thật) cũng đếm theo tài khoản vì nó cần JWT của khách.

## 2. Các biến (đã có, không cần đổi mã)

Cả bảng đọc thẳng `process.env` lúc nạp class. Joi trong `src/config/env.validation.ts` từ chối khởi động khi giá trị sai
(chuỗi rỗng, chữ, số âm), nên gõ nhầm sẽ thấy ngay ở log deploy chứ không im lặng.

| Biến | Mặc định | Đếm theo | Ghi chú |
|---|---|---|---|
| `THROTTLE_LOGIN_LIMIT` / `_TTL_SECONDS` | 20 / 60 | IP | Dò mật khẩu MỘT tài khoản đã bị chặn riêng: 5 lần sai / 15 phút theo email hoặc SĐT (`login-attempt-limiter.ts`) |
| `THROTTLE_REGISTER_LIMIT` / `_TTL_SECONDS` | 10 / 60 | IP | Mỗi lượt đạt tạo một tài khoản, nên đây là hàng rào chống tạo tài khoản hàng loạt |
| `THROTTLE_GUEST_LIMIT` / `_TTL_SECONDS` | 120 / 3600 | IP | Mỗi trình duyệt gọi một lần |
| `THROTTLE_IP_DAY_LIMIT` | 10000 / ngày | IP, từng route | Trần theo ngày vẫn áp cho login/register dù đã nới mức theo phút |
| `TRUST_PROXY_HOPS` | 0 | — | Xem §3. Chỉ nhận 0–3 |
| `HEALTH_PROXY_PROBE` | (tắt) | — | `true` bật `GET /health/proxy` để đo §3. Đo xong thì xoá |

### Giá trị đề xuất cho buổi học có một lớp chung mạng (chờ Kiên duyệt)

| Biến | Đề xuất | Vì sao |
|---|---|---|
| `THROTTLE_LOGIN_LIMIT` | `50` (TTL giữ 60) | Đủ cho một lớp 40 người, và không vượt xa sức máy chủ (khoảng 45 lượt băm mật khẩu mỗi phút, xem dưới). Khoá 5 lần sai/15 phút theo tài khoản vẫn chặn đoán mật khẩu một người |
| `THROTTLE_REGISTER_LIMIT` | `45` (TTL giữ 60) | Đủ cho 40 người đăng ký đầu buổi. Thấp hơn login vì mỗi lượt tạo một hàng trong `users` |
| `THROTTLE_GUEST_LIMIT` | giữ `120` / giờ | Đủ cho hai lớp trong cùng một giờ |

**Nới hạn mức chỉ bỏ lỗi 429, không làm máy chủ nhanh hơn.** Đăng nhập và đăng ký băm mật khẩu bằng scrypt, mỗi lúc một lượt cho cả
tiến trình (#166, `src/common/security/werkzeug-scrypt-hasher.ts`). Đo ở máy đo cùng hạn mức 0,1 CPU ngày 23/12/2026: khoảng 45 người
đăng nhập cùng một lúc thì người cuối chờ tới mốc 60 giây và nhận 503. Vì vậy:

- Đừng đặt cao hơn nhiều so với 45/phút: hàng chờ là chung cho cả hệ thống, nên chỉ một IP gửi đủ nhanh cũng làm nghẽn đăng nhập của
  mọi người.
- Cho lớp vào thành 2–3 đợt cách nhau khoảng một phút, hoặc tạo tài khoản từ hôm trước.
- Chỉ nới trong buổi học. Quay lại: xoá biến (về mặc định) hoặc đặt lại số cũ, Render tự khởi động lại.
- Đo số hop ở §3 TRƯỚC khi nới: nếu `TRUST_PROXY_HOPS` đang thấp hơn thật thì mọi người chưa đăng nhập vẫn chung một hạn mức.

Vì sao KHÔNG thêm hạn mức "theo IP + tài khoản" cho đăng nhập: khoá theo tài khoản đã có (đếm lần SAI, theo email/SĐT đã chuẩn hoá,
có test ở `auth.be12.spec.ts`). Một tầng đếm cả lượt đúng theo IP + email không chặn thêm kiểu tấn công nào mà khoá kia bỏ sót.
Đăng ký thì chưa có tài khoản để đếm theo, nên chỉ có IP.

## 3. Đo `TRUST_PROXY_HOPS` trên Render

Đặt sai theo hướng nào cũng hỏng, và cả hai hướng đều có test ở `src/api-gateway/trust-proxy.spec.ts`:

- **Thấp hơn thật** (ví dụ 0): `req.ip` là IP proxy của Render, nên MỌI người chưa đăng nhập trên Internet chung một hạn mức. Khi đó
  hạn 20 đăng nhập/phút là của cả hệ thống, không phải của một lớp.
- **Cao hơn thật**: `req.ip` rơi vào phần `X-Forwarded-For` do client tự gửi. Đổi header mỗi lượt là có "IP mới", qua mặt mọi hạn mức
  theo IP. `true` là trường hợp xấu nhất của hướng này, nên mã không nhận `true`.

Render không công bố có bao nhiêu proxy đứng trước ứng dụng. Theo một bài trên cộng đồng Render, Render nối thêm vào
`X-Forwarded-For` mà client gửi chứ không xoá nó, và một người dùng báo `trust proxy = 3` chạy được (chưa kiểm). Vì vậy phải ĐO:

1. Render → service backend → Environment: thêm `HEALTH_PROXY_PROBE=true`. Chờ deploy xong.
2. Từ máy bình thường, KHÔNG tự gửi `X-Forwarded-For`:
   `curl -s https://api.programmingedu.io.vn/health/proxy`
   → đọc `forwardedEntries` = **k**. Mỗi proxy đã ghi đúng một mục, nên số hop cần đặt là k.
3. Đặt `TRUST_PROXY_HOPS=k` (nếu k > 3 thì dừng lại hỏi: Joi từ chối, và có thể Render đổi hạ tầng). Chờ deploy xong.
4. Gọi lại như bước 2 → `trustProxyHops` = k và `ipIsLeftmostForwarded` = **true**.
5. Gửi IP bịa: `curl -s -H 'X-Forwarded-For: 203.0.113.7' https://api.programmingedu.io.vn/health/proxy`
   → `forwardedEntries` = k + 1 và `ipIsLeftmostForwarded` = **false** (IP bịa bị bỏ qua). True ở bước này nghĩa là đặt quá cao: về 0 ngay.
6. Xoá `HEALTH_PROXY_PROBE`. Gọi lại bước 2 phải ra **404**.
7. Ghi k và ngày đo vào issue #142.

Route không trả IP nào, chỉ trả số mục và một cờ đúng/sai. Đo lại khi đổi gói Render, đổi tên miền hoặc đặt CDN phía trước.

SHA bản dựng ở `/health` (phần còn lại của #142) nằm ở PR #153, không ở đây.
