# Thử mô hình trên bài làm thật

**Trạng thái: web KHÔNG dùng mô hình này.** Đây là phép đo một lệnh, trên bài làm thật của 214 sinh viên một trường ở Mỹ
(ProgFeed, CC BY 4.0). Không phải người học PE.

```bash
pip install -r ml/bai-lam-that/requirements.txt    # chỉ numpy
python3 -I ml/bai-lam-that/chay.py                 # khoảng 15 giây; lần đầu tải 6 MB và kiểm sha256
python3 -I ml/bai-lam-that/chay.py --kiem          # chạy lại có ra đúng bảng đã commit không
python3 -I ml/bai-lam-that/thu_nghiem.py           # các ca kiểm của phép đo, không cần mạng
python3 -I ml/bai-lam-that/doi_chieu.py            # tính lại bảng bằng một bản viết khác, chỉ thư viện chuẩn
```

Bảng đầy đủ: [ket-qua/bang.md](ket-qua/bang.md). Định nghĩa và điều kiện, chốt trước khi mở tập thử: [DAC-TA.md](DAC-TA.md).

## Kết quả, đo trên 100 người chưa từng thấy

Khi so những người cùng làm một câu, đoán ai sẽ đúng ngay lần đầu (0,5 là không biết gì):

| Luật của PE, phỏng theo | Elo | Mô hình ứng viên |
|---|---|---|
| 0,520 | 0,594 | 0,600 |

1. **Mô hình không tách được khỏi Elo.** Chênh 0,006, khoảng tin cậy từ âm 0,005 tới 0,018. Muốn biết chênh cỡ đó có thật không thì
   cần khoảng 350 người thử trở lên, không phải 100. Vậy nên thử Elo trước, đừng làm mô hình phức tạp hơn.
2. **Kết quả ở cùng chủ đề đoán kém hơn sức chung.** Luật của PE, phỏng theo bằng lần gần nhất trong cùng bài lab, gần như không hơn
   gì việc chỉ biết câu nào khó. Một con số về sức, cộng dồn mọi lần làm, đoán tốt hơn. Trên web luật xét từng bài học, chi tiết hơn
   bản phỏng theo này, nên phải đo lại với người học PE trước khi đổi luật.
3. **Không cách nào trong bốn cách nói được nên luyện CÂU NÀO.** Sức chung chỉ nói người học hợp mức khó nào. Vì vậy gợi ý ôn lại
   phải dựa vào đúng bài đã làm sai và bài nền của nó, như luật trên web đang làm.

Một chỗ đặc tả để ngỏ: khi nhiều câu của cùng một bài lab được nộp cùng lúc và có cả đúng lẫn sai, "lần gần nhất" là lần nào. Đổi
cách chọn thì luật của PE ra từ 0,520 tới 0,533, vẫn dưới Elo (0,594), nên kết luận không đổi.

Đừng viết "AI của PE cá nhân hoá tốt hơn" từ bảng này. Câu đúng: "chúng tôi có phép đo một lệnh trên bài làm thật, và nó đang nói
rằng mô hình chưa đủ tốt để thay luật".

## Khi có người học PE

Cùng lệnh, cùng điều kiện, trên một tệp CSV có cột `nguoi,cau,phan,luc,dung`, mỗi dòng một lần nộp:

```bash
python3 -I ml/bai-lam-that/chay.py --tep bai-lam.csv --nguoi-hoc-pe
```

- `nguoi` là mã ngẫu nhiên, không phải tên, email hay mã sinh viên. Không có cột nào chứa mã nguồn.
- Phải có đồng ý RIÊNG cho việc cải tiến mô hình. Đồng ý ghi nhật ký hiện có không gồm việc này.
- Lệnh chỉ in ra màn hình, không ghi gì vào repo.
- "Tinh chỉnh" ở đây là học lại độ khó và 5 hệ số từ người học PE. Không dùng hệ số học từ sinh viên Mỹ.

| Tệp | Việc |
|---|---|
| `nap.py` | tải, kiểm sha256, đưa hai loại dữ liệu về một dạng |
| `mo_hinh.py` | bốn cách đoán |
| `thuoc.py` | thước đo, khoảng tin cậy lấy mẫu theo người |
| `chay.py` | chia người, đo, xét điều kiện, viết bảng |
| `doi_chieu.py` | viết lại từ đặc tả, không dùng mã của ba tệp trên; ra cùng bảng tới bốn chữ số |
