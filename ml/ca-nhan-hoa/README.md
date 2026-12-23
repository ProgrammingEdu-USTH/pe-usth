# Ước lượng người học đã nắm gì: mô hình thử nghiệm

**Trạng thái: web KHÔNG dùng mô hình này.** Cả ba vòng thử, nó đều trượt điều kiện đã chốt trước. Web chạy bằng luật ở
`frontend/src/lib/ho-so/`. Mọi con số trong thư mục này đến từ **người học giả lập**, chưa có người thật nào.

## Câu hỏi

Một người vừa làm khảo sát và trả lời vài câu hỏi nhanh. Họ đã nắm phần nào của lộ trình, và có nên bảo họ bỏ qua phần đó không?

## Đã thử gì

| Vòng | Mô hình | Kết quả trên quần thể chưa thấy | Vì sao trượt |
|---|---|---|---|
| 1 | Hồi quy logistic, 25 dữ kiện | trượt 2/4 điều kiện | bảo người gần như mới bỏ bài quá tay |
| 2 | Kho người mẫu (Bayes trên khoảng 2 000 người giả) | trượt 2/4 | thua ở nhóm nhờ AI hoặc bạn trả lời hộ |
| 3 | Kho người mẫu, có phần "trả lời hộ" | trượt 3/4 | bốn tác giả mới hình dung người học lỗ chỗ hơn mọi nhóm đã học |

Mỗi vòng: điều kiện và mã được commit trước, quần thể đo do người khác viết và chưa mở, chỉ chạy một lần. Bảng đầy đủ ở
`ket-qua/vong-1` tới `vong-3`, điều kiện ở `DAC-TA.md`.

## Rút ra gì cho sản phẩm

1. **Không tự bảo ai bỏ bài.** Ở bốn nhóm mới, người trả lời đúng một câu của một phần vẫn chưa nắm 57 tới 70% số bài của phần
   đó; hỏi 5 câu vẫn còn 35 tới 48% (`ket-qua/tham-do.md`, mục A). Web chỉ gợi ý chỗ bắt đầu, giữ nguyên mọi bài, người học quyết định.
2. **Hỏi lần lượt từ đầu.** Cách đơn giản nhất gần bằng cách tốt nhất ở cả 14 nhóm, Brier chênh không quá 0,003 (mục B). Nó cũng
   dễ giải thích nhất: hỏi tới chỗ vấp thì dừng.
3. **Lời khai không đủ để bỏ bài.** Bỏ theo lời khai làm mỗi người mất nhầm 10 tới 14 bài ở bốn nhóm mới.
4. **Dữ liệu giả không trả lời được câu cuối cùng**: làm đúng câu sâu nhất của một phần thì nắm được bao nhiêu phần đó. Mỗi tác
   giả giả định một kiểu và kết luận đổi theo. Đây là con số đầu tiên cần đo trên người thật.

Ba điều trên là kết quả của các giả định trong mã, không phải của sinh viên thật.

## Chạy lại

```bash
pip install -r ml/ca-nhan-hoa/requirements.txt    # chỉ numpy (giấy phép BSD)
python3 ml/ca-nhan-hoa/chay.py                    # khoảng một phút, ghi ket-qua/
python3 ml/ca-nhan-hoa/chay.py --kiem             # vài giây: mô hình đã commit có khớp mã và đồ thị bài không
python3 ml/ca-nhan-hoa/tham_do.py                 # hai bảng thăm dò
```

| Tệp | Việc |
|---|---|
| `do_thi.py` | đọc đồ thị bài học trước từ `can-hoc-truoc.json`, gom thành 68 phần |
| `nguoi_hoc_gia.py`, `quan_the_doc_lap*.py` | 14 kiểu người học giả |
| `uoc_luong.py` | các luật và hồi quy logistic, cùng một giao diện |
| `kho_mau.py` | mô hình của vòng 2 và 3 |
| `hoi.py` | hỏi nhanh: mô phỏng trả lời, chọn câu |
| `do_luong.py`, `chay.py`, `bao_cao.py`, `tham_do.py` | đo và viết bảng |

## Khi nào thử lại

Khi có câu trả lời thật, có đồng ý riêng cho việc cải tiến mô hình. Mỗi người trả lời thêm vài câu chọn ngẫu nhiên để chấm mô hình;
các câu đó không dùng để học. Điều kiện để thay luật giữ nguyên như vòng 3.
