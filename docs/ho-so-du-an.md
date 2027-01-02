# Tệp hồ sơ dự án: `pe-ho-so-du-an`, bản 1

Người học làm xong dự án năm bước ở `/du-an/mo-them-mot-gio` thì tải được một tệp JSON. Lớp học ở nơi khác (hiện là PE_HSB) đọc
tệp đó để điền sẵn vào bản nháp bài nộp. Hai repo không gọi nhau, không chung tài khoản, chỉ chung khuôn tệp này.

Tệp mẫu: [ho-so-du-an.mau.json](ho-so-du-an.mau.json). Ca `du-an-nam-buoc.test.mjs` so tệp mẫu với đúng thứ trang tạo ra.

## Khuôn

```json
{
  "loai": "pe-ho-so-du-an",
  "v": 1,
  "duAn": { "id": "mo-them-mot-gio", "ten": "…", "phienBan": 1 },
  "luc": "2026-12-27T03:00:00.000Z",
  "baiNop": {
    "steps": { "problem": "…", "plan": "…", "aiUse": "…", "verification": "…" },
    "answer": "…",
    "code": "…",
    "aiUsed": false
  },
  "mayKiem": [{ "tieuChi": "hieu", "viec": "…", "ketQua": "dat" }]
}
```

| Trường | Nghĩa | Hạn |
|---|---|---|
| `baiNop.steps.*` | Chữ người học tự viết ở bốn bước đầu | mỗi trường 10.000 ký tự |
| `baiNop.answer` | Lựa chọn của người học, rồi lời khuyên họ viết | 50.000 ký tự |
| `baiNop.code` | Mã đã sửa. Hàm của bước 5 chỉ có mặt khi đã chạy đúng | 50.000 ký tự |
| `baiNop.aiUsed` | `true` chỉ khi người học khai đã nhờ AI thật. Trợ lý Nhanh là kịch bản viết sẵn nên không tính | |
| `mayKiem[].tieuChi` | `hieu`, `ke-hoach`, `san-pham`, `kiem-chung`, `trach-nhiem` | |
| `mayKiem[].ketQua` | `dat`, `dat-co-tro-giup`, `chua-dat` | |
| cả tệp | PE luôn tạo dưới 200 KB; PE_HSB nhận tới 512 KB | |

Không có tên, email hay mã tài khoản. Nơi nhận tự biết ai đang nộp.

## Nơi nhận phải làm

1. Coi tệp là dữ liệu lạ: người học sửa được mọi trường, kể cả `mayKiem`.
2. Kiểm `loai`, `v`, kiểu và độ dài trước khi dùng. `v` lạ thì từ chối và nói rõ.
3. Chỉ lấy `baiNop`, hiện dưới dạng chữ thường, để người học xem lại rồi tự bấm nộp.
4. Không đổi `mayKiem` thành điểm. Muốn biết mã đúng hay không thì chạy lại ở nơi nhận.

## Khi đổi khuôn

Thêm, bớt hay đổi nghĩa một trường thì tăng `v`, sửa tệp mẫu và báo bên PE_HSB trước khi gộp. Mã tạo tệp: `frontend/src/lib/du-an/nam-buoc-ho-so.ts`.
