# Dataset khảo sát định hướng học/nghề — đánh giá cho #30

Tài liệu nghiên cứu, không chạm production. Đo ngày 23/12/2026 — mọi con số dưới đây
là số ĐO thật từ file gốc (xem mục 7 để tái hiện), không phải ước lượng.

## 0. Bài toán cần dữ liệu cho cái gì

**Lộ trình hiện tại KHÔNG cần mô hình học máy.** Luồng đã có người làm thật
(pe-usth PR #136, dựa trên nhãn của Giao_Trinh_PE#13/#18, cho tính năng #109):
người học **tự chọn thẳng** nhánh mong muốn ở câu 1 của màn khảo sát
(Giao_Trinh_PE#14) — `du-lieu` / `ai` / `database` / `mon-hoc` / `nhieu-mang` — rồi hệ
thống tra một **khuôn (template) viết tay** ra bài đích, đi ngược qua đồ thị
"bài cần học trước" (chính là bản đồ kỹ năng của #13/#18) để ra danh sách bài đã sắp
thứ tự. Toàn bộ là tra cứu/duyệt đồ thị tất định, không có bước "học từ dữ liệu" nào.

Khe duy nhất một dataset ngoài có thể giúp: nhánh "Thử nhiều mảng" (người chưa biết
chọn gì) — gợi ý nên thử mảng nào trước. Đây là phạm vi thật sự của việc đánh giá
dataset dưới đây, không phải "huấn luyện một mô hình gợi ý lộ trình" nói chung.

## 1. Bảng tổng hợp 5 ứng viên

| Ứng viên | Giấy phép | Số hàng | Đối tượng | Dùng được? |
|---|---|---|---|---|
| **freeCodeCamp 2021 New Coder Survey** | ODbL 1.0 | 18.125 | Người đang HỌC code, hầu hết chưa đi làm | **Có** — chọn làm chính |
| Stack Overflow Developer Survey 2025 | ODbL 1.0 | ~49.000 | Dev đã đi làm | Không |
| JetBrains Developer Ecosystem Survey 2025 | Không công khai rõ ràng cho bản 2025 (cần đăng ký xem) | ~23.000 (ước theo bản 2022) | Dev đã đi làm | Không |
| Kaggle State of ML & DS Survey 2022 | Không thống nhất giữa các năm, cần tự xem trang Kaggle | 23.997 | Người đã học/làm ML | Không |
| Open University Learning Analytics Dataset (OULAD) | CC BY 4.0 | 32.593 sinh viên | Sinh viên đại học Anh, dữ liệu KẾT QUẢ học, không phải khảo sát định hướng | Không (sai loại dữ liệu) |

## 2. Ứng viên được chọn — freeCodeCamp 2021 New Coder Survey

- **Nguồn**: https://github.com/freeCodeCamp/2021-new-coder-survey, file gốc
  `2021 New Coder Survey.csv` ở thư mục gốc repo.
- **Ghim để tái lập**: commit `39b3ab855628ad2ea8a8a33f8b2a560f51e52c97` (07/12/2021).
  MD5 của file CSV tải tại thời điểm đo: `5a5b555e920b312dd8fc7417d89d4731`.
  **Không commit file CSV (17 MB) vào repo này** — chỉ ghim link + SHA + checksum,
  đúng quy ước repo đang dùng để ghim `Giao_Trinh_PE` ở `scripts/giao-trinh.json`.
- **Giấy phép**: Open Database License (ODbL 1.0) + Database Contents License,
  ghi trong README của repo gốc.
- **Số hàng**: 18.126 dòng CSV − 1 dòng header = **18.125 phản hồi thật** (đếm bằng
  `wc -l`, không phải số công bố trên blog).
- **Số trường**: 49 câu hỏi (đúng số blog công bố) + cột `Timestamp` = 50 cột.
  Không có cột tên, email, địa chỉ IP.
- **Dữ liệu cá nhân**: không có định danh trực tiếp. Có hai cột **định danh phụ**
  nếu kết hợp — câu 23 (tuổi, số nguyên chính xác) và câu 26/27 (vùng/bang) — khuyến
  nghị gộp khoảng tuổi và bỏ cột bang trước khi dùng nội bộ, dù bản thân khảo sát đã
  ẩn danh và không có learner nào của PE trong đó.
- **Ngôn ngữ**: tiếng Anh.

### Đo thật mức phù hợp theo từng nhánh PE

Đếm trực tiếp trên CSV (script ở mục 7):

| Đo | Kết quả | Ý nghĩa |
|---|---|---|
| Câu 10 "Đã đi làm dev chưa?" = "No" | 15.918 / 18.125 = **87,8%** | Đúng đối tượng "người mới" |
| Câu 14 chứa "Back-End Web Developer" | **896** | Có nhãn cho nhánh Backend |
| Câu 14 chứa "Data Scientist" | **2.004** | Nhãn gần nhất cho nhánh Data Analyst — KHÔNG trùng tên |
| Câu 14 chứa đúng chữ "Data Analyst" | **11** | Nhãn đúng tên quá hiếm, không dùng được một mình |
| Câu 14 chứa "Machine Learning" hoặc "AI" | 8 + 8 = **16** (≈0,09%) | **Không đủ mẫu cho nhánh Machine Learning** |
| Câu 14 có lựa chọn nào cho "Database"/"SQL" | **0** — không có lựa chọn này trong câu hỏi | **Không có nhãn nào cho nhánh Database** |

## 3. Bốn ứng viên không dùng được — lý do cụ thể

1. **Stack Overflow Developer Survey 2025** — ODbL, link tải CSV năm 2025 công khai
   tại `survey.stackoverflow.co`. Loại vì đối tượng trả lời là **lập trình viên đã đi
   làm**, câu hỏi xoay quanh công nghệ đang dùng trong công việc chứ không phải định
   hướng ban đầu của người mới.
2. **JetBrains Developer Ecosystem Survey 2025** — có công bố tải dữ liệu thô ẩn danh
   ở trang methodology, nhưng link tải cụ thể và giấy phép chưa xác nhận được qua tìm
   kiếm công khai (cần đăng ký xem). Cùng lý do loại như Stack Overflow: đối tượng là
   dev đã đi làm.
3. **Kaggle State of ML & Data Science Survey 2022** — bản gần nhất xác nhận được là
   2022, không tìm ra bản 2023 trở về sau (có dấu hiệu ngừng làm). Chỉ phủ đúng một
   nhánh (ML), không giúp gì cho Backend/Data Analyst/Database, và giấy phép không
   thống nhất giữa các năm (một nguồn gián tiếp nói 2018 là CC BY 4.0, các năm khác
   chưa xác nhận).
4. **Open University Learning Analytics Dataset (OULAD)** — CC BY 4.0, 32.593 sinh
   viên, dữ liệu thật và chất lượng cao, nhưng **sai loại**: đây là dữ liệu **kết quả
   học** (điểm, lượt nộp bài, có hoàn thành môn hay không) của sinh viên đã ghi danh,
   không phải khảo sát **định hướng/sở thích/mục tiêu** của người chưa bắt đầu học.
   Không map được vào bài toán "chọn nhánh cho người mới" của #30.

*(freeCodeCamp 2018 — 30.000+ phản hồi, cùng giấy phép ODbL — cũng được xem qua làm
đối chứng cho bản 2021, không tính là ứng viên thứ 6 riêng vì cùng nguồn/cùng cấu trúc
câu hỏi, chỉ cũ hơn và đã bị archive từ 17/07/2020.)*

## 4. Ràng buộc an toàn — đã tuân thủ

- Không tải bộ nào có thông tin cá nhân thật — freeCodeCamp 2021 là khảo sát ẩn danh
  công khai, không có người học PE nào trong đó.
- Không dùng dữ liệu người học PE — không đụng `surveys`/`learning_events`.
- Không gửi dữ liệu ra dịch vụ ngoài — toàn bộ xử lý bằng `csv`/`json` (thư viện chuẩn
  của Python, không cài thêm gì), chạy cục bộ.
- Không thêm thư viện mới vào repo.

## 5. Kết luận có số

**Không đủ cơ sở để huấn luyện một mô hình, và cũng không cần — luồng chính
(người tự chọn nhánh + tra đồ thị #13/#18, PR #136) đã giải xong bằng luật.**

Với đúng khe hẹp còn mở ("Thử nhiều mảng", chưa biết chọn gì): freeCodeCamp 2021 cho
tín hiệu dùng được cho Backend (896 mẫu) và tạm dùng được cho Data Analyst (2.004 mẫu,
qua nhãn gần đúng "Data Scientist"), nhưng **không đủ mẫu cho Machine Learning
(0,09%)** và **không có nhãn nào cho Database**. Dùng dataset này để "huấn luyện" một
thứ gì đó cho bốn nhánh đều sẽ cho kết quả lệch nặng ở hai nhánh sau.

**Đề xuất**: giữ nguyên hướng luật đang có (khuôn cố định cho "Thử nhiều mảng", như
PR #136 đang làm tạm). Không đầu tư huấn luyện mô hình ở giai đoạn này. Nếu sau này
muốn làm tốt hơn khe "Thử nhiều mảng", nên **thu thập có đồng ý riêng trên chính
người học PE** (đúng hướng mà #30 đã lường trước là một kết quả hợp lệ), vì không bộ
dữ liệu công khai nào ở trên phủ đều bốn nhánh của PE.

## 6. Phác thảo một trang — mô hình nhận gì, trả gì, chatbot dùng ra sao

*(Chỉ áp dụng nếu sau này quyết định làm; hiện tại mục 5 đề xuất CHƯA làm.)*

- **Nhận**: một tập con của câu trả lời khảo sát hiện có (không thêm trường mới) —
  tương đương Q1/Q7/Q8/Q17 của freeCodeCamp — chỉ dùng khi người học chọn "Thử nhiều
  mảng" ở câu 1.
- **Trả**: đúng **một nhãn nhánh** (`backend`/`du-lieu`/...), cùng kiểu dữ liệu mà
  `pickRoadmapTemplate`/khuôn đang trả — không đổi hợp đồng API hiện có.
- **Chatbot dùng ra sao**: **không dùng gì cả.** Theo quyết định đã CHỐT ở #29 (câu
  4): chatbot (Gemini) không nhận bất kỳ dữ liệu nào về người học — nhãn nhánh chỉ đi
  vào luồng chọn lộ trình nội bộ, không đi tới chatbot.

## 7. Cách tái hiện phép đo (không cần thư viện ngoài)

```bash
curl -sL "https://raw.githubusercontent.com/freeCodeCamp/2021-new-coder-survey/39b3ab855628ad2ea8a8a33f8b2a560f51e52c97/2021%20New%20Coder%20Survey.csv" -o fcc2021.csv
md5sum fcc2021.csv   # phải ra 5a5b555e920b312dd8fc7417d89d4731
wc -l fcc2021.csv    # 18126 dòng kể cả header
```

```python
import csv
from collections import Counter

with open("fcc2021.csv", newline="", encoding="utf-8") as f:
    rows = list(csv.reader(f))
header, rows = rows[0], rows[1:]
print("so phan hoi:", len(rows))

idx14 = next(i for i, h in enumerate(header) if h.startswith("14."))
c = Counter()
for row in rows:
    for part in row[idx14].split(","):
        if part.strip():
            c[part.strip()] += 1
for k, v in c.most_common(15):
    print(v, "|", k)
```

## 8. Tham chiếu chéo đã đọc khi viết tài liệu này

- Giao_Trinh_PE#13, #14, #18 (bản đồ kỹ năng, thiết kế màn khảo sát, bản đồ Database).
- pe-usth#29 (đã CHỐT câu 3/4 — chỉ dùng dataset công khai, chatbot không nhận gì).
- pe-usth#109 (màn khảo sát đầu vào thật, đang mở).
- pe-usth PR #136 (bộ luật ghép lộ trình, closed — chưa merge tại thời điểm viết tài
  liệu này, 23/12/2026) — bằng chứng chính cho kết luận ở mục 5.
