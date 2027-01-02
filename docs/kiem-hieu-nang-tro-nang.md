# Kiểm hiệu năng (điện thoại) và trợ năng cho 7 trang (issue #12)

Trang: `/`, `/lo-trinh`, `/bookshelf/python`, `/lesson/python_advanced?lesson=0`, `/ide`, `/quan-may`, `/login`.

## Chạy

```bash
cd frontend
npm run test:hieu-nang                      # build, mở máy chủ ở cổng 3112, đo và kiểm (khoảng 3 phút)
HIEU_NANG_CHI_IN=1 npm run test:hieu-nang   # chỉ in số đo hiệu năng, không so ngưỡng; axe vẫn kiểm
npm run test:hieu-nang -- -g "axe: /login"  # một ca
```

Biến môi trường: `E2E_BASE_URL` (dùng máy chủ đang chạy, bỏ bước build), `HIEU_NANG_PORT`, `PW_CHROMIUM` (đường dẫn tệp
chạy Chromium khi máy không có đúng bản của Playwright), `PW_CHANNEL`.

Bộ này tách khỏi `npm run test:e2e`: cấu hình riêng `e2e/hieu-nang.config.ts`, và cấu hình e2e cũ bỏ qua spec này.
CI chạy ở job `hieu-nang`.

## Cách đo

- Khung 375×812, DPR 3, cảm ứng, bộ nhớ đệm trống (mỗi lượt một context mới).
- CDP: CPU chậm 4 lần, mạng 1,6 Mbps, RTT 150 ms. Mỗi trang 3 lượt, lấy trung vị.
- Giờ cố định 15/03/2027 10:00 giờ Việt Nam (cảnh ngày đêm và tuyết không đổi theo lúc chạy). Riêng `/bookshelf` chọn
  ảnh mùa lễ ở máy chủ, theo ngày BUILD; ảnh mùa lễ nặng hơn, ngưỡng đo trong mùa lễ nên trùm cả hai.
- LCP, CLS (cửa sổ phiên), TBT (tổng phần quá 50 ms của các longtask sau FCP). Cửa sổ đo kết thúc khi nội dung chính đã
  hiện và mạng cùng nguồn lặng 2 giây.
- `byte` và `request`: tài nguyên cùng nguồn, mỗi URL tính một lần (chặn request bằng Playwright làm tắt bộ nhớ đệm HTTP).
- `/` đo với người vào lần đầu: không đặt `pe-da-chao`, nên là màn chào.
- Bài học của khách: `/api/hoc-thu/lessons/1/content` được giả bằng `scripts/pe-da/out/lessons/001-PY01.json`, có trễ
  theo cùng đường truyền. Không gọi API thật. API lạ chưa được giả làm ca đỏ.
- `/pyodide/**` bị giữ lại, không tải: bộ chạy Python nặng vài MB, chạy nền, làm số byte phụ thuộc lúc chụp. Chỉ ghi lại
  trang CÓ xin tải hay không (`taiPython`). Byte của Python không nằm trong ngưỡng.
- Không gì ra ngoài localhost: Chromium chạy với `--host-resolver-rules` và mọi request ngoài bị huỷ. Máy chủ ngoài mà
  trang xin phải có trong `ngoaiDaChan`. Hiện chỉ `/quan-may` xin `fonts.googleapis.com`, nên số đo của nó KHÔNG gồm
  phông Google mà người dùng thật phải tải.

## Số đo (Windows cá nhân, Chromium headless shell 1228, 3 đợt × 3 lượt, trung vị mỗi đợt)

| Trang | LCP ms | TBT ms | CLS | byte | request | Python |
|---|---|---|---|---|---|---|
| `/` | 1876 · 1888 · 1920 | 301 · 326 · 300 | 0 | 777 401 | 45 | không |
| `/lo-trinh` | 1196 · 1216 · 1184 | 173 · 258 · 184 | 0,141 | 844 858–844 881 | 73 | không |
| `/bookshelf/python` | 1336 · 1432 · 1348 | 77 · 105 · 73 | 0,002 | 676 602–678 709 | 51–52 | không |
| bài học | 3444 · 3456 · 3412 | 132 · 132 · 122 | 0,024 | 512 583–512 589 | 39 | có |
| `/ide` | 2692 · 2756 · 2680 | 114 · 138 · 146 | 0,131–0,133 | 516 380 | 51 | có |
| `/quan-may` | 2564 · 2636 · 2572 | 0 | 0 | 297 442 | 32 | không |
| `/login` | 876 · 856 · 844 | 76 · 86 · 72 | 0 | 458 734 | 38 | không |

Lượt đơn lẻ dao động nhiều hơn trung vị: LCP của `/` có lượt 2592 so với 1,9 giây thường gặp.

Số đo trên runner CI (ubuntu-latest, 02/01/2027, trung vị 3 lượt, PR #197):

| Trang | LCP ms | TBT ms | CLS | byte | request |
|---|---|---|---|---|---|
| `/` | 1844 | 380 | 0 | 802 437 | 46 |
| `/lo-trinh` | 2356 | 175 | 0,241 | 844 809 | 73 |
| `/bookshelf/python` | 1268 | 122 | 0,001 | 676 608 | 51 |
| bài học | 3424 | 119 | 0,024 | 512 586 | 39 |
| `/ide` | 2676 | 169 | 0,131 | 514 290 | 50 |
| `/quan-may` | 2268 | 0 | 0 | 297 442 | 32 |
| `/login` | 700 | 138 | 0,001 | 458 726 | 38 |

**CLS của `/lo-trinh` phụ thuộc phông dự phòng của máy** (0,14 ở Windows, 0,24 ở runner). Câu "Mình muốn dựng…" hiện trước bằng
phông dự phòng, rộng hơn; phông của web về thì câu đó bớt dòng và cả thẻ bài bên dưới nhảy lên. Chặn mọi tệp phông thì CLS bằng 0.
Đây là lỗi có sẵn của trang, chưa sửa. CLS của `/ide` cũng trên mức tốt 0,1, chưa tìm nguyên nhân.

Đây KHÔNG phải điểm Lighthouse: không mô phỏng như Lighthouse, không có Speed Index, TBT tính tới lúc mạng lặng chứ không
tới TTI. Chỉ dùng để so bản này với bản trước.

## Siết ngưỡng

Ngưỡng ở một tệp: `frontend/e2e/hieu-nang-nguong.json`, đặt theo số đo trên runner CI: LCP và TBT để biên rộng vì hai số này dao động
theo lượt chạy, byte tối đa khoảng +6%, request +2 đến +4, CLS +0,02 đến +0,03. Chỉ hạ, không nới; muốn nới thì nói lý do trong PR. Siết tiếp
thì đọc các dòng `SỐ ĐO` trong log của job `hieu-nang`.

## Trợ năng

axe-core 4.13.0 (MPL-2.0, đã có trong `node_modules` qua `eslint-config-next`, không thêm dependency). Thiếu nó thì ca
đỏ. Chạy ở 375×812, giảm chuyển động, trên màn đầu tiên của mỗi trang. Lỗi `serious` hoặc `critical` làm đỏ, trừ nợ đã
khai ở `noTroNang` (trang → mã luật → số phần tử). Nhiều hơn số khai là đỏ, ít hơn cũng đỏ.

Nợ `serious`/`critical` hiện tại: không có. Hai lỗi `moderate` chỉ in ra, không làm đỏ:

- bài học: `page-has-heading-one` (trang không có `h1`);
- `/ide`: `heading-order` (thẻ dự án gợi ý dùng `h3`).

Giới hạn: chỉ kiểm trạng thái đầu của trang (không mở ngăn kéo, hộp thoại, màn sau); axe không phán được tương phản trên
ảnh nền; phụ thuộc `eslint-config-next` để có axe-core, nên bản đó đổi thì phiên bản axe đổi theo.

## Vì sao chưa dùng Lighthouse

Issue yêu cầu chủ dự án duyệt trước khi thêm dependency. Lighthouse (Apache-2.0) chưa được duyệt nên bộ này dùng
Playwright và CDP đã có. Khi được duyệt, thêm nó là một việc riêng.
