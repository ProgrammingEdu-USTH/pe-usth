<!-- Sinh bởi chay.py. Đừng sửa tay. -->
# Đoán lần làm đầu trên bài làm thật

Dữ liệu: ProgFeed. KHÔNG phải người học PE. 214 người, 45 câu, 6612 lần làm đầu, 73,2% đúng ngay.
Học trên 114 người, đo một lần trên 100 người khác (3092 lần làm).

| Cách đoán | Trong từng câu | AUC chung | Log loss (thấp hơn là tốt) | ECE |
|---|---|---|---|---|
| Chỉ biết câu nào khó | 0,500 (0,500 tới 0,500) | 0,749 (0,728 tới 0,770) | 0,506 (0,478 tới 0,534) | 0,029 |
| Luật của PE, phỏng theo | 0,520 (0,500 tới 0,542) | 0,750 (0,730 tới 0,771) | 0,505 (0,477 tới 0,533) | 0,026 |
| Elo | 0,594 (0,561 tới 0,623) | 0,758 (0,737 tới 0,779) | 0,498 (0,471 tới 0,524) | 0,014 |
| Mô hình ứng viên | 0,600 (0,565 tới 0,632) | 0,760 (0,738 tới 0,781) | 0,497 (0,471 tới 0,523) | 0,023 |

"Trong từng câu" so những người cùng làm một câu, nên 0,5 nghĩa là không biết gì về người học. Trong ngoặc là khoảng tin
cậy 95%, lấy mẫu lại theo người.

| Mô hình ứng viên trừ đi | Trong từng câu | Log loss |
|---|---|---|
| Chỉ biết câu nào khó | 0,0999 (0,0648 tới 0,1317) | -0,0088 (-0,0177 tới -0,0003) |
| Luật của PE, phỏng theo | 0,0795 (0,0427 tới 0,1154) | -0,0078 (-0,0168 tới 0,0006) |
| Elo | 0,0061 (-0,0050 tới 0,0176) | -0,0004 (-0,0027 tới 0,0017) |

## Chọn 3 câu nên luyện, sau 10 lần làm đầu (98 người)

| Cách chọn | Trong 3 câu chọn ra, tỉ lệ câu người đó sai thật |
|---|---|
| Chỉ biết câu nào khó | 50,3% |
| Luật của PE, phỏng theo | 50,7% |
| Elo | 50,3% |
| Mô hình ứng viên | 50,3% |
| Chọn bừa | 23,9% |

Elo và mô hình ứng viên luôn chọn đúng danh sách của độ khó: sức của một người cộng đều vào mọi câu nên không đổi thứ tự.
Chúng nói được người học HỢP MỨC KHÓ NÀO, không nói được nên luyện CÂU NÀO.

## Có được thay luật trên web không

- TRƯỢT: Hơn Elo ở cả hai thước, khoảng tin cậy không chứa 0 (trong từng câu: chưa, log loss: chưa).
- TRƯỢT: Hơn luật của PE ở cả hai thước, khoảng tin cậy không chứa 0 (trong từng câu: có, log loss: chưa).
- ĐẠT: Nói 70% thì đúng khoảng 70% (ECE không quá 0,05).
- TRƯỢT: Người học PE đã đồng ý, ít nhất 100 người, trung vị 20 lần làm.

**KHÔNG. Web tiếp tục chạy bằng luật.**
