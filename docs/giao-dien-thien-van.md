# Giao diện "Đài thiên văn": cổng đợt 2

Mã của giao diện này lên `main` từng lát nhỏ (issue #60). Cổng đợt 2 giữ cho người học không thấy
một giao diện nửa vời cho tới PR bật.

- **Đợt 1**: thứ người đã chọn "Đài thiên văn" đang thấy. 29 selector ở ba tệp, năm màn (Góc học,
  bài học, `/ide`, 404, trang lỗi).
- **Đợt 2**: mọi thứ thêm sau đó. Chỉ có hiệu lực khi `<html>` mang `data-tv-dot="2"`.

`SCRIPT_TRUOC_PAINT` và `datGiaoDien()` trong `frontend/src/lib/giao-dien.ts` đặt thuộc tính đó khi
đã chọn `thien-van` VÀ (`THIEN_VAN_DOT_2` bật HOẶC máy có cookie `pe-tv-thu=1`).

## Xem trước

Mở trang chủ kèm tham số, một lần, rồi chọn "Đài thiên văn" trong cài đặt:

- bật xem trước: `/?tv-thu=1`
- tắt: `/?tv-thu=0`

Cookie giữ một năm. Repo công khai nên đây là đường không quảng bá, không phải bí mật: không đặt
sau cổng này thứ gì mà người ngoài nhìn thấy thì gây hại. Playwright mở cổng bằng
`context.addCookies` với `pe-tv-thu=1`.

## Năm luật viết

1. **Luật CSS mới** mở bằng `html[data-theme="thien-van"][data-tv-dot="2"]:has([data-tv-surface])`.
   Trong CSS module: `:global(html[data-theme="thien-van"][data-tv-dot="2"]) .lop`. Không ngoại lệ,
   kể cả luật thêm cho màn đợt 1. Với màn bài học, `[data-tv-dot="2"]` là cổng duy nhất.
2. **Màn mới** khai `data-tv-surface="2"` ở gốc. Năm màn đợt 1 giữ `data-tv-surface=""`. Không viết
   trần `data-tv-surface`: React dựng ra `"true"` và không selector nào khớp.
3. **Selector đợt 1 khớp `[data-tv-surface=""]`**, không khớp theo sự có mặt. Ba khối token trong
   `theme-thien-van.css` có thêm vế `[data-tv-dot="2"]:has([data-tv-surface="2"])`. Token MỚI của
   đợt 2 nằm ở khối riêng theo luật 1.
4. **Mã JS rẽ nhánh cho hành vi mới** dùng `docDotTv()`, không dùng `docGiaoDien() === 'thien-van'`.
5. **Đường mới của đài** (`/dai-thien-van/**`) và rewrite `/` nằm sau cổng ở `next.config.ts`.
   Không cho máy chủ mở cổng bằng tham số trên URL: chỉ cookie.

## Ai canh

`frontend/e2e/unit/giao-dien.test.mjs` (cổng và "sổ đợt 1") và một ca trong
`frontend/e2e/mobile-responsive.spec.ts` (đọc thuộc tính trên DOM đã dựng của năm màn). Sổ đợt 1 đỏ
nghĩa là có luật theme đứng ngoài cổng: thêm cổng cho luật đó, đừng sửa con số.

Chứng minh người học không thấy gì đổi: ảnh đối chứng `frontend/e2e/doi-chung.spec.ts` (cách chạy
ở đầu tệp), tổ hợp `lofi-` và `tv-tat-`.

## Boong quan sát: trang chủ của đài

`/dai-thien-van` (và `/` khi đã chọn giao diện này) là một boong tàu nhìn ra hành tinh có vành. Mỗi
khoá là một nơi bay tới được, mỗi chặng là một vật bấm được: Python là hành tinh có quỹ đạo, Database
là hai thế giới nối nhau bằng khoá, Database Advanced là cây B+, Machine Learning là hai cụm sao.
Phòng quan trắc cũ ở `/dai-thien-van/phong`, bản đồ mọi bài ở `/dai-thien-van/vu-tru`.

- **Đường chính là chữ.** Sổ quan trắc đứng trước cảnh trong DOM và có đủ khoá, chặng, bài. Tranh mang
  `aria-hidden`; đích bấm trong tranh luôn `tabIndex={-1}` và luôn có bản bằng chữ trong sổ.
- **Hai bậc cảnh.** Màn rộng và máy có card đồ hoạ thì tải bộ vẽ WebGL2 (`lib/dai-thien-van/boong/`, dùng
  lại `troi/`, không three.js). Điện thoại, máy yếu, tiết kiệm dữ liệu, giảm chuyển động (D7,
  `troi/bac.ts`) thì dùng năm ảnh WebP do CHÍNH bộ vẽ đó chụp: một toàn cảnh cuộn ngang, bốn ảnh ghé gần.
- **Địa lý một chỗ**: `boong/dia-ly.ts` giữ vị trí khoá, hình các chặng và máy quay. Bộ vẽ, ảnh và nhãn
  cùng đọc nó. Sửa địa lý, shader hay số bài thì chụp lại ảnh (khoảng 10 giây):

  ```bash
  node scripts/dai-thien-van/chup-boong.mjs
  ```

  Lệnh ghi dấu vân tay địa lý vào `scripts/dai-thien-van/boong-anh.json`; `boong-quan-sat.test.mjs` đỏ khi
  dấu cũ. Dấu đó chỉ tính địa lý: sửa riêng shader thì không ca nào nhắc, phải tự nhớ chụp lại.
- **Tiến độ thật hoặc trống**: đi qua `useBookshelfProgress`, chưa có phiên thì không gọi API tiến độ.
- **Nguồn hình**: hành tinh, vành, mặt trời, sao, đá đều sinh bằng công thức trong shader; người, mèo và
  lan can là SVG vẽ tay trong `TienCanh.tsx`. Không dùng ảnh, tên hay bố cục của game nào, không dùng
  danh mục sao.

**Giới hạn đã biết**: trình duyệt của CI vẽ bằng CPU, nên e2e giả làm máy có card để đi qua cảnh sống; nó
chứng minh đường đi đúng, không chứng minh tốc độ trên máy thật.
