## Tổng hợp thay đổi — Giao diện Lofi, Tủ sách, Điện thoại/Diễn đàn & Tối ưu hiệu năng

### 1. Góc học — Điện thoại & Diễn đàn Lofi (`#phone`, `#side`)
- **Khôi phục giao diện Lofi tím tối** cho chiếc điện thoại trên bàn học, đồng bộ bảng màu với toàn bộ căn phòng.
- **Tích hợp đầy đủ tính năng Diễn đàn & Tạo chủ đề hỏi đáp (`Diễn đàn`)** với 4 chuyên mục (`Thảo luận`, `Hỏi đáp`, `Chia sẻ`, `Gỡ lỗi`), tìm kiếm, sắp xếp, 6 biểu cảm, bình luận lồng 2 cấp và chat nhanh trong phòng học (kết nối API BE7 qua `apiFetchSessionOnly` / `apiFetch`).
- **Xoay ngang mở rộng dùng chung cho cả 3 tab (`Diễn đàn`, `Hồ sơ`, `Xếp hạng`):** Khi bật **Xoay ngang mở rộng**, trạng thái xoay được giữ nguyên khi chuyển qua lại giữa các tab; bổ sung bố cục 2 cột gọn gàng, cân đối riêng cho tab **Hồ sơ** và **Xếp hạng** ở chế độ ngang.

### 2. Tủ sách & Trải nghiệm mở sách (`/bookshelf`, `/bookshelf/[courseSlug]`)
- **Đồng bộ kích thước & nút bấm trên kệ sách:** Thu gọn sách Python về đúng kích cỡ chung (`174×241 px`) với các khoá còn lại và thống nhất kiểu nút CTA trên kệ.
- **Vào thẳng bài học từ màn giới thiệu khoá (`#5`):** Bấm `"Bắt đầu học"` / `"Tiếp tục học"` đi thẳng tới bài cần học trong 1 chạm, vẫn giữ nút mở mục lục (`mục lục`).
- **Bỏ nút `"Mở sách"` thừa** bên dưới bìa sách (chạm thẳng vào bìa để mở).
- **Làm mượt hiệu ứng rút & cất sách:** Loại bỏ hiệu ứng nhảy đúp khi sách vừa bay ra giữa màn và giữ bìa cố định tại tâm khi quay về tủ sách (dùng `useLayoutEffect` để tránh chớp khung hình).
- **Đồng bộ màu khoá `Database Advanced`:** Đổi token màu nền bìa từ xanh sang đỏ rượu vang (`#8c4352` / `#682d3a`) cho khớp với bìa sách trên kệ.

### 3. Tương tác trong phòng Góc học (`engine.js`, `scene.css`)
- **Đồng bộ hiệu ứng rê chuột vào Tủ sách:** Tải trước và giải mã ảnh quầng sáng sớm hơn, nạp ngay khi rê chuột và đồng bộ thời gian hiện chữ (`0.3s`) với viền sáng tủ sách.
- **Mở rộng vùng chạm Kệ cúp & Thành tựu:** Nới viền chạm quanh cúp/huy chương (`stroke-width: 44`) và nối liền khoảng trống giữa 2 cúp hàng trên để rê chuột ngang qua không bị rớt vùng chọn giữa chừng.

### 4. Các sửa lỗi Mobile & Tối ưu hiệu năng chạy ngầm (không thấy trực tiếp qua ảnh)
- **Banner đồng ý ghi nhận học tập trên mobile (`#2`):** Thu gọn mặc định phần chi tiết 7 mục để hiện ngay 2 nút `"Đồng ý"` / `"Không"` không cần cuộn trên `375×812` và `360×640`.
- **Trang legacy Java & HTML/CSS (`#13`):** Đồng bộ tên thương hiệu và gỡ CDN ngoài cấp trang.
- **IDE trên mobile (`#24`):** Dùng trình soạn thảo nhẹ trên mobile và chỉ tải Monaco khi người dùng chủ động chuyển sang.
- **Giảm tải CPU & GPU trên desktop/mobile (`#35` + tối ưu runtime):**
  - Hạ độ nặng của `backdrop-filter`, bỏ `backdrop-filter` lồng nhau trên mobile, thay `filter: blur()` của hạt sáng bằng gradient mềm và bỏ `will-change` thừa khi nhàn rỗi.
  - Giảm số bóng đèn nhấp nháy trên desktop (`54 → 27`), làm dịu nhịp gõ chữ màn hình laptop, và tự động tạm dừng mọi hoạt ảnh khi ẩn tab hoặc bật `prefers-reduced-motion`.
  - *(Lưu ý phạm vi: Đợt này chỉ tối ưu ở tầng Frontend/tải tài nguyên & gọi API phía client, chưa chỉnh sửa code Backend NestJS/Prisma.)*

### Kiểm thử đã chạy
- `npm run typecheck`: **0 lỗi**
- `npm run lint -- --max-warnings 90`: **0 lỗi**
- `npm run build`: **Build thành công** (29 routes)
- Unit tests (`bookshelf-progress`, `forum-lofi`, `giam-chuyen-dong`, `goc-hoc-*`, `hover-cam-ung`) & kiểm tra trực tiếp trên Playwright (xoay ngang cả 3 tab, màu bìa `database-advanced`, rê chuột qua kệ cúp): **Đạt**
