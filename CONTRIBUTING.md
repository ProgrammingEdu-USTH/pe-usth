# Cộng tác trong pe-usth

> **[ĐỀ XUẤT]** Các mốc số trong tệp này (kích thước PR, hạn review, số việc cùng lúc) là đề xuất chờ chủ dự án
> duyệt. Phần còn lại mô tả cách repo đang chạy.

## Bắt đầu

1. [README.md](README.md): chạy backend và frontend ở máy.
2. [LOOP.md](LOOP.md): chuỗi lệnh kiểm từ rẻ tới đắt. Việc xong khi các bậc liên quan xanh.
3. [AGENTS.md](AGENTS.md) rất dài và viết cho agent. **Đừng đọc hết.** Chỉ đọc mục của vùng bạn sắp chạm, và đọc [BAY-DA-GAP.md](BAY-DA-GAP.md) khi một lỗi lặp lại.

## Mỗi việc là một issue

- Mở issue bằng mẫu ở tab Issues. Mẫu bắt buộc điền **Xong khi**: một lệnh hoặc một con số nói đúng/sai.
- Chưa có "Xong khi" thì chưa nhận việc. Không biết viết thế nào thì hỏi trong issue.
- Nhận việc bằng cách gán cho chính mình. Không giữ quá **2 việc đang làm** cùng lúc; xong hoặc trả lại rồi mới nhận tiếp.
- Bị kẹt thì gắn nhãn `blocked` và ghi ai hoặc cái gì đang chặn. Im lặng là cách tốn thời gian nhất của cả nhóm.

## Mỗi thay đổi là một PR

`main` là production: Vercel dựng thẳng từ `main`. Vì vậy không push thẳng vào `main`.

1. Cắt nhánh từ `main` mới nhất: `<loại>/<số-issue>-<tên-ngắn>`, ví dụ `fix/123-loi-dang-nhap`. Loại là `feat`, `fix`, `docs`, `test`, `chore`.
2. Mở PR **draft** sớm, ngay khi có hướng đi. Người khác nhìn thấy việc đang làm và góp ý trước khi tốn công.
3. Giữ PR **nhỏ**: khoảng 400 dòng đổi, 20 tệp là mức người duyệt còn đọc hết được. Lớn hơn thì tách. PR quá lớn thường nằm chờ vài tuần vì không ai đủ thời gian duyệt hết.
4. Tiêu đề theo kiểu `loại(vùng): nội dung`. Workflow `PR meta` tự gắn assignee là bạn và label theo tiền tố.
5. Chuyển sang "Ready for review" khi CI xanh và đã điền mẫu PR.

## Review và gộp

- GitHub tự mời team phụ trách vùng bạn sửa (xem [CODEOWNERS](.github/CODEOWNERS)). Người được mời trả lời trong **24 giờ làm việc**: duyệt, hoặc nói rõ cần sửa gì.
- Bạn sửa xong thì nói lại trong PR. Người duyệt xem lại trong 24 giờ làm việc.
- Người **không phải tác giả** bấm gộp (Squash and merge) khi đã duyệt và CI xanh.
- Một lệnh cho biết PR nào đang chờ ai: `scripts/nhip-tuan.sh ProgrammingEdu-USTH/pe-usth`.

## Ai phụ trách vùng nào

| Mảng | Team | Vùng chính | Repo |
|---|---|---|---|
| Backend + DB | `backend-db` | `src/`, `prisma/` | pe-usth |
| Frontend | `frontend` | `frontend/` | pe-usth |
| Giáo trình | `giao-trinh` | nội dung bài, câu hỏi, đáp án | Giao_Trinh_PE |
| Production | `production` | deploy, nạp DB, CI, docker | cả hai |

Danh sách người của từng team xem ở tab Teams của org. Nạp DB và deploy thật chỉ team Production làm; issue cần nạp DB phải ghi rõ trong mẫu.

## Không bao giờ commit

Repo này **công khai**. Không đưa vào commit, issue hay PR:

- khoá, token, mật khẩu, chuỗi kết nối DB và **định danh endpoint của DB**,
- đáp án và lời giải mẫu của bài tập (nội dung này ở `Giao_Trinh_PE`, và cũng cần được giữ kín khỏi học viên),
- dữ liệu của học viên.

Lỡ commit thì báo ngay trong nhóm. Gỡ commit khỏi lịch sử không đủ: coi như thông tin đã lộ và đổi khoá.
