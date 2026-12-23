# Hồ sơ người học và gợi ý: hợp đồng dùng chung (bản 1)

Dành cho người làm Lộ trình, bài học, Quán Mây, Playground và Đấu trường. Cả web có **một** hồ sơ. Đừng dựng hồ sơ thứ hai;
thiếu trường nào thì thêm vào `frontend/src/lib/ho-so/kieu.ts`.

Mức độ: bản 1 là **[ĐỀ XUẤT]** giữa các luồng, theo quyết định #106 và API khảo sát của #155. Chủ dự án chưa duyệt riêng tệp này.

## Một câu

Mỗi phần **giữ và ghi dữ liệu của chính mình**, đưa ra một hàm đọc; `docHoSo()` ghép lại thành hồ sơ **chỉ đọc**; `xepHang()`
nhận hồ sơ và danh sách mục có thể gợi ý, trả thứ tự kèm lý do.

```
khảo sát (pe-ho-so-v1, POST /api/survey) ─┐
hỏi vài câu (pe-hoi-nhanh-v1) ────────────┤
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
| `lib/ho-so/buoc-tiep.ts` | `baiKeChung(hoSo, tenBai)`: **bài kế tiếp duy nhất của cả web**, kèm lý do và `vi`. Màn nào mời "học tiếp" thì mời đúng bài này; bài khác chỉ được đứng cạnh, kèm lý do. Góc học và kết quả khảo sát đọc hàm này. `buocTiep()` là phần luật bên trong. Bài được mời có thể nằm ngoài đường tới mục tiêu, hoặc thuộc phần đã đạt bài kiểm tra, khi người học đang làm dở bài đó. `quay-lai` mời bài đầu tiên học được ngay trong phần nền còn thiếu, không mời bài còn thiếu bài đứng trước. Loại `on-lai` và `quay-lai` có thêm `ke`, bài đi tiếp khi người học không muốn quay lại (có khi là chính bài đang vấp); màn hình phải cho chọn nó |
| `lib/ho-so/thang.ts` | thang câu hỏi "hỏi vài câu": mốc của từng mảng, `cauKe()` chọn câu kế, `baiDaChoThay()`, `duongHoc()` |
| `lib/ho-so/hoi-nhanh.ts` | câu đã trả lời ở "hỏi vài câu" và lựa chọn "học từ bài 1" |
| `lib/ho-so/kho.ts` | câu trả lời khảo sát trên máy, khoá duy nhất hồ sơ tự ghi |
| `lib/ho-so/cau-khao-sat.ts` | sáu câu khảo sát, câu nào đứng sau câu nào, mã trên địa chỉ (`#muc-tieu`, `#sua-muc-tieu`, `#ket-qua`) |
| `lib/ho-so/cau-hoi.json`, `cau-hoi.ts` | 40 câu hỏi ngắn cho 20 mốc và cách chấm. `kho-cau-hoi.test.mjs` chạy lại từng đáp án bằng Python và SQL thật |
| `lib/ho-so/duong-hoc.ts` | `veDuong()` con đường để vẽ, `baiTuanNay()` các bài vừa số phút một tuần |
| `lib/ho-so/ung-vien.ts` | tập Quán Mây và mini project gợi ý được. Phần nào có mục mới thì thêm vào đây |
| `lib/ho-so/bai-ke.ts` | `baiKeCua(hoSo)`: chữ và liên kết cho ô "Học tiếp" của Góc học. Dòng lý do mang `data-vi`: mã những lần làm sinh ra nó |
| `lib/ho-so/dong-bo.ts` | gửi bản khảo sát lên `POST /api/survey`, chuyển câu trả lời của khách sang tài khoản vừa tạo, `noiDen()` sau khi vào tài khoản |
| `components/ho-so/KhaoSatView.tsx` | trang `/khao-sat` |
| `lib/ho-so/chup.ts`, `components/ho-so/GhiBanChup.tsx` | bản chụp cho trang tĩnh, tự ghi ở mọi trang của app |

## Đọc hồ sơ

```ts
const { hoSo, sanSang } = useHoSo();          // màn React
const hoSo = docHoSo();                       // chỗ không phải React; chạy ở trình duyệt
hoSo.khaoSat?.interest                        // 'music' | 'game' | 'football' | 'cafe' | null
hoSo.bai['python_advanced:PD14']?.lanDau      // 'dung' | 'sai' | null
hoSo.phanVung                                 // ['py-nen', …]: nút bản đồ đã đạt bài kiểm tra cuối phần
hoSo.tuDau                                    // người học chọn học từ bài 1 dù đã trả lời đúng vài phần
hoSo.tatGoiY                                  // người học đã tắt gợi ý: đưa hồ sơ qua `hoSoDeGoiY()` trước khi dùng để gợi ý
```

- Hồ sơ trống luôn hợp lệ. Mọi phần phải chạy được khi `khaoSat` là null và `bai` rỗng.
- `khaoSat === null` có hai nghĩa; `daHoi` phân biệt "chưa hỏi" với "đã bấm Để sau". `daHoi` đúng thì không tự hỏi lại.
- `xong` không có nghĩa là đã nắm. Muốn biết nắm tới đâu thì dùng `lanDau`, `phanVung` hoặc `uocLuongLuat(hoSo).nam(bai)`.
- **Đang vướng** (`maConVuong`, `kieu.ts`): một bài viết mã chưa chạy đúng là đủ để cả bài học tính là chưa nắm (`lanDau: 'sai'`), dù
  trắc nghiệm của bài đó đúng hết. Hết vướng khi viết được một bài mã khác của cùng bài học. Đạt bài kiểm tra
  cuối phần (`phanVung`) không xoá được chỗ vướng: bài đó là 10 câu trắc nghiệm, không hỏi hết các bài và không bắt viết mã.
  Sai một câu trắc nghiệm thì không tính là vướng: đó có thể là bấm nhầm.
- **Trang tĩnh** đọc `JSON.parse(localStorage.getItem('pe-ho-so-chup-v1'))`, kiểu `BanChup`. Kiểm `v === 1`; không có hoặc
  hỏng thì chạy luật mặc định. Trang tĩnh **không ghi** khoá này. App chụp lại lúc mở trang và lúc rời trang, không gọi mạng,
  nên câu vừa sai trong bài có mặt ở trang mở ngay sau đó. `lanSai` mang tối đa 40 lần làm chưa đúng gần nhất.

## Đưa kết quả của phần mình vào hồ sơ

Viết một hàm `(chu, kho) => BangChung[]` trong thư mục của phần mình, đọc từ khoá mình đang giữ, rồi thêm vào `NGUON`.

```ts
{ nguon: 'quan-may', muc: 'ep3', bai: [{ khoa: 'database', ma: 'S07' }], kieu: 'chay-ma', ketQua: 'sai-lan-dau', luc: 1766500000000, loi: 'lech-mot' }
```

- `ketQua`: `tu-lam` (đúng ngay, không gợi ý) · `sai-lan-dau` (sai rồi tự làm được) · `can-goi-y` (nhờ gợi ý hoặc lời giải) ·
  `chua-duoc` (đã thử, chưa được). Chưa thử thì **không có dòng nào**.
- `loi` (tuỳ chọn) là mã lỗi hiểu sai, chỉ điền khi máy đã kiểm chứng bằng một đầu vào làm mã chạy sai và một chỗ sửa làm mã
  chạy đúng. Không chắc thì bỏ trống. Đọc từ khoá của mình thì cho qua `maLoi()`: nó chỉ nhận mã ngắn, không nhận mã nguồn.
- `lucDau` (tuỳ chọn) là lúc **lần đầu** tự làm được, ghi một lần rồi giữ. `luc` đổi mỗi lần làm lại nên không dùng để biết "sau 7 ngày còn
  làm được không". Không biết ngày thì bỏ trống, đừng lấy ngày khác thay. Sổ tay (`/so-tay`) đọc ô này.
- `bai` là mã bài có thật, có test đối chiếu. Giáo trình chưa có bài thì để rỗng, đừng gán bài gần đúng.
- Một mục một dòng: làm lại thì sửa dòng cũ. Chỉ mang kết quả; **không** mã nguồn, chữ người học gõ, thời gian ngồi máy.
- Đấu trường đã có hàm đọc: khoá `pe-dau-truong-v1` (tài khoản thật thêm `:u<id>`), mã mục `viet/PY14-…`, `bat/PY10-…`, `doan/q06-…`; ô `dau` thành `lucDau`.
- Hai khoá Database chỉ có câu tự luyện không chấm, nên chưa sinh bằng chứng nào. Bằng chứng SQL phải tới từ phòng SQL hoặc Quán Mây.
- Bài học đã có sẵn: kết quả lần đầu của từng câu nằm trong nháp bài (`score.firstTry`). Hàng chờ ôn (`spaced-review.ts`)
  không dùng được vì nó chỉ giữ câu sai và xoá câu sau khi ôn.
- Quán Mây lấy sở thích, năm học và mảng thực tập từ bản chụp làm **mặc định** (`QM.who()`), không chép vào `quanmay.v1`. Người học
  chọn ngay trong quán thì lựa chọn đó thắng, và chỉ đổi trong quán.

## Gợi ý

```ts
const ds = xepHang(hoSo, [
  { loai: 'quan-may', id: 'ep3', ten: 'Két hụt tiền', can: [{ khoa: 'database', ma: 'S04' }], luyen: [{ khoa: 'database', ma: 'S07' }], phut: 12 },
], { tenBai });
ds[0] // { loai, id, diem, lyDo, nguon: 'luat' | 'mo-hinh', thieu: [], vi: ['bai-hoc:python_advanced/PY06/s2-mcq-0'] }
```

`vi` là mã (`khoaBangChung(b)` = `nguon:muc`) của những lần làm mà câu lý do đang nói tới, lần gần nhất đứng đầu. Muốn hiện đúng lần
làm đó thì tìm nó trong `hoSo.bangChung` (trang tĩnh: `lanSai`). Bỏ một lần trong `vi` khỏi hồ sơ thì gợi ý hoặc câu lý do phải đổi;
`ho-so.test.mjs` thử điều này trên 200 người học giả. `vi` rỗng nghĩa là lý do dựa vào khảo sát, bài đã học hoặc thứ tự mặc định.

Luật không được phá:

1. Mục thiếu bài nền đứng **sau** mọi mục đủ điều kiện, kể cả khi dùng mô hình, và nói rõ thiếu bài nào.
2. Mô hình chỉ thay phần ước lượng "nắm bài nào tới đâu" (`UocLuong`). Điều kiện, điểm và câu lý do vẫn là luật.
3. Mỗi gợi ý có một câu lý do từ dữ liệu người học thấy và sửa được. Người học luôn chọn mục khác được.
4. `diem` chỉ để so trong cùng một lần xếp. Không hiện cho người học.
5. Web **chưa dùng mô hình nào**. Xem mục dưới.
6. Không đọc `learning_events` để gợi ý: sự đồng ý hiện có không phủ mục đích đó (#105).
7. Lời khai không tự bỏ bài nào. Trả lời đúng ở "hỏi vài câu" chỉ dời **chỗ bắt đầu**; mọi bài vẫn nằm trong lộ trình, và người học
   quay về bài 1 bằng một nút. Trước mốc đã trả lời đúng có thể còn bài nhánh mà mốc đó không dùng tới: bài nhánh để lại sau, và mở ra
   trước khi có bài nào cần tới nó.
8. Sai một câu hỏi ngắn không phải là làm sai bài học. Câu lý do phải nói đúng cái người học đã làm.

## Khảo sát `/khao-sat`

- **Khi nào mở:** ngay sau khi tạo tài khoản hoặc đăng nhập, nếu người đó chưa trả lời và chưa bấm "Để sau", ở máy này hay máy khác.
  Mở tay từ Góc học, từ Hồ sơ, từ màn chào. Không màn nào bắt phải trả lời.
- **Trả lời câu nào lưu câu đó.** Khách: chỉ trên máy. Tài khoản thật: thêm một bản ở máy chủ, khi backend có `GET /api/survey` (#155).
  Backend chưa có route đó thì mọi thứ vẫn chạy trên máy và không có lượt gửi nào.
- **Hai máy, hai đồng hồ.** Bản trên máy đã gửi rồi thì máy chủ luôn đúng, không so giờ. Bản chưa gửi thì bản mới hơn thắng, và bản sửa
  luôn được coi là mới hơn bản nó sửa. Ghi lúc chưa biết máy chủ đang giữ gì (`mu`) thì khi biết chỉ **ghép**: câu vừa chọn thắng, câu
  còn trống lấy bản cũ, "Để sau" không xoá gì. Gửi từng bản một. Góc học tự gửi và nhận ở nền mỗi lần mở.
- **Câu trả lời của khách theo sang tài khoản chỉ khi ĐĂNG KÝ**, khi phiên khách được nâng cấp, hoặc khi chính thẻ trình duyệt đó vừa
  làm khảo sát và máy chủ nói tài khoản chưa có câu trả lời (tạo tài khoản bằng Google). Các lần đăng nhập khác thì không: trên máy
  dùng chung, câu trả lời đang nằm đó có thể của người khác.
- **Hỏi vài câu:** chỉ khi người học khai đã làm được việc gì, nhiều nhất 10 câu một lượt, dừng lúc nào cũng được. Gõ kết quả chứ
  không chọn đáp án. Không lưu chữ đã gõ.
- **Người học xem, sửa, tải về, tắt gợi ý và xoá** ngay ở màn kết quả, mục "PE biết gì về bạn".
- Thêm một câu khảo sát thì câu đó phải đổi được điều gì, và nói ra ở `vi`. Câu hỏi thêm dữ liệu cá nhân cần chủ dự án duyệt.

## Vì sao chưa dùng mô hình

Ba vòng thử trên **người học giả lập** (không có người thật nào), điều kiện chốt trước, mỗi vòng đo trên nhóm người giả do người khác
viết và chưa mở: mô hình trượt 2/4, 2/4 rồi 3/4 điều kiện. Ba điều rút ra, đều là kết quả của các giả định trong mô phỏng:

- Bỏ bài theo lời khai làm mỗi người mất nhầm 10 tới 14 bài.
- Người trả lời đúng một câu của một phần vẫn chưa nắm 57 tới 70% số bài của phần đó.
- Hỏi lần lượt từ dưới lên, vấp thì dừng, gần bằng cách chọn câu tốt nhất (Brier chênh không quá 0,003).

Mã và bảng số ở PR sau (thư mục `ml/ca-nhan-hoa`). Mô hình chỉ được bật khi thắng cả luật lẫn Elo trên người học thật của PE.

## Dữ liệu nằm ở đâu

| Dữ liệu | Trên máy | Máy chủ |
|---|---|---|
| Khảo sát | `pe-ho-so-v1` (tài khoản thật: `:u<id>`) | `surveys` qua #155 |
| Hỏi vài câu | `pe-hoi-nhanh-v1` (tài khoản thật: `:u<id>`): mã câu, đúng hay sai, thời điểm; không lưu chữ đã gõ | không |
| Kết quả từng câu trong bài | nháp bài học | không |
| Bài đã xong | khoá tĩnh | khoá Python (`lesson_progress`) |
| Đã vững | không | bài kiểm tra cuối phần |
| Cúp | không | đạt lần một thì có, đạt lần hai sau 7 ngày thì lên vàng; đọc ra từ `quizzes` và `review_quiz_results` (`src/quizzes/cup.ts`) |
| Kết quả Quán Mây, Playground | khoá của từng phần | không |

Đăng nhập, đăng xuất đều xoá bản chụp. Không có bảng mới, không có migration.
Nếu #156 (khách không lưu gì) vào `main`, `khoMay()` ở `kho.ts` đổi sang `khoHoc` của #156 là đủ.
