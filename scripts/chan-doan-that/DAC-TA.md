# Đặc tả phép đo: PE chẩn đoán đúng tới đâu trên bài sai THẬT

Chốt ngày 24/12/2026, TRƯỚC khi chạy phép đo lần đầu. Sửa đặc tả sau khi đã thấy số thì ghi thêm vào cuối tệp, đừng sửa đè.

## Đo cái gì

Mã chẩn đoán đang chạy ở Đấu trường (`cham.js`, `soi.js`, `sua-mot-cho.js`, `harness-bai.js`), gọi nguyên bản, không chép lại.

## Dữ liệu

- ProgFeed (CC BY 4.0), 215 sinh viên năm đầu một trường ở Mỹ, cùng commit và sha256 đã ghim ở `ml/bai-lam-that/nap.py`.
  **Không phải người học PE.** Đề và cách ra đề cũng không phải của PE.
- 22 hàm có đầu vào và kết quả là giá trị thường (bỏ bài đọc tệp, vẽ hình, nhập từ bàn phím). Lời giải mẫu do nhóm viết.
- Một "bài sai" là một bản mã khác nhau về cây cú pháp, bị máy chấm gốc đánh trượt, chưa ai nộp y hệt mà được đạt, và khi chạy lại
  thì khác lời giải mẫu ở ít nhất một đầu vào. Mã sai cú pháp để riêng.
- Các bài này chưa từng được dùng để thêm hay chỉnh cách sửa thử trên web. Người viết đặc tả đã đo một bản mẫu khác trên cùng dữ liệu
  hôm 23/12 (15,1%), nên đây là tập kiểm lại chứ không phải lần đầu mở. Ai chỉnh bộ sửa thử sau khi đọc kết quả ở đây thì con số
  này hết dùng được, phải đo trên bộ khác.

## Bốn con số

1. **Có ví dụ cụ thể:** tỉ lệ bài sai mà máy đưa ra một đầu vào làm mã sai, và kiểm lại thì đúng là sai. Kèm độ lớn của đầu vào đó.
2. **Gọi được tên:** tỉ lệ bài sai mà máy nói được sai kiểu gì, hoặc chỉ được dòng (sửa một chỗ ở dòng đó thì đúng hết trên bài thử
   và 200 đầu vào mới). Khoảng tin cậy Wilson 95%.
3. **Chỉ có trúng không:** trong các dòng máy chỉ, bao nhiêu phần là dòng mà CHÍNH người đó đã sửa khi về sau nộp được bài đúng.
   Chỗ người đó chỉ thêm dòng thì tính hai dòng kề hai bên. So với chỉ bừa một dòng trên đúng những bài đó.
4. **Thời gian** một lần chẩn đoán trên máy đang chạy.

## So với cách nào

| Cách | Cách đo |
|---|---|
| Thông báo lỗi của Python | chạy các bài thử của đề; dòng Python báo ở lần đầu có lỗi |
| Máy chấm đúng/sai với bài thử cố định, kiểu Gradescope | đầu vào làm sai đầu tiên theo thứ tự bài thử |
| So với bài đúng gần nhất của người khác, phỏng theo Refactory và CLARA | bản đơn giản tự viết: khác nhau ở dòng nào thì chỉ dòng đó |
| Chỉ bừa một dòng | mức nền của con số 3 |

Trợ lý AI kiểu ChatGPT không có trong bảng vì chưa đo: cần trả tiền và cần gửi bài của sinh viên ra ngoài.

## Điều biết trước là PE sẽ thua

Cách "bài đúng gần nhất" luôn có gì đó để chỉ khi đã có người khác làm đúng, nên tỉ lệ có câu trả lời của nó gần 100%. Báo cáo phải
giữ dòng này.

## Ghi thêm sau lượt đo đầu (24/12/2026)

- Đo ra 21 đề chứ không phải 22: `is_leap_year` chỉ có một bản sai, và bản đó chạy lại thì khớp lời giải mẫu.
- Trong lúc soạn, lời giải mẫu được đối chiếu với các bài ĐÃ ĐẠT của sinh viên; chỗ lệch nhiều thì xem lại đề và máy chấm gốc rồi sửa phần
  nối (chữ hoa, số làm tròn, hai số kề bằng nhau). Việc này làm trước khi chạy phần chẩn đoán, và không đụng tới mã của trang.
- Bản đo có thêm một số không nằm trong bốn số trên: tính cả lỗi Python kèm số dòng mà trang in ngay dưới ví dụ.
- Bài PE chỉ được dòng thường là bài chỉ sai một chỗ, tức bài dễ. "Chỉ trúng" nói về những bài đó, không nói về mọi bài.
