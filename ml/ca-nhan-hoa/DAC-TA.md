# Đặc tả, chốt TRƯỚC khi chạy phép đo

Tệp này được commit trước lượt huấn luyện đầu tiên. Đổi một tiêu chí sau khi đã thấy số thì phải ghi vào mục "Thay đổi"
ở cuối, kèm lý do. Mọi con số dưới đây là lựa chọn của nhóm, trừ chỗ ghi nguồn.

## Mô hình trả lời câu nào

Cho một người học vừa khai khảo sát, trả lời vài câu hỏi nhanh và có thể đã học vài bài: **khả năng người đó đã nắm từng
cụm bài là bao nhiêu**. Cụm là một đoạn tối đa 8 bài liền nhau trong cùng một học phần.

Mô hình KHÔNG quyết định gợi ý. Luật ở `frontend/src/lib/ho-so/goi-y.ts` giữ điều kiện học trước, cách chấm điểm và câu lý do.

## Dữ liệu: giả lập, chưa có người thật

Người học giả do mã sinh ra, tham số đặt bằng tay trong khoảng rộng, **chưa khớp với người thật nào**. Kết quả ở đây chỉ trả
lời "phương pháp có chạy đúng và có chịu được khi giả định sai không", không trả lời "sinh viên học tốt hơn không".

| Quần thể | Giả định | Dùng để |
|---|---|---|
| Q1 theo đồ thị | Chỉ biết cụm khi đã biết mọi cụm nó cần | Huấn luyện |
| Q2 theo năng lực | Năng lực từng mảng so với độ khó, không theo đồ thị | Huấn luyện |
| Q3 đồ thị sai | 10 tới 30% quan hệ học trước bị bỏ hoặc đảo | Chỉ để đo |
| Q4 khai sai | Khai quá hoặc khai thiếu nhiều, lệch theo năm học và mục tiêu | Chỉ để đo |
| Q5 tự học lỗ chỗ | Quần thể do người khác viết, chỉ biết giao diện hàm, không đọc mã mô hình | Chỉ để đo |
| Q6 gần như người mới | Phần lớn chưa biết gì, giống đợt thử với sinh viên mới | Chỉ để đo |

Q3 tới Q6 không được mở ra xem trước khi mô hình chốt. Trong Q1 và Q2, chia theo NGƯỜI và theo NHÓM THAM SỐ, không chia theo dòng.

## So với gì

1. **Đoán theo tỉ lệ chung**: mỗi mảng một con số.
2. **Luật tay**: đúng bộ mức đang chạy trong `goi-y.ts`, cộng suy luận theo đồ thị từ câu hỏi nhanh.
3. **Luật chỉnh mức**: cùng các trường hợp của luật tay, nhưng con số từng mức học từ cùng dữ liệu với mô hình. Đây là đối thủ chính.
4. **Mô hình bỏ đồ thị**: cùng mô hình, bỏ mọi bằng chứng suy qua quan hệ học trước.
5. **Mô hình**: hồi quy logistic, khoảng 25 hệ số.

## Đo gì

Ở mức bài học, chỉ tính bài chưa có kết quả trực tiếp:

- **Brier** và **log loss** của xác suất;
- **ECE** 10 khoảng bằng nhau: nói 70% thì có đúng khoảng 70% không;
- **Bỏ nhầm**: số bài trên lộ trình bị bảo bỏ qua mà thật ra chưa nắm, trung bình mỗi người;
- **Học thừa**: số bài bắt học mà thật ra đã nắm, trung bình mỗi người;
- **Chi phí** = 3 × bỏ nhầm + học thừa. Tỉ lệ 3:1 là lựa chọn, không phải kết quả nghiên cứu; báo thêm 1:1 và 5:1.

Khoảng tin cậy 95% lấy bằng bootstrap theo NHÓM THAM SỐ (1 000 lần), trên hiệu số mô hình trừ luật chỉnh mức. [đổi, xem cuối]

## Khi nào thì dùng mô hình

Mặc định dùng luật. Chỉ thay bằng mô hình khi CẢ BỐN điều sau đúng, đo với 4 câu hỏi nhanh:

1. Brier thấp hơn luật chỉnh mức ở ít nhất 3 trong 4 quần thể chỉ để đo, khoảng tin cậy không chứa 0;
2. Chi phí 3:1 thấp hơn ở ít nhất 3 trong 4 quần thể đó, khoảng tin cậy không chứa 0;
3. Ở mọi quần thể: trong số bài được bảo bỏ qua, không quá 15% là bỏ nhầm; và số bài bỏ nhầm mỗi người không nhiều hơn
   luật đang chạy trên web (bỏ theo lời khai, không kiểm); [đổi, xem cuối]
4. ECE trên phần để dành của hỗn hợp Q1 và Q2, tức đúng thế giới mà mô hình đã học, không quá 0,03. Điều này chỉ nói mã
   chạy đúng. [đổi, xem cuối]

Trượt một điều thì web chạy bằng luật, và bảng kết quả vẫn công bố nguyên như vậy.

## Khi có dữ liệu thật

Dữ liệu giả lập thành tiên nghiệm có trọng số nhỏ và khai trước: tổng trọng số bằng số hệ số của mô hình (tau = p, theo
cách "catalytic prior", arXiv 2208.14123). Luôn báo kèm kết quả khi không dùng dữ liệu giả lập. Bản mới chỉ thay bản cũ khi
đoán đúng hơn trên những NGƯỜI chưa dùng để chỉnh. Cần một sự đồng ý riêng cho việc dùng câu trả lời để chỉnh mô hình.

## Thay đổi

Mọi dòng dưới đây sửa khi mới chỉ thấy số của Q1 và Q2 (phần để dành khi huấn luyện). Q3 tới Q6 chưa chạy lần nào.

1. **Điều kiện 3.** Bản đầu so số bài bỏ nhầm với luật chỉnh mức. Chạy thử thì luật đó gần như không bảo ai bỏ bài nào (0 tới
   0,6 bài mỗi người), nên "bỏ nhầm ít" là vì không làm gì, và mọi cách có ích đều trượt. Đổi sang tỉ lệ bỏ nhầm trong số
   bài được bảo bỏ, và so với luật đang chạy thật trên web.
2. **Bootstrap** theo nhóm tham số thay vì theo người: người cùng nhóm chung tham số nên không độc lập, lấy theo người cho
   khoảng tin cậy hẹp hơn thật.
3. **Cách hỏi.** Bảng chính cho mọi cách đoán dùng CÙNG bốn câu hỏi do luật chọn, để chỉ so phần đoán. Mô hình tự chọn câu
   hỏi là một dòng riêng. Người mới, chưa học bài nào trên web.

4. **Điều kiện 3 đo ở cấu hình sẽ chạy trên web**, tức mô hình tự chọn câu hỏi. Điều kiện 1 và 2 giữ ở bảng cùng câu hỏi.
5. **Điều kiện 4** đo trên hỗn hợp Q1 và Q2 thay vì từng quần thể: một mô hình học từ cả hai không thể biết mình đang gặp
   quần thể nào, nên lệch ở từng quần thể là lệch tỉ lệ nền, không phải lỗi mã. ECE từng quần thể vẫn in ra trong bảng.

Thêm hai dữ kiện vào mô hình (đúng, sai ở cụm khác cùng mảng; đúng, sai ở mảng khác) và bỏ hai dữ kiện gần như bằng 0,
cũng chỉ dựa trên phần để dành của Q1 và Q2.
