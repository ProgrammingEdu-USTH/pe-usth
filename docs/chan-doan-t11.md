# Bài chẩn đoán đầu vào (T-11): hợp đồng API và việc còn chặn

Trạng thái: **bản 1 trên nhánh, chờ Kiên review**. Module tắt mặc định (`DIAGNOSTIC_ENABLED=false`): bật lên mà
chưa có đề T-10 thì mọi route trả 503 "Đề đang được chuẩn bị".

Issue: #144 (T-11). Phụ thuộc: #143 (T-10, đề và rubric), #145 (T-13a, đồng ý ở máy chủ). Quyết định: #106 điểm 6.

## Quyết định đã chốt

| Ngày | Ai | Quyết định |
|---|---|---|
| 20/12/2026 | Chủ dự án | Kho đánh giá viết mới, không commit, nạp thẳng vào DB, chấm ở máy chủ, có phiên bản (#106 điểm 6) |
| 20/12/2026 | Chủ dự án | Lưu đề và lượt làm ở **bảng riêng** bằng migration chỉ thêm, không dùng `quizzes` |

Vì sao không dùng `quizzes`: `GET /quizzes/:id` và `POST /quizzes/:id/submit` nhận mọi hàng của bảng đó, và
phản hồi sau khi nộp có trường `correct` và `explanation`. Một lượt chẩn đoán nằm ở đó thì lộ đáp án qua route
chung. Card T-11 ghi "không đổi schema, cần thì dừng và xin thiết kế"; migration này là thiết kế xin duyệt, Kiên
duyệt trước khi merge, người có quyền chạy `migrate:deploy`.

Card cũng ghi tệp mới dưới `src/quizzes/**`. Bản này đặt ở `src/diagnostic/` vì `quizzes.service.ts` và
`module-test.ts` đang được sửa ở nhánh `codex/pe-remediation` (PE-004). Kiên quyết có dời vào `src/quizzes/` không.

## Lược đồ (migration `20261221000000_diagnostic`, chỉ thêm)

| Bảng | Khoá chống trùng | Ghi chú |
|---|---|---|
| `diagnostic_forms` | PK (form, version); mỗi form chỉ một version `active` (index một phần) | Thời gian làm bài, phiên bản rubric |
| `diagnostic_items` | UNIQUE (form, form_version, item_key) và (…, position) | `prompt` gửi đi, `answer` chỉ máy chủ đọc, `content_hash` |
| `diagnostic_attempts` | UNIQUE (user_id, form, form_version) | `supervision` do máy chủ ghi; `late`; `result` |
| `diagnostic_responses` | UNIQUE (attempt_id, item_id) | `outcome`, điểm từng phần, câu trả lời, phiên bản rubric |

CHECK ở DB: loại câu, chiều, trạng thái lượt, chế độ giám sát, kết quả câu, `0 ≤ score_num ≤ score_den`. Xoá tài
khoản thì lượt và câu trả lời đi theo (CASCADE, đã khai ở `guest-cleanup.ts`).

## Route (tiền tố `/api`, JWT bắt buộc, `userId` chỉ lấy từ token)

| Route | Trả | Lỗi |
|---|---|---|
| `GET /diagnostic/forms/:form` | đề đang mở: version, số phút, số câu, chiều đo được, chiều chưa đo kèm lý do, lượt của chính người gọi | 404 cờ tắt hoặc không có đề · 403 tài khoản khách hoặc `CONSENT_REQUIRED` · 503 đề hỏng |
| `POST /diagnostic/forms/:form/start` | lượt (id, hạn nộp) và danh sách câu **không có đáp án**. Gọi lại trả cùng lượt, không gia hạn. Đã nộp thì `items: []` | như trên |
| `POST /diagnostic/attempts/:id/submit` body `{ "answers": { "<itemKey>": <câu trả lời> } }` | kết quả theo chiều. Nộp lại trả kết quả lần đầu | 404 lượt không có hoặc của người khác (cùng một câu) · 400 câu lạ hoặc sai hình dạng (không lặp lại giá trị gửi lên) |
| `GET /diagnostic/attempts/:id/result` | kết quả đã lưu, kèm phiên bản đề, rubric, luật chấm | 404 · 409 chưa nộp |

Câu trả lời theo loại câu: `mcq` là số thứ tự phương án; `trace` là chữ (≤ 2000 ký tự); `parsons` là danh sách
mã dòng theo thứ tự. Không gửi khoá nào cho một câu nghĩa là **bỏ qua**, không phải sai.

Kết quả không có điểm tổng và không xếp hạng. Mỗi chiều có `available`, `attempted`, `correct`, `partial`,
`incorrect`, `skipped`. `nature: "tham_khao"`: giao diện phải hiện chữ "kết quả tham khảo", không phải điểm chính
thức hay chứng chỉ.

## Kiểm đồng ý (T-13a, #145)

Xem đề, mở lượt và nộp bài đòi đồng ý `hoc_can_thiet` còn hiệu lực, thiếu thì 403 `CONSENT_REQUIRED`; xem kết quả đã
có thì không đòi. Chưa đặt `CONSENT_TEXT_VERSION` thì ba route đó luôn 403, kể cả khi cờ chẩn đoán đã bật. Hợp đồng:
[dong-y-t13a.md](dong-y-t13a.md).

## Những gì bản 1 cố ý KHÔNG làm

- **Câu viết code và tìm lỗi chưa có.** Chấm chúng phải chạy code người học, card cấm chạy trong tiến trình API,
  và máy chấm container chưa được Kiên xác nhận cho việc này. Hai chiều "Viết code" và "Tìm và sửa lỗi" hiện
  "chưa đo" kèm lý do.
- **Chỉ ghi "không giám sát".** "Có giám sát tại chỗ" cần danh sách người trông thi và buổi thi đã duyệt; chưa có
  bảng nào cho việc đó. Client không gửi được chế độ giám sát.
- **Chưa tắt chatbot trong lúc làm bài.** Chatbot là module riêng; cần quyết định cách khoá (theo lượt đang mở,
  hay giao diện ẩn) trước khi bật.
- Điểm từng phần của Parsons tính theo số dòng đúng vị trí (`cham-v1`). Đây là đề xuất, chờ rubric T-10.
- Nộp sau hạn + 2 phút ân hạn vẫn được chấm và gắn cờ `late`; có tính hay không là chính sách của T-10.
- Không gửi sự kiện phân tích nào.

## Nạp đề (người vận hành)

```bash
npx ts-node scripts/nap-de-chan-doan.ts --tep=<tệp NGOÀI repo>                    # chạy thử, không cần DB
npx ts-node scripts/nap-de-chan-doan.ts --tep=<...> --apply                        # ghi, đề còn tắt
npx ts-node scripts/nap-de-chan-doan.ts --tep=<...> --apply --kich-hoat            # ghi và mở
```

Script từ chối tệp nằm trong repo, từ chối version đã có, kiểm từng câu (đáp án không được nằm trong phần gửi
đi, Parsons phải đã xáo) và không in nội dung câu. `--apply` **chưa chạy trên DB nào** (client Neon không nối
được Postgres cục bộ); phần chạy thử đã chạy.

## Bằng chứng đã đo

- Mọi migration của repo áp được lên Postgres 16 trống; `prisma migrate diff` giữa DB đó và `schema.prisma` rỗng.
- Trên chính DB đó: 20 lệnh mở lượt song song → 1 hàng; 20 lệnh chốt song song → 1 lần ghi câu trả lời; CHECK và
  index "một version đang mở" từ chối giá trị sai; xoá người dùng kéo theo lượt và câu trả lời.
- `npx jest --ci src/diagnostic`: 41 ca. Ablate 6 phép gieo trên service và luật chấm, mỗi phép đỏ 1–9 ca.

## Để bật cho pilot

1. Kiên duyệt migration, đường dẫn module và luật chấm `cham-v1`.
2. Người có quyền chạy `npm run migrate:deploy` lên production, rồi mới deploy code.
3. Đề Form A qua T-10 (giảng viên duyệt), nạp bằng script trên.
4. T-13a: duyệt và chạy migration `purpose_consents`, duyệt văn bản, đặt `CONSENT_TEXT_VERSION`, làm giao diện T-13b.
5. Quyết cách tắt chatbot trong lúc làm bài.
6. Giao diện (Trí Thành, sau #109) gọi đúng bốn route trên; bật `DIAGNOSTIC_ENABLED=true`.
