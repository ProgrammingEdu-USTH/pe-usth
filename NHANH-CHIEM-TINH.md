# Nhánh `chiem-tinh`: theme Đài thiên văn và cách đưa commit lên `main`

## Nhánh này có gì khác `main`

- Chỉ có một giao diện: Đài thiên văn.
- Phòng quan trắc ở `/dai-thien-van`. Trên nhánh này cờ trang chủ BẬT nên `/` hiện phòng quan trắc, còn phòng lofi
  "Góc học" ở `/goc-hoc`.
- Cờ nằm ở một dòng: `frontend/src/lib/dai-thien-van/cau-hinh.ts` → `DAI_LA_TRANG_CHU`. Giá trị tắt (`false`) giữ
  trang chủ như `main`.

## Đưa lên `main`

```bash
git fetch tester
node scripts/thu-pick-main.mjs                      # bảng: commit nào sạch, commit nào xung đột
node scripts/thu-pick-main.mjs <sha> <sha>          # đúng những commit này, theo thứ tự
node scripts/thu-pick-main.mjs --nhanh pick/ten     # kèm tạo một nhánh ở đỉnh chuỗi
```

Công cụ không đổi thư mục làm việc, không đổi nhánh, không push. Nó xếp chuỗi commit lên `tester/main` rồi in lệnh
đẩy lên nhánh thử `pick-chiem-tinh`. Từ đó mở PR hoặc fast-forward `main` như thường lệ.

Lấy từ nhánh của thành viên: thêm `--tu <commit mốc>` và chạy khi đang đứng ở nhánh đó, hoặc nêu đích danh các SHA.

Sau khi `main` nhận commit, chạy ở `main`:

```bash
node scripts/dem-ca-test.mjs        # số ca của main khác số ca của nhánh này
node scripts/check-moc-chay.mjs frontend
cd frontend && npm run typecheck && npm run lint -- --max-warnings 90 && npm run test:e2e
```

Ghi số mới vào `AGENTS.md`, `BAY-DA-GAP.md` và `scripts/nguong-mot-chieu.json` trong một commit riêng.

## Muốn đưa trang chủ mới lên `main`

Pick các commit sạch sẽ mang phòng quan trắc vào `/dai-thien-van` với cờ TẮT. Người học không thấy đổi gì ở `/`.
Khi quyết đổi trang chủ, pick thêm đích danh commit `[chi-chiem-tinh] feat(dai-thien-van): bat co`.

## Quy ước viết commit ở nhánh này

| Loại | Cách viết | Công cụ xử lý |
|---|---|---|
| Tính năng, sửa lỗi | tự đứng được trên `main` | đưa lên |
| Số mốc | commit riêng, mở đầu `moc:` | bỏ qua |
| Chỉ dành cho nhánh | gắn `[chi-chiem-tinh]` | bỏ qua, trừ khi nêu đích danh |
| Gộp `main` | commit gộp | bỏ qua |

Ba tệp số mốc luôn giữ bản của `main`, kể cả khi commit tính năng có sửa chúng. Commit sửa `AGENTS.md` để thêm
HƯỚNG DẪN (không phải số) sẽ mất phần đó khi đi qua công cụ: sửa tay ở `main`.

Một commit báo xung đột thì các commit dựa vào nó có thể vỡ theo, dù công cụ vẫn báo sạch. Chạy test trên chuỗi đã
xếp trước khi đưa lên `main`.
