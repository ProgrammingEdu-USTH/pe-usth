# Nhánh `chiem-tinh`: theme Đài thiên văn và cách đưa commit lên `main`

## Nhánh này có gì khác `main`

- Hai giao diện, người học đổi bằng nút trong Cài đặt: lofi (như `main`) và Đài thiên văn.
- Chưa chọn gì thì nhánh này vào Đài thiên văn, `main` vào lofi. Khác biệt nằm ở một dòng của
  `frontend/src/lib/giao-dien.ts`:

  ```ts
  export const GIAO_DIEN_KHI_CHUA_CHON: GiaoDien = 'thien-van'; // main: 'lofi'
  ```

  Trang chủ đi theo hằng số này (`lib/dai-thien-van/cau-hinh.ts` và `next.config.ts` đọc lại nó). Cookie
  `pe-giao-dien` chỉ giữ lựa chọn KHÁC mặc định.
- Phòng quan trắc ở `/dai-thien-van` (trên nhánh này `/` cũng là nó), phòng lofi "Góc học" ở `/goc-hoc`.
- Quán Mây giữ giao diện riêng ở cả hai giao diện.

## Viết giao diện thiên văn cho một màn

- Gốc của màn mang `data-tv-surface`; luật CSS mở bằng `html[data-theme="thien-van"]:has([data-tv-surface])`.
  Thiếu một trong hai là người dùng lofi bị đổi theo, hoặc màn không đổi gì.
- Luật viết ở tệp CSS riêng của theme, không sửa `auth.module.css`, `bookshelf.module.css`, `scene.css`.

## Đưa lên `main`

**Chủ dự án quyết 01/12: đủ màn rồi mới đưa trọn bộ.** Chưa đủ thì nhánh này là bản xem thử. Danh sách màn còn
thiếu: Kanzo `pe-usth#397`.

Công cụ xếp thử chuỗi commit lên `main` (dùng cả khi lấy commit từ nhánh của thành viên):

```bash
git fetch tester
node scripts/thu-pick-main.mjs                      # bảng: commit nào sạch, commit nào xung đột
node scripts/thu-pick-main.mjs <sha> <sha>          # đúng những commit này, theo thứ tự
node scripts/thu-pick-main.mjs --nhanh pick/ten     # kèm tạo một nhánh ở đỉnh chuỗi
```

Công cụ không đổi thư mục làm việc, không đổi nhánh, không push. Nó xếp chuỗi commit lên `tester/main` rồi in lệnh
đẩy lên nhánh thử `pick-chiem-tinh`. Từ đó mở PR hoặc fast-forward `main` như thường lệ.

Lấy từ nhánh của thành viên: thêm `--tu <commit mốc>` và chạy khi đang đứng ở nhánh đó, hoặc nêu đích danh các SHA.

Lịch sử nhánh này có một lần bỏ lofi (`ee48196b`) và một lần trả lại, nên chuỗi pick của riêng phần theme sẽ xung
đột nhiều. Lúc đưa trọn bộ, gộp nhánh vào một nhánh thử rồi đặt lại `GIAO_DIEN_KHI_CHUA_CHON` theo quyết định của
chủ dự án cho `main`.

Sau khi `main` nhận commit, chạy ở `main`:

```bash
node scripts/dem-ca-test.mjs        # số ca của main khác số ca của nhánh này
node scripts/check-moc-chay.mjs frontend
cd frontend && npm run typecheck && npm run lint -- --max-warnings 90 && npm run test:e2e
```

Ghi số mới vào `AGENTS.md`, `BAY-DA-GAP.md` và `scripts/nguong-mot-chieu.json` trong một commit riêng.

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
