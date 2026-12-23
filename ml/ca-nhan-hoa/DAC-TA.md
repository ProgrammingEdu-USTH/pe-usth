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

## Vòng 2, chốt TRƯỚC khi mở bốn quần thể mới

Vòng 1 mô hình trượt điều kiện 2 và 3 (`ket-qua/vong-1/`), web giữ luật. Mọi lựa chọn dưới đây chỉnh trên Q1 tới Q6 với hạt
giống khác, nên từ vòng này Q3 tới Q6 cũng là quần thể đã thấy. Chỉ Q7 tới Q10 được tính khi xét điều kiện.

### Đổi gì và vì sao

1. **Câu hỏi nhanh bắt người học tự gõ kết quả của một đoạn mã**, thay vì chọn đáp án. Đoán trúng còn 0 tới 8% thay vì 10 tới 35%
   (giả định, chưa đo trên người thật). Với câu chọn đáp án, bốn câu không đủ để mô hình nói chắc điều gì.
2. **Mô hình chính là kho người mẫu** (`kho_mau.py`) thay hồi quy logistic. Cùng một câu đúng có nghĩa khác nhau tuỳ những câu
   trước; cộng dồn từng dữ kiện không giữ được điều đó. Bản hồi quy vẫn nằm trong bảng.
3. **Dữ liệu học trải rộng hơn**: mỗi nhóm lệch một mức khác nhau và có 0 tới 80% người chưa biết gì (`rong`).
4. **Không bỏ bài chỉ vì lời khai.** Muốn bảo bỏ một cụm phải có ít nhất một câu làm đúng ở cụm đó hoặc ở thứ cần tới nó, và
   con số phải quá 0,8. Điểm hoà vốn của tỉ lệ 3:1 là 0,75; phần dôi để chừa chỗ cho việc người thật khác người mẫu.
5. **Thêm đối thủ "Luật có kiểm"**: chỉ bỏ bài khi đã có câu đúng đỡ, không cần mô hình. Đây là luật web sẽ chạy nếu mô hình trượt.
6. **Thêm "Kho người mẫu không biết đồ thị"**: người mẫu chỉ lấy từ Q2, nơi đồ thị không có vai trò, để biết đồ thị góp bao nhiêu.
7. Năm câu hỏi thay vì bốn.

### Quần thể chỉ để đo

| Quần thể | Người viết | Nội dung được giao |
|---|---|---|
| Q7 sau kỳ một | Tác giả độc lập thứ hai | Sinh viên vừa xong kỳ một, có môn nhập môn lập trình |
| Q8 nhiều ngành | Tác giả độc lập thứ hai | Lớp trộn nhiều ngành |
| Q9 trả lời cẩu thả | Tác giả độc lập thứ ba | Có người đoán bừa, có người nhờ AI hoặc bạn trả lời hộ |
| Q10 khoảng cách lớn | Tác giả độc lập thứ ba | Phần lớn mới tinh, một số ít đã giỏi |

Hai tác giả chỉ biết giao diện hàm và đồ thị, không đọc mã mô hình. Người viết mô hình chưa mở hai tệp đó. Q9 khai mức đoán trúng
cho câu CHỌN ĐÁP ÁN; đổi sang câu phải gõ thì nhân 0,15 cho người đoán bừa (mức khai không quá 0,5) và giữ nguyên cho người nhờ
trả lời hộ (trên 0,5).

### Điều kiện, đo với năm câu hỏi

1. **Brier**: mọi cách dùng cùng năm câu do luật chọn; mô hình thấp hơn luật chỉnh mức ở ít nhất 3 trong 4 quần thể, khoảng tin
   cậy không chứa 0.
2. **Chi phí 3:1 đo như lúc chạy thật**: luật hỏi theo cách của luật, mô hình tự chọn câu hỏi. Ở từng quần thể, so với luật nào
   tốt hơn trong hai luật (chỉnh mức, có kiểm); thấp hơn ở ít nhất 3 trong 4, khoảng tin cậy không chứa 0.
3. **Bỏ nhầm** như lúc chạy thật: trung bình bốn quần thể không quá 15% số bài được bảo bỏ, không quần thể nào quá 25% (từ mức đó
   trở lên thì bỏ bài không còn lợi), và mỗi quần thể ít bài bỏ nhầm hơn luật có kiểm.
4. **ECE** trên phần để dành của đúng hỗn hợp đã học không quá 0,03.

Chỉ chạy một lần. Trượt thì web chạy bằng luật có kiểm và bảng vẫn công bố nguyên.

Nới so với vòng 1: điều kiện 3 trước đây đòi 15% ở MỌI quần thể. Trên quần thể gần như không ai biết gì, vài bài lẻ đủ đẩy tỉ lệ
quá 15% dù số bài rất ít, nên nay là trung bình, kèm trần 25% cho từng quần thể. Bảng vẫn in tỉ lệ của từng quần thể.

## Vòng 3, chốt TRƯỚC khi mở Q11 tới Q14

Vòng 2 mô hình trượt điều kiện 2 và 3 (`ket-qua/vong-2/`): thua ở Q9, nơi có người nhờ AI hoặc bạn trả lời hộ, và hoà ở Q8. Từ
đây Q1 tới Q10 đều là quần thể đã thấy.

### Đổi gì và vì sao

1. **Mô hình giữ sẵn khả năng 5% là câu trả lời do người khác làm hộ.** Người đúng hết mọi câu khó tin so với phần đã khai thì
   khả năng đó lớn lên và các con số được kéo về mức chưa hỏi gì. 5% là lựa chọn của nhóm.
2. **Người mẫu lấy từ cả mười quần thể đã thấy** thay vì chỉ Q1 và Q2. Ở nhiều quần thể, làm được bài cuối của một cụm không kéo
   theo cả cụm; mô hình cần thấy điều đó.
3. **Ngưỡng bỏ bài về đúng điểm hoà vốn 0,75**: phần dôi 0,05 của vòng 2 nay do hai thay đổi trên lo. Khoá thứ hai (phải có câu đúng
   đỡ) giữ nguyên.
4. **Trượt thì web không tự bảo bỏ bài nào**, thay cho "luật có kiểm" đã ghi ở vòng 2: bảng vòng 2 cho thấy luật đó tệ hơn không
   bỏ bài nào ở cả bốn quần thể mới.

### Quần thể chỉ để đo

| Quần thể | Người viết | Nội dung được giao |
|---|---|---|
| Q11 năm hai, năm ba | Tác giả độc lập thứ tư | Muốn đi thực tập, học chắp vá, đã quên một phần |
| Q12 lớp thử thật | Tác giả độc lập thứ tư | Hình dung trung thực nhất về một lớp thử 20 tới 60 sinh viên tình nguyện |
| Q13 nhờ AI viết mã | Tác giả độc lập thứ năm | Khai làm được vì từng nộp bài chạy được, tự viết thì không vững |
| Q14 chuyển ngôn ngữ | Tác giả độc lập thứ năm | Đã biết ngôn ngữ khác hoặc bảng tính, vấp cú pháp Python, SQL |

Cả bốn tự khai mức đoán trúng và trượt tay cho câu phải tự gõ, dùng nguyên. "Tác giả độc lập" là các lượt làm việc riêng của trợ lý
AI, mỗi lượt chỉ nhận đề bài và giao diện hàm; không phải người thật và không phải chuyên gia giáo dục.

### Điều kiện

Bốn điều kiện của vòng 2 giữ nguyên, tính trên Q11 tới Q14. Thêm một ý vào điều kiện 2: **không quần thể nào mô hình tệ hơn luật
rõ rệt** (khoảng tin cậy nằm trọn trên 0). Chỉ chạy một lần, 30 nhóm × 30 người mỗi quần thể.
