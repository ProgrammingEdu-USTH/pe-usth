<!-- Sinh bằng: node scripts/chan-doan-that/do.mjs. Đừng sửa tay. -->
# Chẩn đoán lỗi trên 917 bài sai thật

Bài của sinh viên năm đầu một trường ở Mỹ (ProgFeed, CC BY 4.0), 21 đề. **Không phải người học PE.** Định nghĩa: [DAC-TA.md](../DAC-TA.md).

| Cách | Đưa ra một đầu vào làm mã sai | Nói được kiểu sai hoặc chỉ được dòng | Dòng chỉ ra trúng chỗ chính người đó đã sửa | Cần gì |
|---|---|---|---|---|
| **PE, Đấu trường** | 917/917 = 100,0% | 237/917 = 25,8% | 88,0% (chỉ bừa: 32,3%; 126 bài) | lời giải mẫu |
| Thông báo lỗi của Python | không | 227/917 = 24,8% | 75,8% (chỉ bừa: 47,5%; 215 bài) | không cần gì |
| Chấm đúng/sai với bài thử cố định (kiểu Gradescope) | 912/917 = 99,5% | không | không chỉ dòng | bài thử |
| So với bài đúng gần nhất của người khác (phỏng theo Refactory, CLARA) | không | 917/917 = 100,0% | 51,4% (chỉ bừa: 43,0%; 809 bài) | nhiều bài đúng của cùng đề |

- **Gọi được tên:** 237/917 = 25,8%, khoảng tin cậy 95% từ 23,1% tới 28,8%. Trong đó 100 bài nói được kiểu sai, 137 bài chỉ được dòng.
  Các bài còn lại máy nói "chưa chắc" và chỉ đưa ví dụ.
  Tính cả lỗi Python kèm số dòng mà trang in ngay dưới ví dụ thì có 419/917 = 45,7% bài.
- **Ví dụ của PE nhỏ hơn** đầu vào làm sai đầu tiên của bài thử cố định ở 591/912 = 64,8% bài (độ lớn giữa 11 so với 17).
- **Số dòng phải đọc:** giữa là 1 dòng với PE, 7 dòng với cách so bài gần nhất.
- **Chỗ PE thua:** cách so với bài đúng gần nhất có câu trả lời cho nhiều bài hơn hẳn. Đổi lại nó cần sẵn bài đúng của người khác.
- **Thời gian giữa** trên máy đo: 51 ms để chấm và tìm ví dụ, 251 ms để tìm dòng (95% dưới 980 ms).
- Không tính vào bảng: 49 lượt nộp sai cú pháp; 60 bài chạy lại thì khớp lời giải mẫu; 5 bài dùng thứ Đấu trường không cho.
- Chưa so với trợ lý AI kiểu ChatGPT.

| Đề | Bài sai | Gọi được tên |
|---|---|---|
| average_prices | 53 | 15 |
| average_scores | 69 | 13 |
| classify_by_angles | 102 | 16 |
| classify_by_edges | 77 | 22 |
| classify_by_length | 11 | 4 |
| combine_lists | 38 | 2 |
| count_bigrams | 36 | 8 |
| count_strings | 24 | 15 |
| count_words | 20 | 6 |
| filter_positive | 4 | 3 |
| get_names | 59 | 5 |
| is_edge_sorted | 10 | 2 |
| is_prime | 73 | 30 |
| is_zigzag | 70 | 14 |
| list_leap_years | 8 | 5 |
| longest_zigzag_from_start | 23 | 1 |
| max_recursive | 35 | 9 |
| merge_dicts | 8 | 3 |
| pyramid | 132 | 57 |
| sum_lists_recursive | 41 | 3 |
| zigzag_lengths_from_all_starts | 24 | 4 |
