# codegraph: hỏi "sửa chỗ này thì hỏng chỗ nào"

[codegraph](https://github.com/colbymchenry/codegraph) (MIT) đọc mã và dựng một chỉ mục trên máy: hàm nào gọi hàm nào, tệp nào nạp tệp
nào. Người và agent hỏi nó trước khi sửa, đỡ phải grep rồi đoán. Không bắt buộc: repo chạy bình thường khi không có nó.

```bash
node scripts/codegraph.mjs init                       # lần đầu, khoảng 20 giây, tạo .codegraph/ (61 MB, không commit)
node scripts/codegraph.mjs sync                       # sau khi kéo mã mới hoặc sửa nhiều tệp
node scripts/codegraph.mjs impact docHoSo             # sửa hàm này thì chạm tới đâu
node scripts/codegraph.mjs callers PyodideRunner      # ai đang gọi
node scripts/codegraph.mjs affected <tệp đã sửa>      # tệp test nào liên quan
node scripts/codegraph.mjs uninit                     # gỡ
```

Luôn chạy qua `scripts/codegraph.mjs`, đừng gọi thẳng `npx codegraph`. Script ghim bản 1.6.7, tắt gửi số liệu sử dụng, tắt hỏi bản mới,
không cho gói tự tải thêm tệp chạy và không chạy script cài đặt. Nó chặn các lệnh khác; đáng nói nhất là `install`, lệnh sửa cấu hình
của agent trên máy và mời để lại email.

## Đã kiểm (27/12/2026, Linux)

- Dựng chỉ mục và hỏi được khi cắt hẳn mạng, nên mã không rời máy ở những lệnh trên.
- Bỏ Monaco, Pyodide và thư mục `vendor` khỏi chỉ mục (`codegraph.json`): 44.360 nút xuống 19.375, 160 MB xuống 61 MB.
- Chưa kiểm trên Windows và macOS. Chưa đối chiếu được chữ ký của gói npm, vì mạng ở máy kiểm chặn địa chỉ đó.

## Chỗ nó không thấy

- Lời gọi qua chuỗi: tên tệp trong `import()` động, đường dẫn trong HTML tĩnh, tên hàm Python nằm trong chuỗi JavaScript.
- Các ca canh giao diện đọc tệp theo tên (`o-go-16px`, `dich-bam-vo-bai-hoc`, `lo-trinh-thien-van`…) nên `affected` không kể chúng ra. Đụng
  giao diện thì vẫn chạy cả bộ unit.
- Tên trùng nhau thì trả lẫn. `NGUON` có ở nhiều tệp test, thêm `--file <đường dẫn>` để chọn đúng.
- "Không ai gọi" vì thế chưa phải bằng chứng để xoá. Vẫn dùng `check-export-chet` và `check-tai-nguyen-chet`.

Đừng đặt `.env`, bản sao lưu DB hay dữ liệu học viên vào nơi git theo dõi: ngoài lộ ra repo, chúng còn vào chỉ mục.
Nâng bản thì đổi số trong script, đọc lại ghi chú phát hành về phần gửi số liệu, rồi thử lại khi cắt mạng.
