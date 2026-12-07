<!--
Đẩy lên `main` là lên production: Vercel dựng thẳng từ `main`. Vì vậy việc nào cũng đi qua PR.
Mở draft khi chưa chạy kiểm hoặc đang chờ phản biện.
Khoá, token, URL endpoint của DB, đáp án bài tập, dữ liệu học viên: KHÔNG dán vào đây và KHÔNG commit.
-->

## Việc này làm gì

<!-- Một đến ba câu: việc gì, vì sao. -->

Closes #
<!-- `Closes #N` khi xong hẳn, `Refs #N` khi mới một phần. -->

## Cách kiểm (dán kết quả thật, đỏ thì nói đỏ)

<!-- Chạy các bậc trong LOOP.md có liên quan tới việc này, dán lệnh và kết quả. -->

```
```

## Trước khi xin duyệt

- [ ] CI của PR xanh
- [ ] Không có khoá, token, URL endpoint DB, đáp án hay dữ liệu học viên trong diff
- [ ] Nội dung giáo trình (bài, câu hỏi, đáp án) chỉ sửa ở `Giao_Trinh_PE`, không sửa bản chép ở đây
- [ ] Đụng DB hoặc migration: đã ghi thứ tự (kiểm bất biến → áp migration → deploy) và ai nạp
- [ ] Đụng giao diện: đã đính ảnh chụp trước và sau, cả màn hình hẹp
- [ ] PR đủ nhỏ để người duyệt đọc hết trong một lượt; nếu lớn thì ghi vì sao không tách được
