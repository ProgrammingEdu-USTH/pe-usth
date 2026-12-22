# Ảnh của Tủ sách

Ảnh trong `frontend/public/tu-sach/` dựng bằng Blender từ mã ở đây: không có tệp mô hình, không dùng ảnh hay tranh của ai.
Mỗi bìa là một mô típ của khoá: Python là con rắn bện thành nút, Database là các chìa khoá, Database Advanced là cây chỉ mục,
Machine Learning là bản đồ đồng mức với đường đi xuống đáy.

| Tệp | Việc |
|---|---|
| `khuon-in.mjs` | xuất khuôn in của bìa từ `cover-art.ts`, cùng hàm mà trang web dùng để khoanh mảnh dát vàng |
| `sach.py` | cuốn sách, gỗ, đèn, cây, chồng sách nằm |
| `canh.py` | ghép thành từng cảnh; chỗ đứng của sách đọc từ `scene-layout.json` của trang web |
| `webp.py` | đổi sang WebP đúng cỡ |
| `dung.sh` | chạy cả bốn bước |

```bash
python3 -m venv .venv && .venv/bin/pip install bpy==5.3.1 pillow   # Python 3.13, khoảng 1 GB
npm i -g playwright && npx playwright install chromium             # nếu máy chưa có
PY=.venv/bin/python ./dung.sh                                      # dựng hết: khoảng 30 phút trên 4 nhân, không cần GPU
PY=.venv/bin/python ./dung.sh sach-sql vang-sql                    # chỉ dựng lại bìa Database
```

## Khi nào phải dựng lại

- **Khoá thêm hay bớt chặng.** Tranh bìa có đúng một mảnh cho mỗi chặng. Sửa `PRINTED_STAGES` trong `cover-art.ts`, dựng lại
  `sach-<khoá>` và `vang-<khoá>`. Chưa dựng lại thì bìa thôi dát vàng, và `bia-sach.test.mjs` đỏ.
- **Đổi tranh bìa, màu vải hay tên khoá**: dựng lại `sach-<khoá>`, `vang-<khoá>`, `mo-<khoá>`; màu mực trên trang giấy
  (`--bs-primary-text`, `--bs-cover`) nằm ở `bookshelf-tokens.css`.
- **Dời chỗ của sách trên kệ**: sửa `scene-layout.json` rồi dựng lại cảnh nền, vì bóng của sách nằm trong ảnh.

Phông trên bìa là Gloock và Yeseva One (SIL OFL), `dung.sh` tự tải từ Google Fonts; trang web không tải hai phông này.
