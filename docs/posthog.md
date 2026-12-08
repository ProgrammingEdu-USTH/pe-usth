# PostHog: đang đo gì và dùng ra sao

PostHog trả lời câu "người học làm gì trên trang". Nó không thay bảng `learning_events` trong DB của mình: bảng đó giữ
đủ trường hơn và tự xoá sau 90 ngày, PostHog cho biểu đồ, phễu và khảo sát mà không phải viết SQL.

## Khi nào có dữ liệu

Chỉ người học đã bấm **Đồng ý** trong hộp ở trang bài học mới được đo. Người chưa mở bài nào hoặc đã từ chối không hiện
trong PostHog. Vì vậy số trong PostHog **không phải lượng truy cập của trang**; đừng đọc nó như thế.

Trước khi có dữ liệu cần đủ bốn việc (làm một lần):

1. Vercel → project → Environment Variables: `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` (khoá `phc_…` của project) và
   `NEXT_PUBLIC_POSTHOG_HOST` (`https://us.i.posthog.com` hoặc bản `eu`), rồi deploy lại. Biến `NEXT_PUBLIC_*` được nhúng
   lúc build, nên đổi biến mà không build lại thì không có tác dụng.
2. Deploy **backend** (phiên bản đồng ý đổi sang `2026-12-08`). Chưa deploy thì giao diện không bật đo, dù có khoá. Deploy backend **sau** khi giao diện mới đã lên Vercel,
   để không ai bị ghi là đồng ý bản mới trong lúc còn thấy hộp cũ.
3. PostHog → Project settings: **tắt Session replay**, bật **Discard client IP data**.
4. Ký DPA ở PostHog và lập hồ sơ chuyển dữ liệu ra nước ngoài (Luật 91/2025, trong 60 ngày). Dữ liệu hành vi là dữ liệu
   nhạy cảm; phần này cần người có trách nhiệm pháp lý quyết, không phải mã nguồn.

Thử trên máy: chép `frontend/.env.example` thành `frontend/.env.local`, điền khoá của một project **thử**.

## Đang có sự kiện nào

| Sự kiện | Trả lời câu gì | Thuộc tính chính |
| --- | --- | --- |
| `$pageview`, `$pageleave` | Đi trang nào, ở bao lâu | địa chỉ trang |
| `$exception` | Trang nào vỡ | thông báo lỗi JavaScript |
| `X-Lesson.Open` / `X-Lesson.Abandon` | Mở bài nào, bỏ ở bước nào | `screens`, `step`, `totalSteps`, `reason` |
| `X-Screen.View` | Tới được màn nào | `screenKey`, `step`, `kind` |
| `X-Predict.Submit` | Đoán trước khi chạy đúng hay sai | `gate`, `block`, `correct` |
| `X-Quiz.Answer` | Câu nào hay sai, chọn phương án nào | `screenKind`, `index`, `picked`, `correct`, `firstTry` |
| `Run.Test`, `Submit` | Chạy bao nhiêu lần mới đạt | `passed`, `failedCount`, `errorType`, `attemptNo` |
| `X-Repeat.Fail` | Ai đang kẹt cùng một lỗi | `repeatStreak`, `errorType` |
| `X-Run.Interrupted`, `X-Runtime.Failure` | Bộ chạy Python có hỏng không | `reason`, `machineMs` |
| `X-Answer.Reveal`, `Resource.View` | Xem đáp án, gợi ý, lời giải | `resource`, `level` |
| `X-IDE.Open`, `X-Review.Answer` | Mở IDE từ ví dụ; ôn lại đúng hay sai | `block`; `correct`, `fromKey` |
| `course_enrolled`, `lesson_completed` | Phễu vào học → xong bài | `courseId`, `lessonNo`, `quizScore` |
| `module_test_started` / `_submitted` | Kiểm tra cuối phần | `unit`, `score`, `passed` |
| `user_signed_up` | Khách nâng thành tài khoản thật | `fromGuest` |

Mọi sự kiện bài học kèm `courseId`, `lessonNo`, `screenKey`. Người học được định danh bằng **mã số tài khoản** (trùng
`users.id`), nên đối chiếu với DB được mà PostHog không giữ tên hay email.

## Câu hỏi nên trả lời trước

1. **Phễu bài 1:** `X-Lesson.Open` → `X-Screen.View` (theo `step`) → `lesson_completed`, lọc `lessonNo = 1`.
2. **Bài nào làm kẹt:** `Run.Test` với `passed = false`, nhóm theo `lessonNo` và `errorType`.
3. **Quay lại:** Retention theo `lesson_completed`, 1 và 7 ngày.
4. **Hỏi thẳng người bỏ dở:** một khảo sát một câu (Surveys), hiện sau `X-Lesson.Abandon`.

Mẫu hiện nhỏ (vài chục người): đọc được xu hướng và chỗ tắc, chưa chạy được A/B có ý nghĩa.

## Thêm một sự kiện

```ts
import { doLuong } from '@/lib/do-luong';
doLuong.chup('ten_su_kien', { courseId, so: 3, dung: true });
```

`chup` tự im khi người học chưa đồng ý, nên không cần kiểm gì thêm. Sự kiện đi qua nhật ký học (`ghiSuKien`) được chuyển
sang PostHog tự động; ở đường đó số và đúng/sai đi qua, còn chuỗi chỉ đi qua nếu tên trường nằm trong `CHUOI_GIU`.

**Không bao giờ gửi:** mã người học viết, chữ họ gõ, tên, email, số điện thoại, token, câu báo lỗi của bài. Muốn gửi
thêm một **loại** thông tin mới thì phải sửa chữ trong hộp đồng ý (`MO_TA_PHAM_VI`) và đổi phiên bản đồng ý trước.

## Cố ý chưa bật

- **Session replay:** mặc định nó chép cả chữ trên màn hình, tức cả mã người học viết.
- **Autocapture, heatmap:** gửi chữ của phần tử được bấm.
- **Log phía máy chủ:** thêm bốn gói OpenTelemetry cho thứ Vercel đã có.

Rủi ro còn lại: `$exception` gửi thông báo lỗi JavaScript nguyên văn. Hiếm khi chứa nội dung người học, nhưng hãy xem
vài tuần đầu.
