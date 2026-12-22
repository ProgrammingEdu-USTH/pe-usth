# Hồ sơ người học và gợi ý: hợp đồng dùng chung (bản 1)

Dành cho người làm Lộ trình, bài học, Quán Mây, Playground và Đấu trường. Cả web có **một** hồ sơ. Đừng dựng hồ sơ thứ hai;
thiếu trường nào thì thêm vào `frontend/src/lib/ho-so/kieu.ts`.

Mức độ: bản 1 là **[ĐỀ XUẤT]** giữa các luồng, theo quyết định #106 và API khảo sát của #155. Chủ dự án chưa duyệt riêng tệp này.

## Một câu

Mỗi phần **giữ và ghi dữ liệu của chính mình**, đưa ra một hàm đọc; `docHoSo()` ghép lại thành hồ sơ **chỉ đọc**; `xepHang()`
nhận hồ sơ và danh sách mục có thể gợi ý, trả thứ tự kèm lý do.

```
khảo sát (pe-ho-so-v1, POST /api/survey) ─┐
nháp bài học, bài đã xong ────────────────┤
Quán Mây (quanmay.v1) ────────────────────┼─► docHoSo() ─► HoSo ─► xepHang(hoSo, ungVien) ─► GoiY[]
Playground (pe-du-an:*) ──────────────────┤                  │
Đấu trường, "đã vững" ở máy chủ ──────────┘                  └─► pe-ho-so-chup-v1 (trang tĩnh đọc)
```

## Tệp

| Tệp | Có gì |
|---|---|
| `lib/ho-so/kieu.ts` | mọi kiểu dữ liệu: `HoSo`, `KhaoSat`, `BangChung`, `UngVien`, `GoiY`, mã trả lời |
| `lib/ho-so/doc.ts` | `docHoSo()` đồng bộ, không gọi mạng · `napMayChu()` nạp phần ở máy chủ |
| `components/ho-so/useHoSo.ts` | `useHoSo()` cho màn React: `{ hoSo, sanSang, docLai }` |
| `lib/ho-so/bang-chung.ts` | danh sách `NGUON`: mỗi phần thêm **một dòng** là hàm đọc của mình |
| `lib/ho-so/goi-y.ts` | `xepHang()`, luật nền `uocLuongLuat()`, `canCuaBai()` |
| `lib/ho-so/kho.ts` | câu trả lời khảo sát trên máy, khoá duy nhất hồ sơ tự ghi |
| `lib/ho-so/chup.ts` | bản chụp cho trang tĩnh |

## Đọc hồ sơ

```ts
const { hoSo, sanSang } = useHoSo();          // màn React
const hoSo = docHoSo();                       // chỗ không phải React; chạy ở trình duyệt
hoSo.khaoSat?.interest                        // 'music' | 'game' | 'football' | 'cafe' | null
hoSo.bai['python_advanced:PD14']?.lanDau      // 'dung' | 'sai' | null
hoSo.phanVung                                 // ['py-nen', …]: nút bản đồ đã đạt bài kiểm tra cuối phần
```

- Hồ sơ trống luôn hợp lệ. Mọi phần phải chạy được khi `khaoSat` là null và `bai` rỗng.
- `khaoSat === null` có hai nghĩa; `daHoi` phân biệt "chưa hỏi" với "đã bấm Để sau". `daHoi` đúng thì không tự hỏi lại.
- `xong` không có nghĩa là đã nắm. Muốn biết nắm tới đâu thì dùng `lanDau`, `phanVung` hoặc `uocLuongLuat(hoSo).nam(bai)`.
- **Trang tĩnh** đọc `JSON.parse(localStorage.getItem('pe-ho-so-chup-v1'))`, kiểu `BanChup`. Kiểm `v === 1`; không có hoặc
  hỏng thì chạy luật mặc định. Trang tĩnh **không ghi** khoá này.

## Đưa kết quả của phần mình vào hồ sơ

Viết một hàm `(chu, kho) => BangChung[]` trong thư mục của phần mình, đọc từ khoá mình đang giữ, rồi thêm vào `NGUON`.

```ts
{ nguon: 'quan-may', muc: 'ep3', bai: [{ khoa: 'database', ma: 'S07' }], kieu: 'chay-ma', ketQua: 'sai-lan-dau', luc: 1766500000000 }
```

- `ketQua`: `tu-lam` (đúng ngay, không gợi ý) · `sai-lan-dau` (sai rồi tự làm được) · `can-goi-y` (nhờ gợi ý hoặc lời giải) ·
  `chua-duoc` (đã thử, chưa được). Chưa thử thì **không có dòng nào**.
- `bai` là mã bài có thật, có test đối chiếu. Giáo trình chưa có bài thì để rỗng, đừng gán bài gần đúng.
- Một mục một dòng: làm lại thì sửa dòng cũ. Chỉ mang kết quả; **không** mã nguồn, chữ người học gõ, thời gian ngồi máy.
- Bài học đã có sẵn: kết quả lần đầu của từng câu nằm trong nháp bài (`score.firstTry`). Hàng chờ ôn (`spaced-review.ts`)
  không dùng được vì nó chỉ giữ câu sai và xoá câu sau khi ôn.
- Người học đổi sở thích ngay trong Quán Mây: Quán Mây lưu ở `quanmay.v1` như hiện nay. Khi có màn sửa hồ sơ trên web, hai chỗ
  được nối bằng thời điểm sửa gần nhất.

## Gợi ý

```ts
const ds = xepHang(hoSo, [
  { loai: 'quan-may', id: 'ep3', ten: 'Két hụt tiền', can: [{ khoa: 'database', ma: 'S04' }], luyen: [{ khoa: 'database', ma: 'S07' }], phut: 12 },
], { tenBai });
ds[0] // { loai, id, diem, lyDo, nguon: 'luat' | 'mo-hinh', thieu: [] }
```

Luật không được phá:

1. Mục thiếu bài nền đứng **sau** mọi mục đủ điều kiện, kể cả khi dùng mô hình, và nói rõ thiếu bài nào.
2. Mô hình chỉ thay phần ước lượng "nắm bài nào tới đâu" (`UocLuong`). Điều kiện, điểm và câu lý do vẫn là luật.
3. Mỗi gợi ý có một câu lý do từ dữ liệu người học thấy và sửa được. Người học luôn chọn mục khác được.
4. `diem` chỉ để so trong cùng một lần xếp. Không hiện cho người học.
5. Mô hình hiện tại học từ **dữ liệu giả lập**. Nơi nào nói tới nó phải nói rõ như vậy.
6. Không đọc `learning_events` để gợi ý: sự đồng ý hiện có không phủ mục đích đó (#105).

## Dữ liệu nằm ở đâu

| Dữ liệu | Trên máy | Máy chủ |
|---|---|---|
| Khảo sát | `pe-ho-so-v1` (tài khoản thật: `:u<id>`) | `surveys` qua #155 |
| Kết quả từng câu trong bài | nháp bài học | không |
| Bài đã xong | khoá tĩnh | khoá Python (`lesson_progress`) |
| Đã vững | không | bài kiểm tra cuối phần |
| Kết quả Quán Mây, Playground | khoá của từng phần | không |

Đăng nhập, đăng xuất đều xoá bản chụp. Không có bảng mới, không có migration.
Nếu #156 (khách không lưu gì) vào `main`, `khoMay()` ở `kho.ts` đổi sang `khoHoc` của #156 là đủ.
