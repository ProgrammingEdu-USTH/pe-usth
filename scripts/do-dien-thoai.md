# Đo bảy trang trên điện thoại giả lập

Từ thư mục gốc của `pe-usth`, chạy một lệnh cho [issue #34](https://github.com/ProgrammingEdu-USTH/pe-usth/issues/34).

```sh
node scripts/do-dien-thoai.mjs
```

Máy mới cần Node 24 và bộ Playwright có sẵn trong tệp khóa của frontend. Cài một lần bằng `cd frontend && npm ci && npx playwright install chromium --only-shell`, rồi quay về thư mục gốc. Trên Linux có thể cần thêm thư viện hệ thống cho Chromium. Không cần khởi động backend hay cung cấp tài khoản.

Để lưu bằng chứng từng lượt và bảng Markdown riêng, dùng lệnh sau. Mỗi lần đo nên đặt tên tệp khác nhau.

```sh
node scripts/do-dien-thoai.mjs > bang.md 2> luot.jsonl
```

## Đọc bảng

- Mỗi trang chạy tuần tự ba lần trên Chromium mới, không dùng cache HTTP. Mỗi cột lấy trung vị độc lập. Thứ tự trang là `/`, `/lo-trinh`, `/bookshelf/python`, `/lesson/python_advanced?lesson=0`, `/quan-may`, `/ide`, `/login`.
- Màn hình cảm ứng giả lập 390 × 844 CSS px, tỉ lệ điểm ảnh 1, giao diện sáng, có chuyển động. CDP giảm tốc độ CPU 4 lần, đặt độ trễ 150 ms và giới hạn tải xuống, tải lên 1,6 Mbps (200.000 byte/giây). Đặt ngôn ngữ tiếng Việt và múi giờ Việt Nam.
- **LCP** là thời điểm vẽ nội dung lớn nhất kể từ lúc điều hướng, tính bằng ms. Lấy sự kiện cuối từ `PerformanceObserver` trước khi kết thúc đo. LCP có thể sớm hơn lúc Python sẵn sàng chạy.
- **Bận** đo lúc đứng yên sau khi trang tải xong, thấy phần tử đặc trưng và mạng đã lắng. Lấy chênh lệch `TaskDuration` chia cho chênh lệch `Timestamp` trong `Performance.getMetrics` qua hai mốc cách nhau 5 giây. Trong nhật ký, `idleStartMs` là lúc bắt đầu đo tính từ khi điều hướng. `taskUs` và `elapsedUs` là hai chênh lệch tính bằng micro giây. Tính `busyMs = 5000 × taskUs / elapsedUs` và phần trăm bằng `100 × taskUs / elapsedUs`. Chỉ làm tròn khi in bảng sau khi lấy trung vị. Không đếm khung hình.
- **Đọc số nhỏ** · Trang PY01 có thể đã đứng yên từ lâu trước khi bắt đầu đo. Ví dụ, nếu luồng chính bận 105 micro giây trong 5 giây thì kết quả là 0,105 ms và 0,0021%. Bảng in `0.105` và `<0.01`. Tỉ lệ hiển thị `0.00` khi bộ đếm không tăng ở lượt trung vị. Phép đo chỉ phản ánh luồng chính trong cửa sổ đứng yên. Hoạt động của Web Worker, tổng CPU của máy và thời gian bận khi tải trang nằm ngoài chỉ số này.
- **Byte** là tổng kích thước phần đầu và thân phản hồi HTTP theo `request.sizes()` của Playwright. **Yêu cầu** đếm lượt đọc mạng từ lúc điều hướng đến hết cửa sổ đo, kể cả tài nguyên tải muộn. Bỏ qua API giả, yêu cầu bị chặn và các URL dữ liệu trong bộ nhớ. Xem các trường `mocked`, `blocked`, `failed` của từng lượt trước khi so sánh.
- Mỗi lượt chạy trong tiến trình riêng, dừng sau tối đa 90 giây. Dữ liệu từng lượt kèm thời điểm bắt đầu (UTC), cấu hình và phiên bản Chromium in ngay ra stderr và mỗi hàng in ra stdout sau ba lần thử. Nếu thiếu lượt, thiếu LCP, trang bị ẩn lúc kiểm tra, tài nguyên tải lỗi hoặc bị chặn, số đo sai hoặc thẻ `pe-build` thay đổi, lệnh trả mã lỗi. Trang tĩnh Quán Mây không cung cấp thẻ này. Dùng các dòng JSON của một lần chạy duy nhất để tái tính trung vị. Giữ nguyên cả ba lượt, kể cả lượt chậm.

## Điều kiện so sánh

Trang và tài nguyên tĩnh tải từ trang đang phát hành. Trình duyệt chặn các lệnh ghi, WebSocket và service worker. API, kể cả tạo phiên khách, do dữ liệu thử trả lời tại máy. Dữ liệu bài đầu lấy từ bản dựng PY01 trong repo. Đặt sẵn phiên thử, bỏ qua hoạt cảnh mở đầu trang chủ và dùng trạng thái chưa đăng nhập riêng cho `/login`.

Đây là kết quả trên **máy giả lập**, chưa đo điện thoại thật, độ trễ backend hoặc thao tác gõ và cuộn. Thử thiết bị thật theo [#16](https://github.com/ProgrammingEdu-USTH/pe-usth/issues/16) và [#17](https://github.com/ProgrammingEdu-USTH/pe-usth/issues/17). Khi so trước và sau, giữ cùng máy, phiên bản trình duyệt, cấu hình và điều kiện nguồn điện. Ghi lại bản dựng của từng bảng. Không đem số này so trực tiếp với lượt máy chủ ấm, bộ đo không giảm tốc hoặc Lighthouse chạy ở cấu hình khác.

Chạy `node --test scripts/do-dien-thoai.test.mjs` để kiểm tra cách chọn URL, chặn API, tính số, xử lý quá giờ và lượt hỏng mà không truy cập mạng.

## Bảng đo ngày 24/12/2026

Bản `654ddac` trên www.programmingedu.io.vn, Chromium 153.0.8010.12 chạy trên macOS (Apple M6). Quán Mây là trang tĩnh không có thẻ `pe-build`. Đo trên điện thoại giả lập với API giả, 390 × 844, CPU chậm 4 lần, 150 ms và 1,6 Mbps. Trung vị 3 lượt mỗi trang, giới hạn 90 giây mỗi lượt.

| Trang | LCP (ms) | Bận / 5 s (ms) | Bận (%) | Byte | Yêu cầu |
|---|---:|---:|---:|---:|---:|
| `/` | 3400 | 314.3 | 6.29 | 1366292 | 96 |
| `/lo-trinh` | 1180 | 56.8 | 1.14 | 784954 | 74 |
| `/bookshelf/python` | 1464 | 46.4 | 0.93 | 587508 | 51 |
| `/lesson/python_advanced?lesson=0` | 3100 | 3.8 | 0.08 | 7002545 | 45 |
| `/quan-may` | 2104 | 173.5 | 3.47 | 500476 | 43 |
| `/ide` | 2688 | 41.5 | 0.83 | 6997734 | 60 |
| `/login` | 844 | 53.5 | 1.07 | 477896 | 40 |

Với PY01, khoảng đo bận bắt đầu sau khoảng 37,5 giây từ khi mở trang. LCP và thời gian bận khi đứng yên phản ánh hai giai đoạn khác nhau. Các phép thử trên điện thoại thật được theo dõi riêng ở [#16](https://github.com/ProgrammingEdu-USTH/pe-usth/issues/16) và [#17](https://github.com/ProgrammingEdu-USTH/pe-usth/issues/17).
