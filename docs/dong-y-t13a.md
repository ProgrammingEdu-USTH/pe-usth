# Đồng ý theo từng mục đích (T-13a): hợp đồng API cho T-13b

Issue #145, phần máy chủ. Mã ở `src/consent/`. **Tắt mặc định**: chưa có văn bản được duyệt thì không ai được coi là
đã đồng ý. Đồng ý ghi nhật ký học (`/api/events/consent`, bảng `learning_event_consents`) là chuyện riêng, giữ nguyên.

## Mục đích

| `purpose` | Bắt buộc để dự pilot | Nội dung (văn bản do người duyệt viết) |
|---|---|---|
| `hoc_can_thiet` | có | dữ liệu cần cho việc học trong pilot |
| `nghien_cuu` | không | nghiên cứu |
| `lien_he` | không | liên hệ lại |
| `ai` | không | dùng AI |

Lời khai đủ 18 tuổi lưu thành hàng `du_18_tuoi`. Không hỏi, không lưu ngày sinh.

## Bật và thứ tự deploy

1. Người có thẩm quyền duyệt migration `20270102000000_purpose_consents`, rồi `npm run migrate:deploy` lên production.
2. Deploy code (chưa đặt biến thì không đổi gì với người học).
3. Khi văn bản đã duyệt: đặt `CONSENT_TEXT_VERSION` là phiên bản của đúng văn bản đó, 1 tới 32 ký tự
   `A-Z a-z 0-9 . _ -` (ví dụ `2027-01-15`). Giá trị khác thì app không khởi động.

Sửa văn bản thì đổi biến: mọi đồng ý cũ hết hiệu lực và phải hỏi lại. Đừng dùng lại một phiên bản đã phát hành cho
văn bản khác.

## Route

Tiền tố `/api`, bắt buộc `Authorization: Bearer <access token>`, `userId` chỉ lấy từ token. Không token hoặc token
không phải của người dùng thật: 401.

### `GET /api/consents`

```json
{
  "version": "2027-01-15",
  "purposes": [
    { "purpose": "hoc_can_thiet", "required": true, "granted": null, "version": null, "decidedAt": null },
    { "purpose": "nghien_cuu", "required": false, "granted": null, "version": null, "decidedAt": null },
    { "purpose": "lien_he", "required": false, "granted": null, "version": null, "decidedAt": null },
    { "purpose": "ai", "required": false, "granted": null, "version": null, "decidedAt": null }
  ],
  "adultConfirmed": false,
  "needsDecision": true
}
```

- `version` ở gốc là phiên bản đang hiện hành, gửi lại nguyên văn khi `POST`.
- `granted`: `true`, `false`, hoặc `null`. `null` là chưa trả lời **ở phiên bản hiện hành**.
- `version`, `decidedAt` trong từng mục là của lần quyết định gần nhất, có thể là bản cũ (khi đó `granted` là `null`).
- `needsDecision`: còn mục nào (kể cả lời khai tuổi) chưa trả lời ở bản hiện hành. Sau khi văn bản đổi mà người học
  chỉ rút một mục thì vẫn là `true`.

### `POST /api/consents`

```json
{
  "version": "2027-01-15",
  "adult": true,
  "purposes": { "hoc_can_thiet": true, "nghien_cuu": false, "lien_he": false, "ai": false }
}
```

Đủ cả bốn khoá, mọi giá trị là boolean. Trả 200 cùng khuôn với `GET`. Gửi `hoc_can_thiet: false` được ghi lại là từ
chối, không phải lỗi.

### `POST /api/consents/withdraw`

```json
{ "purpose": "nghien_cuu" }
```

Trả 200 cùng khuôn với `GET`. Không cần `version`, nên rút được cả khi văn bản đã đổi. Gọi lại không thêm hàng; rút
mục chưa từng đồng ý thì không ghi gì. Rút `hoc_can_thiet` là ra khỏi pilot:
các mục khác giữ nguyên câu trả lời nhưng không còn hiệu lực cho tới khi đồng ý lại `hoc_can_thiet`. Rút được cả khi
`CONSENT_TEXT_VERSION` đang trống; lúc đó `version` ở gốc là chuỗi rỗng và mọi `granted` là `null`.

### Mã lỗi

```json
{ "error": { "status": 403, "message": "…", "detail": null, "code": "UNDER_18" }, "request_id": "…" }
```

| HTTP | `error.code` | Khi nào | Giao diện nên làm |
|---|---|---|---|
| 400 | không có | thiếu khoá, khoá lạ, sai kiểu, `purpose` lạ | lỗi lập trình |
| 401 | không có | chưa đăng nhập | mời đăng nhập |
| 403 | `CONSENT_DISABLED` | chưa đặt `CONSENT_TEXT_VERSION` (`GET` và `POST /api/consents`) | không hiện phần đồng ý |
| 403 | `UNDER_18` | `adult: false`. Không ghi đồng ý mới; đồng ý đang có bị rút hết, kể cả khi `version` gửi lên đã cũ | dừng pilot, học thường vẫn dùng |
| 403 | `CONSENT_REQUIRED` | route pilot mà thiếu đồng ý còn hiệu lực | mở màn đồng ý |
| 409 | `CONSENT_VERSION_MISMATCH` | `version` gửi lên khác bản hiện hành | tải lại văn bản, để trống mọi ô |
| 429 | không có | quá hạn mức (`THROTTLE_CONSENT_*`) | thử lại sau |

### Yêu cầu cho giao diện

- Không ô nào chọn sẵn. Ô chỉ được đánh dấu khi `granted === true`.
- Mục tuỳ chọn bị từ chối không được chặn việc học.
- Rút phải dễ như đồng ý.

## Nơi đang thi hành

`ConsentService.doiDongY(userId, purpose)` ném `CONSENT_REQUIRED` khi công tắc tắt, chưa khai đủ 18, chưa đồng ý, đã
rút, đồng ý bản cũ, hoặc không còn `hoc_can_thiet`. Đọc DB mỗi lần, không cache.

| Route | Kiểm |
|---|---|
| `GET /api/diagnostic/forms/:form` | `hoc_can_thiet` |
| `POST /api/diagnostic/forms/:form/start` | `hoc_can_thiet` |
| `POST /api/diagnostic/attempts/:id/submit` | `hoc_can_thiet` |
| `GET /api/diagnostic/attempts/:id/result` | không: xem lại kết quả của chính mình vẫn được sau khi rút |

Học bài, tiến độ, quiz và nhật ký học **không** bị chặn. Tính năng pilot mới phải tự gọi `doiDongY`.

## Báo cáo

Mọi báo cáo nghiên cứu phải lấy danh sách người từ `ConsentService.nguoiDongY('nghien_cuu')`. SQL tương đương (thay
phiên bản và mục đích):

```sql
WITH moi_nhat AS (
  SELECT DISTINCT ON (user_id, purpose) user_id, purpose, granted, version
  FROM purpose_consents
  ORDER BY user_id, purpose, created_at DESC, id DESC
)
SELECT m.user_id
FROM moi_nhat m
JOIN moi_nhat t ON t.user_id = m.user_id AND t.purpose = 'du_18_tuoi'
JOIN moi_nhat b ON b.user_id = m.user_id AND b.purpose = 'hoc_can_thiet'
WHERE m.purpose = 'nghien_cuu'
  AND m.granted AND t.granted AND b.granted
  AND m.version = '2027-01-15' AND t.version = '2027-01-15' AND b.version = '2027-01-15'
ORDER BY m.user_id;
```

Lọc tại thời điểm chạy báo cáo, không dùng danh sách đã lưu từ trước.

## Bảng

`purpose_consents` chỉ thêm hàng, không sửa, không xoá: rút là một hàng `granted = false`. Trạng thái của một mục là
hàng mới nhất theo `(created_at, id)`. Xoá tài khoản thì các hàng đi theo (CASCADE, đã khai ở `guest-cleanup.ts`).

## Còn chặn

- Long duyệt văn bản đồng ý và đặt phiên bản.
- Người có thẩm quyền duyệt migration và chạy `migrate:deploy`.
- T-13b làm giao diện.

## Giới hạn

- Service kiểm bằng Prisma giả. Migration và câu SQL báo cáo đã chạy trên Postgres nhúng (PGlite) cùng 14 migration trước nó, chưa áp
  lên DB thật nào.
- Tắt rồi bật lại đúng phiên bản cũ thì đồng ý chưa rút có hiệu lực trở lại.
- Lời khai tuổi là tự khai. Người khai dưới 18 khi chưa từng đồng ý thì không có hàng nào được ghi, nên lần sau họ
  vẫn gửi được `adult: true`.
- Kiểm đồng ý và việc ghi của route không cùng transaction: rút đúng lúc đang nộp bài thì lượt đó vẫn có thể được ghi.
- `nguoiDongY` đọc toàn bộ hàng của mục đích đó vào bộ nhớ: đủ cho quy mô pilot.
