# Máy chấm trên Azure: thêm Bàn thí nghiệm (/ide)

Từ 02/12/2026 trang `/ide` gửi mã của **tài khoản thật** tới `POST /api/python/run`. Backend chuyển nó tới máy chấm Arena
trên Azure dưới dạng một job `kind: "script"`, qua đúng đường `/grade` sẵn có. Vì vậy **không phải sửa Caddyfile**, và
backend PE-3d gọi cùng máy chấm vẫn chạy như cũ. Mã chạy trong cùng sandbox Docker với Arena: không mạng, ổ chỉ đọc,
uid 1000, giới hạn RAM/tiến trình, tối đa 10 giây, đầu ra tối đa 60 000 ký tự mỗi luồng.

Image sandbox (`pe-3d-arena-sandbox`, `python:3.12-slim`) **không đổi**: không có numpy/pandas/matplotlib. Mã import thư
viện không có thì trang `/ide` tự chạy lại trong trình duyệt (Pyodide).

## Việc phải làm một lần (người giữ VM)

Bản đang chạy trên VM được build từ PE-3d và CHƯA biết job `script`. Nó bỏ qua trường `kind` và chạy mã như một bài chấm
Arena (vẫn trong sandbox), nên không trả ra `stdout` nào. Backend coi đó là lỗi máy chấm, và trang `/ide` chạy trong
trình duyệt. Tức là chưa thay image thì không hỏng gì, chỉ chưa nhanh hơn.

1. Trên máy dev có Docker, ở gốc repo pe-usth:

   ```powershell
   docker build -f docker/arena-runner/Dockerfile -t pe-3d-arena-runner:latest src/arena
   docker save pe-3d-arena-runner:latest -o arena-runner.tar
   ```

2. Chép `arena-runner.tar` lên VM (thư mục chứa `docker-compose.yml` của máy chấm, ví dụ `~/pe3d-runner`), rồi trên VM:

   ```bash
   sudo docker load -i arena-runner.tar
   sudo docker compose up -d arena-runner
   curl -s https://<RUNNER_DOMAIN>/health
   ```

   `/health` phải trả `"ok":true`.

3. Backend trên Render không cần biến mới: dùng lại `ARENA_GRADER_SANDBOX=remote`, `ARENA_RUNNER_URL`, `ARENA_RUNNER_SECRET`.

## Kiểm sau khi deploy

Đăng nhập bằng tài khoản thật, mở `/ide`, bấm Chạy: dưới kết quả có dòng **"Chạy trên máy chủ · Python 3.12"**.
Khách thì không có dòng đó: mã chạy trong trình duyệt và không gửi gì lên máy chủ.

## Quay lại bản cũ

Nạp lại image cũ từ `pe3d-runner-images.tar` của PE-3d rồi `docker compose up -d arena-runner`. Trang `/ide` tự chạy trong
trình duyệt, vì runner cũ không trả `stdout` cho job `script`.
