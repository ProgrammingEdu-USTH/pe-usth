# Đo hiệu năng trang học (issue #9)

Backend chỉ nhận khi người học có phiên JWT và quyết định MỚI NHẤT của họ ở
`learning_event_consents` là `granted: true` và `version = PHIEN_BAN_WEB_VITALS`
(`src/learning-events/learning-event-consent.ts`). Đây là PHẦN MỞ RỘNG của
đúng một sự đồng ý ghi nhật ký (`PHIEN_BAN_DONG_Y`), không phải một sự đồng ý
riêng — rút quyền ở phiên bản mở rộng là rút CẢ hai.

Phần giao diện xin đồng ý phạm vi mở rộng (issue #10) chưa làm trong PR này.

## Hợp đồng với frontend

`POST /api/events/consent` giữ nguyên `{"granted": true}` cho phạm vi nhật ký
gốc. Muốn thêm đo hiệu năng, hiển thị phạm vi mở rộng trước khi hỏi, ví dụ:

> Chúng tôi muốn đo tốc độ tải trang, độ trễ khi thao tác và mức xê dịch bố
> cục để tìm các trang cần cải thiện. Mỗi số đo gồm loại chỉ số, giá trị, mẫu
> đường dẫn (không phải URL đầy đủ), nhóm thiết bị, loại mạng và thời điểm
> nhận — KHÔNG lưu IP, tài khoản hay nội dung bài. Dữ liệu giữ 90 ngày. Bạn có
> thể từ chối hoặc rút lại bất cứ lúc nào mà vẫn học bình thường.

Sau khi hiển thị cả hai phạm vi, gửi `{"granted": true, "webVitals": true}`
nếu người học đồng ý cả hai — máy chủ ghi `PHIEN_BAN_WEB_VITALS`. Một client
cũ (không gửi `webVitals`) vẫn chỉ ghi được phạm vi gốc, không tự nhận được
quyền đo hiệu năng. Gửi `{"granted": false, "webVitals": true}` để từ chối cả
hai. `GET /api/events/consent` trả `granted`/`shouldAsk` đã GỘP cả hai phiên
bản (ai đã đồng ý v2 vẫn `granted: true` cho nhật ký gốc).

Gửi MỘT chỉ số mỗi lần tới `POST /api/web-vitals` với Bearer JWT và JSON:

```json
{"metric":"LCP","value":2450.5,"pagePath":"/lesson/python_advanced","deviceType":"mobile","networkType":"4g"}
```

- `metric`: `LCP` | `INP` | `TTFB` (mili-giây) | `CLS` (không đơn vị). Giá trị
  hữu hạn, không âm.
- `pagePath`: gửi pathname THỰC (có thể kèm query/fragment — server tự bỏ).
  Server chuẩn hoá về một danh sách hữu hạn (gộp đoạn động, ví dụ
  `/lesson/python_advanced` → `/lesson/:courseId`); trang ngoài danh sách bị
  từ chối. Danh sách đầy đủ: `src/web-vitals/dto/create-web-vital.dto.ts`.
- `deviceType`: `mobile` | `desktop`. `networkType`: `slow-2g` | `2g` | `3g` |
  `4g` | `unknown` (Safari/Firefox không có `navigator.connection`).
- Thành công trả **204**. Dữ liệu sai hình dạng hoặc dư trường → **400**.
  Thiếu phiên → **401**. Thiếu/rút quyền đo hiệu năng → **403**. Vượt
  60 lượt/giờ/tài khoản (mặc định, `THROTTLE_WEB_VITALS_LIMIT`) → **429**.
  Lỗi ghi ở máy chủ → **503**. Không chặn giao diện học để chờ kết quả.

## Kiểm tra và vận hành

```sh
npx ts-node scripts/web-vitals/cleanup.ts                                      # xem trước
npx ts-node scripts/web-vitals/cleanup.ts --apply --expected-host=<host DATABASE_URL>
```

Áp migration `20261219000000_web_vitals` trên branch THỬ trước, theo đúng quy
trình ở AGENTS.md ("Làm một thay đổi DB"). Chỉ áp production sau khi chủ dự án
duyệt — bảng mới có 0 hàng, không có gì để mất nếu hoàn tác (`DROP TABLE`).

**Đổi tên từ `20261217000000_web_vitals` ngày 19/12/2026**: tên cũ trùng với một
migration của một nhánh làm việc khác đã áp sẵn trên Neon branch thử cá nhân,
với một danh sách `page_path` KHÁC (`/profile`, `/practice`, `/onboarding`,
`/lesson/python_advanced` tả nguyên văn) — trùng tên làm `prisma migrate deploy`
từ chối vì checksum lệch. Migration mới thêm một khối `ALTER ... DROP/ADD
CONSTRAINT` để sửa lại CHECK cho DB nào đã có bảng với danh sách cũ đó.

Chạy [p75.sql](p75.sql) để xem p75 theo ngày UTC, trang và chỉ số — dòng
`device = 'all'` tính trên toàn bộ mẫu, các dòng còn lại chia theo thiết bị.
Luôn đọc kèm cột `samples`: p75 trên vài mẫu không nói lên điều gì.

Dọn quá hạn 90 ngày KHÔNG nằm trong `db-jobs.yml` (job đó chưa tồn tại trên
nhánh này) — chạy `cleanup.ts` bằng tay theo lịch riêng cho tới khi có job
dùng chung.
