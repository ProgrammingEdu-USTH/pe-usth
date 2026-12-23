# Kết quả đo trên người học GIẢ LẬP, vòng 3

Tệp do `chay.py` sinh ra, đừng sửa tay. Không dòng nào ở đây đến từ người thật, và không con số nào ở đây nói rằng sinh
viên học tốt hơn. Cách đo và điều kiện chốt trước ở `../DAC-TA.md`. Hai vòng trước, mô hình đều trượt, ở `vong-1/` và `vong-2/`.

**Kết luận theo điều kiện đã chốt: mô hình CHƯA được dùng, web chạy bằng luật và không tự bảo bỏ bài nào.**

- 1 Brier: TRƯỢT (không quần thể nào)
- 2 Chi phí như lúc chạy thật: TRƯỢT (không quần thể nào)
- 3 Bỏ nhầm: TRƯỢT (không quần thể nào)
- 4 ECE trên hỗn hợp đã học: đạt (0,006)

## Như lúc chạy thật, 5 câu hỏi

Luật hỏi theo cách của luật, mô hình tự chọn câu hỏi. Hiệu số là mô hình trừ luật tốt hơn trong hai luật, kèm khoảng tin cậy
95%; âm là mô hình tốt hơn. Chi phí 3:1 nghĩa là bỏ nhầm một bài chưa nắm tệ bằng ba lần học thừa một bài đã nắm.

| Quần thể | So với | Chi phí 3:1 | Chi phí 1:1 | Chi phí 5:1 | Được bỏ (bài/người) | Trong đó bỏ nhầm |
|---|---|---|---|---|---|---|
| Q13 nhờ AI viết mã | Luật chỉnh mức | +2,9 [1,9; 4,1] | -1,8 [-2,7; -1,0] | +1,0 [0,4; 1,6] | 6,0 | 39% |
| Q14 chuyển ngôn ngữ | Luật chỉnh mức | +2,6 [2,1; 3,2] | -0,1 [-0,5; 0,2] | +0,4 [0,1; 0,7] | 3,4 | 47% |
| Q11 năm hai, năm ba | Luật chỉnh mức | +2,1 [1,6; 2,6] | -2,2 [-2,7; -1,6] | +0,8 [0,5; 1,3] | 5,5 | 37% |
| Q12 lớp thử thật | Luật chỉnh mức | +0,9 [0,5; 1,5] | -1,3 [-1,7; -0,8] | +0,1 [-0,2; 0,4] | 3,3 | 36% |
| Q4 khai sai (đã thấy khi chỉnh) | Luật có kiểm | +0,7 [-1,4; 2,9] | +5,9 [4,5; 7,4] | -6,5 [-9,7; -3,1] | 5,8 | 10% |
| Q8 nhiều ngành (đã thấy khi chỉnh) | Luật chỉnh mức | +0,2 [-0,3; 0,7] | -3,2 [-3,7; -2,6] | -0,1 [-0,3; 0,2] | 4,6 | 28% |
| Q7 sau kỳ một (đã thấy khi chỉnh) | Luật chỉnh mức | -0,1 [-0,4; 0,2] | -1,1 [-1,3; -0,8] | -0,3 [-0,5; -0,1] | 2,1 | 28% |
| Q6 gần như người mới (đã thấy khi chỉnh) | Luật chỉnh mức | -0,3 [-0,6; -0,0] | -0,8 [-1,1; -0,4] | -0,2 [-0,4; -0,0] | 0,8 | 18% |
| Q5 tự học lỗ chỗ (đã thấy khi chỉnh) | Luật chỉnh mức | -0,4 [-0,7; -0,1] | -2,0 [-2,4; -1,6] | -0,4 [-0,6; -0,2] | 2,7 | 24% |
| Q9 trả lời cẩu thả (đã thấy khi chỉnh) | Luật chỉnh mức | -0,7 [-1,2; -0,1] | -2,7 [-3,2; -2,2] | -0,9 [-1,1; -0,7] | 3,6 | 25% |
| Q3 đồ thị sai (đã thấy khi chỉnh) | Luật chỉnh mức | -1,6 [-2,5; -0,9] | -2,8 [-3,9; -1,8] | -0,7 [-1,0; -0,3] | 2,2 | 12% |
| Q10 khoảng cách lớn (đã thấy khi chỉnh) | Luật chỉnh mức | -1,9 [-2,3; -1,5] | -2,9 [-3,4; -2,4] | -0,7 [-0,9; -0,5] | 2,4 | 7% |
| Q1 theo đồ thị (đã thấy khi chỉnh) | Luật có kiểm | -2,7 [-4,9; -0,2] | +1,8 [0,6; 2,9] | -8,6 [-12,1; -5,0] | 5,5 | 9% |
| Q2 theo năng lực (đã thấy khi chỉnh) | Luật có kiểm | -4,5 [-6,7; -2,1] | +5,0 [4,0; 6,1] | -15,8 [-19,5; -12,0] | 7,9 | 12% |

## Cùng năm câu hỏi, chỉ so phần đoán

Hiệu số Brier, mô hình trừ luật chỉnh mức.

| Quần thể | Brier |
|---|---|
| Q13 nhờ AI viết mã | +0,001 [-0,006; 0,008] |
| Q14 chuyển ngôn ngữ | +0,009 [0,006; 0,012] |
| Q11 năm hai, năm ba | +0,001 [-0,002; 0,005] |
| Q12 lớp thử thật | +0,004 [0,001; 0,006] |
| Q4 khai sai | -0,062 [-0,072; -0,051] |
| Q8 nhiều ngành | -0,026 [-0,030; -0,021] |
| Q7 sau kỳ một | -0,003 [-0,004; -0,002] |
| Q6 gần như người mới | -0,004 [-0,007; -0,001] |
| Q5 tự học lỗ chỗ | -0,012 [-0,014; -0,009] |
| Q9 trả lời cẩu thả | -0,005 [-0,008; -0,001] |
| Q3 đồ thị sai | -0,009 [-0,014; -0,004] |
| Q10 khoảng cách lớn | -0,029 [-0,033; -0,025] |
| Q1 theo đồ thị | -0,055 [-0,066; -0,046] |
| Q2 theo năng lực | -0,082 [-0,092; -0,073] |

## Q13 nhờ AI viết mã

Trung bình một người nắm 9,1% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,190 | 0,093 | 0,0 | 0,0 | 19,3 | 19,3 |
| Luật tin lời khai | 0,242 | 0,184 | 25,1 | 14,2 | 8,4 | 50,9 |
| Luật chỉnh mức | 0,179 | 0,079 | 0,0 | 0,0 | 19,3 | 19,3 |
| Luật có kiểm | 0,179 | 0,079 | 22,6 | 12,6 | 9,4 | 47,2 |
| Hồi quy logistic | 0,178 | 0,068 | 2,5 | 1,2 | 18,0 | 21,5 |
| Kho người mẫu không biết đồ thị | 0,187 | 0,082 | 4,1 | 2,1 | 17,3 | 23,5 |
| Kho người mẫu | 0,180 | 0,073 | 4,1 | 1,9 | 17,2 | 23,0 |
| Kho người mẫu, tự chọn câu hỏi | 0,173 | 0,066 | 6,0 | 2,4 | 15,1 | 22,2 |

## Q14 chuyển ngôn ngữ

Trung bình một người nắm 7,9% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,165 | 0,061 | 0,0 | 0,0 | 16,5 | 16,5 |
| Luật tin lời khai | 0,241 | 0,185 | 20,0 | 12,7 | 9,2 | 47,3 |
| Luật chỉnh mức | 0,165 | 0,066 | 0,0 | 0,0 | 16,5 | 16,5 |
| Luật có kiểm | 0,165 | 0,066 | 19,6 | 12,4 | 9,4 | 46,5 |
| Hồi quy logistic | 0,167 | 0,072 | 1,7 | 0,8 | 15,7 | 18,1 |
| Kho người mẫu không biết đồ thị | 0,178 | 0,095 | 1,7 | 0,9 | 15,8 | 18,5 |
| Kho người mẫu | 0,174 | 0,091 | 2,0 | 1,0 | 15,6 | 18,7 |
| Kho người mẫu, tự chọn câu hỏi | 0,167 | 0,072 | 3,4 | 1,6 | 14,4 | 19,2 |

## Q11 năm hai, năm ba

Trung bình một người nắm 7,7% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,162 | 0,066 | 0,0 | 0,0 | 18,1 | 18,1 |
| Luật tin lời khai | 0,206 | 0,165 | 25,1 | 13,6 | 6,6 | 47,5 |
| Luật chỉnh mức | 0,149 | 0,050 | 0,0 | 0,0 | 18,1 | 18,1 |
| Luật có kiểm | 0,149 | 0,050 | 24,2 | 13,0 | 6,9 | 46,0 |
| Hồi quy logistic | 0,148 | 0,031 | 2,0 | 0,8 | 16,9 | 19,4 |
| Kho người mẫu không biết đồ thị | 0,155 | 0,075 | 3,9 | 1,6 | 15,8 | 20,7 |
| Kho người mẫu | 0,150 | 0,061 | 4,0 | 1,6 | 15,7 | 20,5 |
| Kho người mẫu, tự chọn câu hỏi | 0,145 | 0,047 | 5,5 | 2,0 | 14,1 | 20,2 |

## Q12 lớp thử thật

Trung bình một người nắm 4,8% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,109 | 0,040 | 0,0 | 0,0 | 10,8 | 10,8 |
| Luật tin lời khai | 0,174 | 0,187 | 17,2 | 10,4 | 4,1 | 35,4 |
| Luật chỉnh mức | 0,103 | 0,044 | 0,0 | 0,0 | 10,8 | 10,8 |
| Luật có kiểm | 0,103 | 0,044 | 16,6 | 10,0 | 4,2 | 34,3 |
| Hồi quy logistic | 0,103 | 0,027 | 1,6 | 0,6 | 9,8 | 11,7 |
| Kho người mẫu không biết đồ thị | 0,111 | 0,074 | 1,6 | 0,6 | 9,8 | 11,8 |
| Kho người mẫu | 0,106 | 0,064 | 1,8 | 0,6 | 9,7 | 11,6 |
| Kho người mẫu, tự chọn câu hỏi | 0,101 | 0,058 | 3,3 | 1,2 | 8,3 | 11,8 |

## Q4 khai sai

Trung bình một người nắm 30,5% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,311 | 0,280 | 0,0 | 0,0 | 33,4 | 33,4 |
| Luật tin lời khai | 0,209 | 0,157 | 27,0 | 6,3 | 12,6 | 31,4 |
| Luật chỉnh mức | 0,262 | 0,248 | 0,0 | 0,0 | 33,4 | 33,4 |
| Luật có kiểm | 0,262 | 0,248 | 24,9 | 5,0 | 13,5 | 28,6 |
| Hồi quy logistic | 0,220 | 0,180 | 2,3 | 0,3 | 31,4 | 32,3 |
| Kho người mẫu không biết đồ thị | 0,194 | 0,115 | 3,3 | 0,4 | 30,5 | 31,8 |
| Kho người mẫu | 0,200 | 0,138 | 3,3 | 0,4 | 30,5 | 31,7 |
| Kho người mẫu, tự chọn câu hỏi | 0,211 | 0,131 | 5,8 | 0,6 | 27,5 | 29,3 |

## Q8 nhiều ngành

Trung bình một người nắm 11,9% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,200 | 0,106 | 0,0 | 0,0 | 20,9 | 20,9 |
| Luật tin lời khai | 0,182 | 0,108 | 19,1 | 7,7 | 9,5 | 32,6 |
| Luật chỉnh mức | 0,179 | 0,103 | 0,0 | 0,0 | 20,9 | 20,9 |
| Luật có kiểm | 0,179 | 0,103 | 18,1 | 7,2 | 10,0 | 31,5 |
| Hồi quy logistic | 0,158 | 0,062 | 1,7 | 0,5 | 19,7 | 21,0 |
| Kho người mẫu không biết đồ thị | 0,158 | 0,032 | 2,7 | 0,9 | 19,1 | 21,8 |
| Kho người mẫu | 0,153 | 0,034 | 3,0 | 1,0 | 18,9 | 21,8 |
| Kho người mẫu, tự chọn câu hỏi | 0,160 | 0,047 | 4,6 | 1,3 | 17,3 | 21,1 |

## Q7 sau kỳ một

Trung bình một người nắm 3,0% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,082 | 0,067 | 0,0 | 0,0 | 7,8 | 7,8 |
| Luật tin lời khai | 0,115 | 0,145 | 8,4 | 4,5 | 3,9 | 17,5 |
| Luật chỉnh mức | 0,077 | 0,047 | 0,0 | 0,0 | 7,8 | 7,8 |
| Luật có kiểm | 0,077 | 0,047 | 8,1 | 4,3 | 4,0 | 16,7 |
| Hồi quy logistic | 0,075 | 0,012 | 0,2 | 0,1 | 7,7 | 7,8 |
| Kho người mẫu không biết đồ thị | 0,079 | 0,026 | 0,4 | 0,1 | 7,6 | 7,9 |
| Kho người mẫu | 0,074 | 0,027 | 0,6 | 0,2 | 7,3 | 7,8 |
| Kho người mẫu, tự chọn câu hỏi | 0,072 | 0,030 | 2,1 | 0,6 | 5,9 | 7,7 |

## Q6 gần như người mới

Trung bình một người nắm 5,4% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,081 | 0,079 | 0,0 | 0,0 | 5,7 | 5,7 |
| Luật tin lời khai | 0,126 | 0,166 | 7,7 | 5,6 | 3,6 | 20,3 |
| Luật chỉnh mức | 0,070 | 0,049 | 0,0 | 0,0 | 5,7 | 5,7 |
| Luật có kiểm | 0,070 | 0,049 | 7,1 | 5,0 | 3,7 | 18,7 |
| Hồi quy logistic | 0,067 | 0,020 | 0,0 | 0,0 | 5,7 | 5,7 |
| Kho người mẫu không biết đồ thị | 0,065 | 0,034 | 0,2 | 0,0 | 5,5 | 5,7 |
| Kho người mẫu | 0,065 | 0,036 | 0,3 | 0,0 | 5,5 | 5,6 |
| Kho người mẫu, tự chọn câu hỏi | 0,060 | 0,030 | 0,8 | 0,1 | 5,0 | 5,4 |

## Q5 tự học lỗ chỗ

Trung bình một người nắm 4,4% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,098 | 0,040 | 0,0 | 0,0 | 9,2 | 9,2 |
| Luật tin lời khai | 0,111 | 0,140 | 10,0 | 4,4 | 3,6 | 16,7 |
| Luật chỉnh mức | 0,084 | 0,058 | 0,0 | 0,0 | 9,2 | 9,2 |
| Luật có kiểm | 0,084 | 0,058 | 9,5 | 4,0 | 3,7 | 15,7 |
| Hồi quy logistic | 0,076 | 0,029 | 0,5 | 0,1 | 8,8 | 9,1 |
| Kho người mẫu không biết đồ thị | 0,077 | 0,031 | 1,0 | 0,2 | 8,4 | 9,0 |
| Kho người mẫu | 0,072 | 0,028 | 1,3 | 0,3 | 8,2 | 9,0 |
| Kho người mẫu, tự chọn câu hỏi | 0,073 | 0,031 | 2,7 | 0,7 | 6,8 | 8,8 |

## Q9 trả lời cẩu thả

Trung bình một người nắm 4,8% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,131 | 0,049 | 0,0 | 0,0 | 14,2 | 14,2 |
| Luật tin lời khai | 0,177 | 0,164 | 19,5 | 10,5 | 5,1 | 36,7 |
| Luật chỉnh mức | 0,122 | 0,067 | 0,0 | 0,0 | 14,2 | 14,2 |
| Luật có kiểm | 0,122 | 0,067 | 17,7 | 9,2 | 5,7 | 33,4 |
| Hồi quy logistic | 0,131 | 0,046 | 1,8 | 0,7 | 13,0 | 15,0 |
| Kho người mẫu không biết đồ thị | 0,131 | 0,030 | 2,0 | 0,9 | 13,1 | 15,7 |
| Kho người mẫu | 0,117 | 0,024 | 1,7 | 0,7 | 13,1 | 15,1 |
| Kho người mẫu, tự chọn câu hỏi | 0,115 | 0,029 | 3,6 | 0,9 | 10,8 | 13,5 |

## Q3 đồ thị sai

Trung bình một người nắm 9,2% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,131 | 0,014 | 0,0 | 0,0 | 12,8 | 12,8 |
| Luật tin lời khai | 0,153 | 0,130 | 11,8 | 5,6 | 6,6 | 23,3 |
| Luật chỉnh mức | 0,116 | 0,035 | 0,0 | 0,0 | 12,8 | 12,8 |
| Luật có kiểm | 0,116 | 0,035 | 11,1 | 5,0 | 6,8 | 21,9 |
| Hồi quy logistic | 0,119 | 0,044 | 0,2 | 0,0 | 12,7 | 12,8 |
| Kho người mẫu không biết đồ thị | 0,115 | 0,022 | 0,6 | 0,1 | 12,4 | 12,8 |
| Kho người mẫu | 0,107 | 0,020 | 0,8 | 0,1 | 12,1 | 12,6 |
| Kho người mẫu, tự chọn câu hỏi | 0,101 | 0,028 | 2,2 | 0,3 | 10,4 | 11,2 |

## Q10 khoảng cách lớn

Trung bình một người nắm 6,0% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,116 | 0,022 | 0,0 | 0,0 | 10,1 | 10,1 |
| Luật tin lời khai | 0,101 | 0,133 | 10,2 | 3,6 | 3,4 | 14,1 |
| Luật chỉnh mức | 0,090 | 0,073 | 0,0 | 0,0 | 10,1 | 10,1 |
| Luật có kiểm | 0,090 | 0,073 | 9,9 | 3,4 | 3,6 | 13,8 |
| Hồi quy logistic | 0,062 | 0,039 | 1,4 | 0,1 | 8,8 | 9,3 |
| Kho người mẫu không biết đồ thị | 0,065 | 0,042 | 1,7 | 0,2 | 8,6 | 9,2 |
| Kho người mẫu | 0,061 | 0,046 | 1,6 | 0,2 | 8,7 | 9,4 |
| Kho người mẫu, tự chọn câu hỏi | 0,064 | 0,039 | 2,4 | 0,2 | 7,7 | 8,2 |

## Q1 theo đồ thị

Trung bình một người nắm 17,5% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,218 | 0,147 | 0,0 | 0,0 | 23,0 | 23,0 |
| Luật tin lời khai | 0,151 | 0,104 | 20,2 | 4,8 | 7,7 | 22,2 |
| Luật chỉnh mức | 0,180 | 0,137 | 0,0 | 0,0 | 23,0 | 23,0 |
| Luật có kiểm | 0,180 | 0,137 | 19,7 | 4,5 | 7,8 | 21,4 |
| Hồi quy logistic | 0,146 | 0,101 | 2,1 | 0,1 | 21,1 | 21,5 |
| Kho người mẫu không biết đồ thị | 0,133 | 0,048 | 3,6 | 0,4 | 19,8 | 21,0 |
| Kho người mẫu | 0,124 | 0,057 | 4,3 | 0,4 | 19,1 | 20,3 |
| Kho người mẫu, tự chọn câu hỏi | 0,129 | 0,048 | 5,5 | 0,5 | 17,3 | 18,7 |

## Q2 theo năng lực

Trung bình một người nắm 34,0% số bài.

| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,333 | 0,307 | 0,0 | 0,0 | 35,2 | 35,2 |
| Luật tin lời khai | 0,221 | 0,162 | 30,7 | 7,8 | 12,3 | 35,6 |
| Luật chỉnh mức | 0,278 | 0,268 | 0,0 | 0,0 | 35,2 | 35,2 |
| Luật có kiểm | 0,278 | 0,268 | 30,3 | 7,5 | 12,5 | 35,1 |
| Hồi quy logistic | 0,220 | 0,167 | 3,9 | 0,6 | 32,0 | 33,8 |
| Kho người mẫu không biết đồ thị | 0,191 | 0,095 | 6,6 | 1,0 | 29,6 | 32,5 |
| Kho người mẫu | 0,196 | 0,110 | 6,4 | 1,0 | 29,8 | 32,7 |
| Kho người mẫu, tự chọn câu hỏi | 0,206 | 0,133 | 7,9 | 0,9 | 27,8 | 30,5 |

## Hỏi thêm thì được gì

Chi phí 3:1 của mô hình tự chọn câu hỏi, theo số câu đã hỏi.

| Quần thể | 0 câu | 3 câu | 5 câu | 8 câu |
|---|---|---|---|---|
| Q13 nhờ AI viết mã | 20,3 | 21,7 | 22,2 | 22,3 |
| Q14 chuyển ngôn ngữ | 17,6 | 18,5 | 19,2 | 20,6 |
| Q11 năm hai, năm ba | 19,4 | 19,9 | 20,2 | 21,2 |
| Q12 lớp thử thật | 11,7 | 11,5 | 11,8 | 12,4 |
| Q4 khai sai | 35,6 | 31,6 | 29,3 | 26,4 |
| Q8 nhiều ngành | 22,4 | 21,4 | 21,1 | 20,2 |
| Q7 sau kỳ một | 8,5 | 7,9 | 7,7 | 7,6 |
| Q6 gần như người mới | 6,2 | 5,6 | 5,4 | 5,0 |
| Q5 tự học lỗ chỗ | 10,0 | 9,1 | 8,8 | 8,5 |
| Q9 trả lời cẩu thả | 15,0 | 13,8 | 13,5 | 13,8 |
| Q3 đồ thị sai | 13,7 | 11,9 | 11,2 | 10,4 |
| Q10 khoảng cách lớn | 10,7 | 8,8 | 8,2 | 7,4 |
| Q1 theo đồ thị | 24,7 | 20,4 | 18,7 | 16,4 |
| Q2 theo năng lực | 37,8 | 32,7 | 30,5 | 27,3 |

## Mô hình học được gì

1890 người mẫu khác nhau. Mỗi ô là tỉ lệ khi CHƯA nắm / khi ĐÃ nắm cụm.

| Dữ kiện | Tỉ lệ |
|---|---|
| Tự gõ đúng kết quả đoạn mã | 7% / 68% |
| Chọn đúng đáp án | 25% / 78% |
| Làm đúng ngay lần đầu khi học bài | 42% / 56% |
| Khai đã làm được việc `ham-vong-lap` | 17% / 58% |
| Khai đã làm được việc `numpy` | 13% / 46% |
| Khai đã làm được việc `pandas` | 13% / 49% |
| Khai đã làm được việc `sql-group-by` | 13% / 70% |
