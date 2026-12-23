# Kết quả đo trên người học GIẢ LẬP, vòng 2

Tệp do `chay.py` sinh ra, đừng sửa tay. Không dòng nào ở đây đến từ người thật, và không con số nào ở đây nói rằng sinh
viên học tốt hơn. Cách đo và điều kiện chốt trước ở `../DAC-TA.md`. Vòng 1, vòng mà mô hình trượt, ở `vong-1/`.

**Kết luận theo điều kiện đã chốt: mô hình CHƯA được dùng, web chạy bằng luật có kiểm.**

- 1 Brier: đạt (Q7 sau kỳ một, Q8 nhiều ngành, Q10 khoảng cách lớn)
- 2 Chi phí như lúc chạy thật: TRƯỢT (Q7 sau kỳ một, Q10 khoảng cách lớn)
- 3 Bỏ nhầm: TRƯỢT (Q10 khoảng cách lớn)
- 4 ECE trên hỗn hợp đã học: đạt (0,019)

## Như lúc chạy thật, 5 câu hỏi

Luật hỏi theo cách của luật, mô hình tự chọn câu hỏi. Hiệu số là mô hình trừ luật tốt hơn trong hai luật, kèm khoảng tin cậy
95%; âm là mô hình tốt hơn. Chi phí 3:1 nghĩa là bỏ nhầm một bài chưa nắm tệ bằng ba lần học thừa một bài đã nắm.

| Quần thể | So với | Chi phí 3:1 | Chi phí 1:1 | Chi phí 5:1 | Được bỏ (bài/người) | Trong đó bỏ nhầm |
|---|---|---|---|---|---|---|
| Q9 trả lời cẩu thả | Luật chỉnh mức | +3,9 [2,7; 5,0] | -1,6 [-2,1; -1,1] | +0,8 [0,3; 1,2] | 7,5 | 40% |
| Q8 nhiều ngành | Luật chỉnh mức | +0,0 [-0,5; 0,5] | -3,6 [-4,2; -3,1] | -0,1 [-0,4; 0,1] | 5,9 | 27% |
| Q7 sau kỳ một | Luật chỉnh mức | -0,3 [-0,6; -0,0] | -1,1 [-1,3; -0,9] | -0,2 [-0,3; -0,1] | 1,9 | 25% |
| Q10 khoảng cách lớn | Luật chỉnh mức | -2,4 [-2,9; -1,9] | -3,5 [-4,0; -3,0] | -0,5 [-0,7; -0,4] | 3,9 | 11% |
| Q5 tự học lỗ chỗ (đã thấy khi chỉnh) | Luật chỉnh mức | -0,1 [-0,4; 0,2] | -1,6 [-1,9; -1,3] | -0,2 [-0,3; -0,1] | 2,8 | 26% |
| Q6 gần như người mới (đã thấy khi chỉnh) | Luật chỉnh mức | -0,5 [-0,8; -0,3] | -1,1 [-1,4; -0,8] | -0,2 [-0,3; -0,1] | 1,1 | 16% |
| Q3 đồ thị sai (đã thấy khi chỉnh) | Luật chỉnh mức | -3,0 [-4,1; -1,9] | -3,8 [-5,2; -2,5] | -1,0 [-1,5; -0,6] | 4,6 | 13% |
| Q4 khai sai (đã thấy khi chỉnh) | Luật có kiểm | -3,3 [-4,8; -1,7] | +2,6 [1,8; 3,4] | -9,1 [-12,3; -6,1] | 9,5 | 11% |
| Q1 theo đồ thị (đã thấy khi chỉnh) | Luật có kiểm | -4,5 [-6,0; -2,8] | +0,5 [-0,1; 1,1] | -7,9 [-10,8; -4,6] | 9,7 | 9% |
| Q2 theo năng lực (đã thấy khi chỉnh) | Luật có kiểm | -5,9 [-7,8; -4,1] | +3,5 [2,7; 4,3] | -13,9 [-17,5; -10,4] | 12,7 | 11% |

## Cùng năm câu hỏi, chỉ so phần đoán

Hiệu số Brier, mô hình trừ luật chỉnh mức.

| Quần thể | Brier |
|---|---|
| Q9 trả lời cẩu thả | +0,035 [0,027; 0,043] |
| Q8 nhiều ngành | -0,026 [-0,030; -0,021] |
| Q7 sau kỳ một | -0,003 [-0,005; -0,002] |
| Q10 khoảng cách lớn | -0,030 [-0,034; -0,025] |
| Q5 tự học lỗ chỗ | -0,010 [-0,013; -0,007] |
| Q6 gần như người mới | -0,005 [-0,008; -0,002] |
| Q3 đồ thị sai | -0,016 [-0,025; -0,007] |
| Q4 khai sai | -0,074 [-0,085; -0,064] |
| Q1 theo đồ thị | -0,065 [-0,076; -0,053] |
| Q2 theo năng lực | -0,099 [-0,113; -0,086] |

## Q9 trả lời cẩu thả

Trung bình một người nắm 4,9% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,135 | 0,075 | 0,0 | 0,0 | 14,4 | 14,4 |
| Luật tin lời khai | 0,180 | 0,167 | 20,2 | 10,8 | 5,0 | 37,3 |
| Luật chỉnh mức | 0,127 | 0,071 | 0,0 | 0,0 | 14,4 | 14,4 |
| Luật có kiểm | 0,127 | 0,071 | 18,6 | 9,7 | 5,5 | 34,7 |
| Hồi quy logistic | 0,137 | 0,041 | 1,7 | 0,9 | 13,6 | 16,3 |
| Kho người mẫu không biết đồ thị | 0,165 | 0,096 | 5,0 | 3,3 | 12,6 | 22,5 |
| Kho người mẫu | 0,162 | 0,093 | 5,9 | 3,8 | 12,4 | 23,9 |
| Kho người mẫu, tự chọn câu hỏi | 0,139 | 0,091 | 7,5 | 3,0 | 9,2 | 18,3 |

## Q8 nhiều ngành

Trung bình một người nắm 12,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,206 | 0,110 | 0,0 | 0,0 | 21,6 | 21,6 |
| Luật tin lời khai | 0,187 | 0,111 | 19,1 | 7,6 | 10,0 | 32,7 |
| Luật chỉnh mức | 0,188 | 0,109 | 0,0 | 0,0 | 21,6 | 21,6 |
| Luật có kiểm | 0,188 | 0,109 | 18,2 | 7,1 | 10,4 | 31,7 |
| Hồi quy logistic | 0,164 | 0,074 | 0,9 | 0,2 | 20,8 | 21,4 |
| Kho người mẫu không biết đồ thị | 0,165 | 0,040 | 3,2 | 1,1 | 19,4 | 22,6 |
| Kho người mẫu | 0,162 | 0,044 | 3,6 | 1,1 | 19,1 | 22,4 |
| Kho người mẫu, tự chọn câu hỏi | 0,166 | 0,052 | 5,9 | 1,6 | 16,9 | 21,6 |

## Q7 sau kỳ một

Trung bình một người nắm 3,1% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,086 | 0,088 | 0,0 | 0,0 | 8,1 | 8,1 |
| Luật tin lời khai | 0,114 | 0,136 | 7,9 | 4,1 | 4,3 | 16,7 |
| Luật chỉnh mức | 0,083 | 0,057 | 0,0 | 0,0 | 8,1 | 8,1 |
| Luật có kiểm | 0,083 | 0,057 | 7,5 | 3,8 | 4,4 | 15,9 |
| Hồi quy logistic | 0,080 | 0,019 | 0,0 | 0,0 | 8,1 | 8,1 |
| Kho người mẫu không biết đồ thị | 0,082 | 0,037 | 0,3 | 0,1 | 7,9 | 8,3 |
| Kho người mẫu | 0,080 | 0,029 | 0,4 | 0,1 | 7,8 | 8,2 |
| Kho người mẫu, tự chọn câu hỏi | 0,079 | 0,039 | 1,9 | 0,5 | 6,4 | 7,8 |

## Q10 khoảng cách lớn

Trung bình một người nắm 5,9% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,114 | 0,027 | 0,0 | 0,0 | 10,1 | 10,1 |
| Luật tin lời khai | 0,098 | 0,129 | 9,9 | 3,3 | 3,5 | 13,4 |
| Luật chỉnh mức | 0,091 | 0,081 | 0,0 | 0,0 | 10,1 | 10,1 |
| Luật có kiểm | 0,091 | 0,081 | 9,7 | 3,2 | 3,6 | 13,1 |
| Hồi quy logistic | 0,065 | 0,043 | 1,0 | 0,2 | 9,3 | 9,8 |
| Kho người mẫu không biết đồ thị | 0,065 | 0,045 | 2,0 | 0,3 | 8,4 | 9,4 |
| Kho người mẫu | 0,061 | 0,041 | 2,3 | 0,3 | 8,2 | 9,2 |
| Kho người mẫu, tự chọn câu hỏi | 0,062 | 0,037 | 3,9 | 0,4 | 6,4 | 7,7 |

## Q5 tự học lỗ chỗ

Trung bình một người nắm 4,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,099 | 0,056 | 0,0 | 0,0 | 9,1 | 9,1 |
| Luật tin lời khai | 0,113 | 0,140 | 9,9 | 4,7 | 3,9 | 17,9 |
| Luật chỉnh mức | 0,088 | 0,058 | 0,0 | 0,0 | 9,1 | 9,1 |
| Luật có kiểm | 0,088 | 0,058 | 9,5 | 4,3 | 4,0 | 17,1 |
| Hồi quy logistic | 0,078 | 0,021 | 0,4 | 0,1 | 8,8 | 9,0 |
| Kho người mẫu không biết đồ thị | 0,081 | 0,043 | 1,3 | 0,3 | 8,2 | 9,1 |
| Kho người mẫu | 0,078 | 0,039 | 1,4 | 0,3 | 8,1 | 9,1 |
| Kho người mẫu, tự chọn câu hỏi | 0,079 | 0,039 | 2,8 | 0,7 | 6,8 | 9,0 |

## Q6 gần như người mới

Trung bình một người nắm 5,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,078 | 0,084 | 0,0 | 0,0 | 5,8 | 5,8 |
| Luật tin lời khai | 0,123 | 0,166 | 7,7 | 5,4 | 3,4 | 19,6 |
| Luật chỉnh mức | 0,068 | 0,053 | 0,0 | 0,0 | 5,8 | 5,8 |
| Luật có kiểm | 0,068 | 0,053 | 7,2 | 4,9 | 3,5 | 18,3 |
| Hồi quy logistic | 0,063 | 0,013 | 0,0 | 0,0 | 5,8 | 5,8 |
| Kho người mẫu không biết đồ thị | 0,064 | 0,048 | 0,4 | 0,1 | 5,5 | 5,8 |
| Kho người mẫu | 0,063 | 0,043 | 0,5 | 0,1 | 5,4 | 5,8 |
| Kho người mẫu, tự chọn câu hỏi | 0,058 | 0,039 | 1,1 | 0,2 | 4,7 | 5,2 |

## Q3 đồ thị sai

Trung bình một người nắm 10,8% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,141 | 0,041 | 0,0 | 0,0 | 14,3 | 14,3 |
| Luật tin lời khai | 0,146 | 0,115 | 13,6 | 5,3 | 6,0 | 21,8 |
| Luật chỉnh mức | 0,124 | 0,057 | 0,0 | 0,0 | 14,3 | 14,3 |
| Luật có kiểm | 0,124 | 0,057 | 12,9 | 4,8 | 6,2 | 20,5 |
| Hồi quy logistic | 0,121 | 0,049 | 0,2 | 0,0 | 14,1 | 14,2 |
| Kho người mẫu không biết đồ thị | 0,113 | 0,019 | 1,3 | 0,2 | 13,3 | 13,9 |
| Kho người mẫu | 0,108 | 0,015 | 1,7 | 0,3 | 12,8 | 13,6 |
| Kho người mẫu, tự chọn câu hỏi | 0,106 | 0,041 | 4,6 | 0,6 | 9,6 | 11,3 |

## Q4 khai sai

Trung bình một người nắm 28,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,290 | 0,246 | 0,0 | 0,0 | 30,9 | 30,9 |
| Luật tin lời khai | 0,207 | 0,157 | 25,1 | 6,3 | 12,1 | 30,9 |
| Luật chỉnh mức | 0,248 | 0,219 | 0,0 | 0,0 | 30,9 | 30,9 |
| Luật có kiểm | 0,248 | 0,219 | 23,2 | 5,1 | 12,8 | 28,2 |
| Hồi quy logistic | 0,217 | 0,167 | 1,3 | 0,2 | 29,8 | 30,3 |
| Kho người mẫu không biết đồ thị | 0,174 | 0,056 | 5,6 | 0,7 | 26,0 | 28,1 |
| Kho người mẫu | 0,173 | 0,066 | 6,2 | 0,8 | 25,5 | 27,9 |
| Kho người mẫu, tự chọn câu hỏi | 0,181 | 0,048 | 9,5 | 1,1 | 21,8 | 25,0 |

## Q1 theo đồ thị

Trung bình một người nắm 18,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,225 | 0,151 | 0,0 | 0,0 | 23,7 | 23,7 |
| Luật tin lời khai | 0,152 | 0,100 | 20,1 | 4,5 | 8,2 | 21,8 |
| Luật chỉnh mức | 0,189 | 0,143 | 0,0 | 0,0 | 23,7 | 23,7 |
| Luật có kiểm | 0,189 | 0,143 | 19,4 | 4,2 | 8,5 | 21,2 |
| Hồi quy logistic | 0,154 | 0,111 | 1,3 | 0,1 | 22,5 | 22,8 |
| Kho người mẫu không biết đồ thị | 0,132 | 0,035 | 4,6 | 0,5 | 19,6 | 21,1 |
| Kho người mẫu | 0,124 | 0,034 | 5,5 | 0,5 | 18,7 | 20,4 |
| Kho người mẫu, tự chọn câu hỏi | 0,122 | 0,032 | 9,7 | 0,9 | 14,1 | 16,7 |

## Q2 theo năng lực

Trung bình một người nắm 35,5% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,331 | 0,307 | 0,0 | 0,0 | 35,4 | 35,4 |
| Luật tin lời khai | 0,213 | 0,147 | 30,7 | 7,2 | 11,9 | 33,6 |
| Luật chỉnh mức | 0,278 | 0,270 | 0,0 | 0,0 | 35,4 | 35,4 |
| Luật có kiểm | 0,278 | 0,270 | 30,4 | 7,1 | 12,1 | 33,4 |
| Hồi quy logistic | 0,223 | 0,177 | 2,1 | 0,2 | 33,5 | 34,2 |
| Kho người mẫu không biết đồ thị | 0,176 | 0,060 | 8,5 | 0,9 | 27,8 | 30,5 |
| Kho người mẫu | 0,179 | 0,063 | 9,1 | 1,1 | 27,3 | 30,4 |
| Kho người mẫu, tự chọn câu hỏi | 0,184 | 0,072 | 12,7 | 1,3 | 23,5 | 27,5 |

## Hỏi thêm thì được gì

Chi phí 3:1 của mô hình tự chọn câu hỏi, theo số câu đã hỏi.

| Quần thể | 0 câu | 3 câu | 5 câu | 8 câu |
|---|---|---|---|---|
| Q9 trả lời cẩu thả | 15,3 | 15,6 | 18,3 | 23,4 |
| Q8 nhiều ngành | 23,0 | 22,1 | 21,6 | 20,9 |
| Q7 sau kỳ một | 8,8 | 8,0 | 7,8 | 7,6 |
| Q10 khoảng cách lớn | 10,8 | 8,6 | 7,7 | 7,1 |
| Q5 tự học lỗ chỗ | 9,9 | 9,3 | 9,0 | 8,8 |
| Q6 gần như người mới | 6,2 | 5,6 | 5,2 | 5,0 |
| Q3 đồ thị sai | 15,4 | 12,0 | 11,3 | 10,8 |
| Q4 khai sai | 33,0 | 27,7 | 25,0 | 21,6 |
| Q1 theo đồ thị | 25,4 | 19,3 | 16,7 | 14,6 |
| Q2 theo năng lực | 38,0 | 30,7 | 27,5 | 24,3 |

## Mô hình học được gì

1958 người mẫu khác nhau. Mỗi ô là tỉ lệ khi CHƯA nắm / khi ĐÃ nắm cụm.

| Dữ kiện | Tỉ lệ |
|---|---|
| Tự gõ đúng kết quả đoạn mã | 8% / 72% |
| Chọn đúng đáp án | 25% / 79% |
| Làm đúng ngay lần đầu khi học bài | 43% / 56% |
| Khai đã làm được việc `ham-vong-lap` | 12% / 64% |
| Khai đã làm được việc `numpy` | 13% / 48% |
| Khai đã làm được việc `pandas` | 12% / 43% |
| Khai đã làm được việc `sql-group-by` | 14% / 72% |
