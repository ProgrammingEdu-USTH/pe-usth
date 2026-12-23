# Kết quả đo trên người học GIẢ LẬP

Tệp do `chay.py` sinh ra, đừng sửa tay. Không dòng nào ở đây đến từ người thật, và không con số nào ở đây nói rằng sinh
viên học tốt hơn. Cách đo và điều kiện chốt trước ở `../DAC-TA.md`.

**Kết luận theo điều kiện đã chốt: mô hình CHƯA được dùng, web chạy bằng luật.**

- 1 Brier: đạt
- 2 Chi phí: TRƯỢT
- 3 Bỏ nhầm: TRƯỢT
- 4 ECE hỗn hợp Q1 và Q2: đạt

## Mô hình so với luật chỉnh mức, cùng bốn câu hỏi

Hiệu số mô hình trừ luật, kèm khoảng tin cậy 95%. Âm là mô hình tốt hơn. Bốn quần thể cuối chưa dùng khi huấn luyện.

| Quần thể | Brier | Chi phí 3:1 | Chi phí 1:1 | Chi phí 5:1 |
|---|---|---|---|---|
| Q6 gần như người mới | -0,042 [-0,047; -0,038] | +2,8 [1,5; 4,0] | -6,6 [-7,5; -5,7] | -2,6 [-3,3; -2,0] |
| Q5 tự học lỗ chỗ | -0,034 [-0,037; -0,031] | +1,2 [0,4; 2,1] | -4,5 [-5,1; -3,9] | -2,0 [-2,6; -1,3] |
| Q3 đồ thị sai | -0,015 [-0,022; -0,009] | +1,0 [-0,1; 2,1] | -2,8 [-3,8; -1,9] | -0,9 [-1,7; -0,1] |
| Q4 khai sai | -0,004 [-0,008; -0,000] | +0,7 [-0,4; 1,8] | -0,1 [-0,8; 0,5] | +0,5 [-0,2; 1,1] |
| Q2 theo năng lực (có trong huấn luyện) | -0,014 [-0,020; -0,009] | -2,6 [-4,2; -1,1] | -0,9 [-1,7; -0,2] | -0,2 [-1,3; 0,9] |
| Q1 theo đồ thị (có trong huấn luyện) | -0,024 [-0,028; -0,020] | -2,9 [-3,8; -2,0] | -3,4 [-3,9; -2,8] | -1,7 [-2,4; -1,0] |

## Q6 gần như người mới

Trung bình một người nắm 5,2% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,164 | 0,276 | 0,0 | 0,0 | 5,9 | 5,9 |
| Luật tay (đang chạy) | 0,200 | 0,237 | 16,9 | 14,1 | 3,0 | 45,2 |
| Luật chỉnh mức | 0,152 | 0,246 | 1,1 | 0,8 | 5,6 | 8,1 |
| Mô hình bỏ đồ thị | 0,109 | 0,155 | 3,0 | 2,1 | 4,9 | 11,1 |
| Mô hình | 0,109 | 0,154 | 2,9 | 2,0 | 4,9 | 10,9 |
| Mô hình tự chọn câu hỏi | 0,105 | 0,146 | 1,5 | 0,7 | 5,2 | 7,4 |

## Q5 tự học lỗ chỗ

Trung bình một người nắm 4,2% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,153 | 0,230 | 0,0 | 0,0 | 9,3 | 9,3 |
| Luật tay (đang chạy) | 0,168 | 0,192 | 16,9 | 10,8 | 3,2 | 35,7 |
| Luật chỉnh mức | 0,139 | 0,203 | 1,8 | 1,0 | 8,5 | 11,5 |
| Mô hình bỏ đồ thị | 0,105 | 0,137 | 5,4 | 2,2 | 6,1 | 12,7 |
| Mô hình | 0,105 | 0,137 | 5,4 | 2,2 | 6,2 | 12,8 |
| Mô hình tự chọn câu hỏi | 0,103 | 0,129 | 3,5 | 1,3 | 7,1 | 10,8 |

## Q3 đồ thị sai

Trung bình một người nắm 10,8% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,165 | 0,162 | 0,0 | 0,0 | 14,6 | 14,6 |
| Luật tay (đang chạy) | 0,203 | 0,169 | 20,0 | 11,3 | 5,9 | 39,8 |
| Luật chỉnh mức | 0,156 | 0,149 | 1,7 | 0,6 | 13,5 | 15,3 |
| Mô hình bỏ đồ thị | 0,140 | 0,098 | 6,4 | 2,0 | 10,3 | 16,4 |
| Mô hình | 0,141 | 0,103 | 6,3 | 2,0 | 10,3 | 16,3 |
| Mô hình tự chọn câu hỏi | 0,138 | 0,100 | 4,7 | 1,1 | 10,8 | 14,0 |

## Q4 khai sai

Trung bình một người nắm 28,2% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,222 | 0,054 | 0,0 | 0,0 | 31,4 | 31,4 |
| Luật tay (đang chạy) | 0,242 | 0,200 | 29,3 | 10,1 | 12,2 | 42,4 |
| Luật chỉnh mức | 0,199 | 0,052 | 1,5 | 0,3 | 30,2 | 31,2 |
| Mô hình bỏ đồ thị | 0,196 | 0,054 | 9,1 | 2,4 | 24,7 | 31,7 |
| Mô hình | 0,194 | 0,043 | 9,3 | 2,4 | 24,5 | 31,9 |
| Mô hình tự chọn câu hỏi | 0,207 | 0,056 | 7,5 | 1,5 | 25,5 | 30,0 |

## Q2 theo năng lực

Trung bình một người nắm 35,5% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,242 | 0,114 | 0,0 | 0,0 | 35,9 | 35,9 |
| Luật tay (đang chạy) | 0,238 | 0,183 | 33,4 | 9,6 | 12,1 | 41,0 |
| Luật chỉnh mức | 0,205 | 0,075 | 1,3 | 0,2 | 34,8 | 35,4 |
| Mô hình bỏ đồ thị | 0,192 | 0,054 | 15,6 | 3,2 | 23,4 | 32,8 |
| Mô hình | 0,191 | 0,050 | 16,0 | 3,2 | 23,1 | 32,8 |
| Mô hình tự chọn câu hỏi | 0,200 | 0,077 | 11,0 | 1,7 | 26,8 | 32,0 |
| Trần tham chiếu (biết bộ sinh) | 0,182 | 0,036 | 16,5 | 2,9 | 22,3 | 31,1 |

## Q1 theo đồ thị

Trung bình một người nắm 18,2% số bài.

| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |
|---|---|---|---|---|---|---|
| Đoán theo tỉ lệ chung | 0,197 | 0,040 | 0,0 | 0,0 | 24,1 | 24,1 |
| Luật tay (đang chạy) | 0,200 | 0,153 | 25,4 | 9,5 | 8,2 | 36,7 |
| Luật chỉnh mức | 0,171 | 0,068 | 1,4 | 0,4 | 23,2 | 24,5 |
| Mô hình bỏ đồ thị | 0,147 | 0,033 | 10,0 | 1,9 | 16,1 | 21,7 |
| Mô hình | 0,146 | 0,035 | 10,2 | 1,9 | 15,8 | 21,6 |
| Mô hình tự chọn câu hỏi | 0,152 | 0,031 | 8,2 | 1,2 | 17,0 | 20,6 |
| Trần tham chiếu (biết bộ sinh) | 0,136 | 0,031 | 10,0 | 1,5 | 15,6 | 20,1 |

## Thêm câu hỏi thì được gì

Chi phí 3:1 của mô hình tự chọn câu hỏi, theo số câu đã hỏi.

| Quần thể | 0 câu | 2 câu | 4 câu | 6 câu |
|---|---|---|---|---|
| Q6 gần như người mới | 14,0 | 8,9 | 7,4 | 7,0 |
| Q5 tự học lỗ chỗ | 14,5 | 12,1 | 10,8 | 10,4 |
| Q3 đồ thị sai | 17,6 | 15,4 | 14,0 | 13,2 |
| Q4 khai sai | 34,7 | 32,1 | 30,0 | 27,8 |
| Q2 theo năng lực | 36,0 | 33,9 | 32,0 | 30,1 |
| Q1 theo đồ thị | 25,2 | 22,3 | 20,6 | 19,2 |

## Hệ số

Cộng dồn trên thang log-odds. Hệ số bằng 0 là dữ kiện mà dữ liệu giả lập không ủng hộ đúng dấu.

| Dữ kiện | Hệ số |
|---|---|
| `nen:py-nen` | 0,37 |
| `nen:py-du-lieu` | -0,24 |
| `nen:py-ung-dung` | -0,53 |
| `nen:db` | -0,29 |
| `nen:db-nang-cao` | -1,28 |
| `nen:ml` | -1,02 |
| `do_sau` | -2,98 |
| `nam_hoc` | 0,40 |
| `khai_co` | 1,13 |
| `khai_khong_trong` | -0,73 |
| `khai_khong_tren` | -0,79 |
| `khai_khac` | 0,71 |
| `tu_ma_dung` | 1,64 |
| `tu_ma_sai` | -1,11 |
| `tu_tl_dung` | 1,66 |
| `tu_tl_sai` | -1,93 |
| `sau_ma_dung` | 0,63 |
| `sau_tl_dung` | 0,17 |
| `truoc_ma_sai` | -0,24 |
| `truoc_tl_sai` | -0,33 |
| `mang_dung` | 0,81 |
| `mang_sai` | -0,86 |
| `ngoai_dung` | 0,47 |
| `ngoai_sai` | -0,53 |
| `hoc_dung` | 0,45 |
| `hoc_sai` | -0,84 |
