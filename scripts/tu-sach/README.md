# Ảnh của Tủ sách

Ảnh trong `frontend/public/tu-sach/` vẽ bằng mã ở đây: SVG sinh từ hàm, Chromium chụp ra PNG, rồi đổi sang WebP. Không có tệp
mô hình, không dùng ảnh hay tranh của ai. Nét mực và ánh đèn theo căn phòng Góc học. Mỗi bìa là một mô típ của khoá: Python là
con rắn bện thành nút, Database là các chìa khoá, Database Advanced là cây chỉ mục, Machine Learning là bản đồ đồng mức với
đường đi xuống đáy.

Trước 22/12/2026 ảnh dựng bằng Blender; chủ dự án bác vì "3D quá" và chốt tối đa 2.5D. Bản phẳng vẽ trước đó nữa cũng bị bác.

| Tệp | Việc |
|---|---|
| `but.mjs` | bút vẽ chung và các đồ vật: ván, đèn, cửa sổ, chậu cây, chồng sách nằm, cành thông |
| `sach.mjs` | bìa, tuyết đọng, sách mở, mặt bàn; tranh bìa lấy từ `cover-art.ts`, cùng hàm mà trang web dùng để khoanh mảnh dát vàng |
| `canh.mjs` | ghép thành cảnh kệ (`ke`) và cảnh bìa (`bia`), chỗ đứng của sách đọc từ `scene-layout.json` của trang web |
| `ve.mjs` | chụp ra PNG |
| `webp.py` | đổi sang WebP đúng cỡ, và vẽ bóng của sách (`bong`) |
| `chuyen/` | mười một cảnh ở trang mở chặng của sách Python, mỗi cảnh một bản trước và một bản sau khi bấm Chạy |
| `dung.sh` | chạy cả bước vẽ lẫn bước đổi |

```bash
(cd frontend && npm ci && npx playwright install chromium)   # hoặc đặt CHROMIUM=<đường tới chromium>
pip install pillow
scripts/tu-sach/dung.sh                                      # vẽ hết: chưa tới một phút
scripts/tu-sach/dung.sh sach-sql mo-sql                      # chỉ vẽ lại bìa Database
scripts/tu-sach/dung.sh chuyen                               # chỉ vẽ mười một cảnh mở chặng, khoảng một phút
scripts/tu-sach/dung.sh chuyen PD14                          # chỉ vẽ cảnh của phiếu mang mã bài PD14
```

Tên cảnh: `<ke|bia>-<mt|dt>[-noel]-<xa|gan>`. `mt` là khổ ngang, `dt` là khổ dọc; `-noel` là bản mùa Giáng Sinh, hết mùa trang tự
về bản thường. `xa` là tường và cửa sổ, `gan` là ván kệ và đồ vật trên nền trong suốt: hai lớp trượt lệch nhau lúc bấm vào
khoá, và đó là toàn bộ chiều sâu của trang.

## Cảnh ở trang mở chặng

Số, tên món và thứ tự trong cảnh đọc thẳng từ phiếu ở `stage-slips.ts`, nên cảnh và bảng trên phiếu luôn nói cùng một số. `canh.js`
xếp từng cảnh, `quan.js` là bối cảnh quán, `nguoi.js` là nhân vật (Linh, cô Tư, máy Nhanh) và đồ vật, `ve.js` ghép nét mực với ánh
sáng. Nhân vật và đồ vật lấy từ bản phim 2D của bài 1.

## Khi nào phải vẽ lại

- **Đổi số, đổi món hay thêm một phiếu trong `stage-slips.ts`**: vẽ lại cảnh của phiếu đó. Phiếu mới cần thêm một mục trong `canh.js`.

- **Khoá thêm hay bớt chặng.** Tranh bìa có đúng một mảnh cho mỗi chặng. Sửa `PRINTED_STAGES` trong `cover-art.ts` rồi vẽ lại
  `sach-<khoá>` và `mo-<khoá>`. Chưa vẽ lại thì bìa thôi dát vàng, và `bia-sach.test.mjs` đỏ.
- **Đổi tranh bìa, màu bìa hay tên khoá**: vẽ lại `sach-<khoá>`, `mo-<khoá>`; màu mực trên trang giấy (`--bs-primary-text`,
  `--bs-cover`) nằm ở `bookshelf-tokens.css`.
- **Dời ván kệ hay đổi khổ cảnh** trong `scene-layout.json`: vẽ lại cả tám cảnh. Chỉ dời sách theo chiều ngang thì không cần, vì
  sách và bóng của nó là ảnh riêng.
- **Đổi `--bs-canh`** (màu nền trang): đổi theo ở `chan()` trong `canh.mjs`, vì chân tường tan vào màu đó.

Phông trên bìa là Gloock và Yeseva One, chữ trong cảnh mở chặng là Be Vietnam Pro và JetBrains Mono (đều SIL OFL). `dung.sh` tự tải
từ Google Fonts; các phông này đã nằm sẵn trong ảnh.
