# Đặc tả, chốt TRƯỚC khi mở tập thử

Tệp này và mã được commit trước lần chạy đầu tiên trên tập thử. Đổi điều gì sau khi đã thấy số thì ghi vào mục "Thay đổi".

## Câu hỏi

Biết các lần làm trước của một người, có đoán được họ làm đúng ngay lần đầu câu kế tiếp không, và một mô hình học từ dữ liệu có
đoán hơn hai cách đơn giản không: luật PE đang dùng, và Elo (một con số về sức, cộng trừ sau mỗi lần làm).

## Dữ liệu

ProgFeed (https://github.com/umass-ml4ed/progFeed-dataset-public, CC BY 4.0), ghim commit và sha256 trong `nap.py`. Bài làm có máy
chấm của sinh viên nhập môn Python một trường ở Mỹ, kỳ thu 2025, những người đồng ý cho dùng. **Không phải người học PE**, và dạng
câu khác PE. Dữ liệu không chép vào repo vì có mã của sinh viên (đã ẩn danh).

- Một lần làm = lần nộp ĐẦU của một người ở một câu. Đúng = qua hết phép thử ngay lần đó.
- Giữ câu có từ 50 người làm, người có từ 5 lần làm. Bỏ hai phép thử chỉ xem có tệp và có ghi tên.
- Phần (chủ đề) = số của bài lab.
- Dữ kiện của một lần làm chỉ lấy từ lần nộp trước đó. Các câu nộp cùng lúc không nhìn nhau.

## Chia người

Xếp người theo sha256 của `pe-t8-` + mã người. 100 người đầu là **tập thử**, mở một lần. Phần còn lại là tập học: độ khó của câu,
hệ số hồi quy và mọi lựa chọn mô hình chỉ lấy từ đây.

Điều phải nói thẳng: một thread khác của dự án đã đo Elo, độ khó và hồi quy trên TOÀN BỘ dữ liệu này trước, và tôi đã đọc bảng đó.
Nên tập thử này không "mù" với các cách so sánh, chỉ mù với mô hình ứng viên. Phép thử mù thật sự phải là người học PE.

## Bốn cách đoán

Cả bốn đều biết độ khó của câu và qua cùng một bước hồi quy logistic, nên chênh lệch chỉ còn là phần hiểu người học.

1. **Chỉ biết câu nào khó.** Không biết gì về người học.
2. **Luật của PE.** Đúng các mức trong `goi-y.ts`: lần gần nhất trong cùng phần đúng thì 0,9, sai thì 0,35. Chưa làm thì 0,6.
   Đây là bản phỏng theo: web xét từng bài học, còn ProgFeed không có bài học nên xét từng bài lab. [thêm, xem cuối]
3. **Elo.** Hệ số 0,5, không giảm dần. Chọn trên tập học; mạnh hơn bản giảm dần mà thread kia dùng, nên là đối thủ khó hơn.
4. **Mô hình ứng viên.** Hồi quy trên ba dữ kiện: Elo, sức trung bình của mọi lần làm, và phải nộp sai thêm bao nhiêu lần mới sửa
   xong những câu từng sai. Tổng cộng 5 hệ số.

Đã thử thêm trên tập học và bỏ vì không giúp gì: điểm từng phép thử thay cho đúng/sai, kết quả riêng của cùng chủ đề, độ gần giữa
các chủ đề, tương quan giữa từng cặp câu, số bài bỏ qua.

## Đo gì

- **Trong từng câu**: AUC giữa những người cùng làm một câu, trung bình có trọng số. Đây là phần hiểu người học.
- **AUC chung**: phần lớn điểm đến từ việc biết câu nào khó, nên không dùng để kết luận.
- **Log loss** và **ECE** (10 khoảng).
- **Chọn 3 câu nên luyện** sau 10 lần làm đầu: bao nhiêu phần trăm là câu người đó sai thật. Chỉ để xem, không phải điều kiện.

Khoảng tin cậy 95%: lấy mẫu lại 2 000 lần theo NGƯỜI, so theo cặp.

## Khi nào mô hình được thay luật trên web

Cả bốn điều:

1. Hơn Elo: hiệu log loss dưới 0 VÀ hiệu "trong từng câu" trên 0, cả hai khoảng tin cậy không chứa 0.
2. Hơn luật của PE, cùng cách tính.
3. ECE không quá 0,05.
4. Đo trên người học PE đã đồng ý cho việc này, ít nhất 100 người, trung vị 20 lần làm.

Điều 4 luôn trượt với ProgFeed, nên lần chạy này KHÔNG THỂ đưa mô hình lên web dù số đẹp tới đâu.

## Dự đoán trước khi mở tập thử

Trên tập học (kiểm chéo theo người, 8 lượt): trong từng câu, luật của PE 0,518, Elo 0,613, ứng viên 0,626; log loss 0,5054, 0,4913 và
0,4907. Tôi đoán ứng viên hơn luật của PE rõ ràng, nhưng không tách được khỏi Elo với 100 người.

## Thay đổi

1. **Bảng "chọn 3 câu nên luyện"**, sửa sau lần chạy đầu. Bản đầu xếp các câu còn lại theo xác suất tính ở thời điểm làm TỪNG câu,
   tức cách chọn được biết cả kết quả sau lúc phải chọn. Bảng khi đó ra Elo 37,7%, mô hình 37,0%, độ khó 49,8%, là số vô nghĩa.
   Nay dừng ở một thời điểm rồi mới chọn. Bảng này không nằm trong điều kiện nào; các số khác không đổi.
2. **Ghi rõ "Luật của PE" là bản phỏng theo**, và đổi tên dòng đó trong bảng. Cách tính không đổi.
