# Bộ quay phim mở đầu của bài 1

Sáu cảnh của phim và hai đoạn chiếu lại bài làm (`dem-khop`, `dem-lech`) là video quay sẵn từ một nhân vật 3D có khớp xương. Trang web chỉ
tải video và ảnh ở `frontend/public/quan-may/phim/`, không tải nhân vật.

## Nguồn

| Thứ | Lấy ở đâu | Giấy phép | sha256 |
|---|---|---|---|
| `Sendagaya_Shino.vrm` | https://github.com/madjin/vrm-samples | CC0, ghi ở trường `licenseName` trong tệp | `1e177c1a7b14f783a9c48395831db8616260d3bddd4154cb2784b779adca49b5` |
| `AnimationLibrary_Godot_Standard.gltf` và `.bin` | https://github.com/j-ponzo/gltf-universal-animation-library (Quaternius, bản Standard) | CC0 1.0, tệp LICENSE đi kèm | `0ff075c7ad6855c5c2c37a171592ee8f0d6ab2f58259e2be77a9b63dd8027765` và `6e65377d81558333c4093dbb144a48fd19019343d82b1a3a7992a98ec0e0543c` |

`anh/` là vải tạp dề, nơ, váy sơn lại từ ảnh gốc của nhân vật, và nền quán. Nhân vật và bộ chuyển động nặng khoảng 20 MB nên không nằm trong repo.

## Quay lại

```bash
cd scripts/phim-bai-1
npm i && npm run goi
export PHIM_KHO=/duong/dan/kho
node quay.mjs cong ra 1.5,3,4.8
node quay.mjs mo-man,cong,cat ra
node nen.mjs ra
```

- `PHIM_KHO` chứa `Sendagaya_Shino.vrm` và thư mục `glTF/` với hai tệp chuyển động. Không đặt thì đọc `kho/` cạnh tệp này.
- Dòng `quay.mjs` có thêm danh sách giây chỉ chụp ảnh ở những giây đó, mỗi cảnh vài giây. Xem ảnh trước rồi mới quay cả cảnh: khoảng 0,6 giây cho một
  hình trên máy không có card đồ hoạ, tức 2 tới 5 phút một cảnh.
- `nen.mjs` nén ra webm, mp4, ảnh đầu, ảnh cuối, và ghi `vet-dem.json` khi thư mục có đủ `dem-khop.json` và `dem-lech.json`. Cần `ffmpeg` có libvpx, libx264, libwebp.
- Bản cũ đã lên web mà quay lại `dem-khop` hoặc `dem-lech` thì đổi tên đoạn: trình duyệt giữ video một ngày, còn chỗ đặt số đi theo mã, giữ tên cũ thì số có thể nằm lệch.
- `kich.js` là kịch bản: mốc giây của tay, mắt, đồ vật, máy quay từng cảnh. `may.js` dựng quán và đặt tay bằng phép tính khớp ngược. `nhan-vat.js` nạp nhân vật.
  `lam.js` ghép nền, ánh sáng và ghi chỗ đặt số.
- Đổi độ dài một cảnh thì sửa cả `GIAY` ở `kich.js` và ở `frontend/src/lib/phim/nhip.ts`, rồi xem lại các mốc `luc()` ở `py01.ts`. `phim-bai-1.test.mjs` đỏ khi độ dài video lệch.
- Sau khi quay, xếp các hình liền nhau cạnh nhau mà xem: tay che mặt, tay che số, đồ vật tự đi, đầu bị cắt là những lỗi ca test không bắt được.
