#!/usr/bin/env bash
# Khôi phục một bản sao lưu .tar.age vào một DB TRỐNG rồi đối chiếu số hàng (issue #141).
#
# Dùng cho hai việc: diễn tập khôi phục (vào Postgres trên máy hay một Neon branch MỚI TẠO), và ngày
# thật cần lấy dữ liệu về. Script KHÔNG BAO GIỜ khôi phục đè: DB đích có bảng nào là dừng. Muốn thay DB
# production thì khôi phục vào một branch mới, kiểm, rồi trỏ ứng dụng sang (docs/PHAT-HANH.md §5).
#
# Cách dùng:
#   SAO_LUU_AGE_IDENTITY=~/.config/pe/sao-luu.key \
#   SAO_LUU_DB_DICH='postgres://...' \
#   SAO_LUU_XAC_NHAN_DICH=<host của DB đích, gõ lại bằng tay> \
#   bash scripts/sao-luu/khoi-phuc-thu.sh duong/dan/pe-20261222T190000Z.tar.age
#
# SAO_LUU_XAC_NHAN_DICH bắt người chạy gõ lại host đích: chép nhầm chuỗi kết nối production vào
# SAO_LUU_DB_DICH là lỗi dễ mắc nhất của việc này, và một DB trống thì không tự bảo vệ được nó.
# Kết quả chỉ in tên bảng lệch và số đếm tổng, không in dữ liệu.
set -euo pipefail
umask 077

DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=scripts/sao-luu/chung.sh
. "$DIR/chung.sh"

[ $# -eq 1 ] || chet "cách dùng: khoi-phuc-thu.sh <tệp .tar.age>"
goi=$1
[ -f "$goi" ] || chet "không thấy tệp $goi"
: "${SAO_LUU_AGE_IDENTITY:?thiếu SAO_LUU_AGE_IDENTITY (đường dẫn tệp khoá bí mật age)}"
: "${SAO_LUU_DB_DICH:?thiếu SAO_LUU_DB_DICH (DB trống để khôi phục vào)}"
: "${SAO_LUU_XAC_NHAN_DICH:?thiếu SAO_LUU_XAC_NHAN_DICH: gõ lại host của DB đích để xác nhận}"

can_lenh pg_restore psql age tar sha256sum awk sed sort

host_dich=$(host_cua "$SAO_LUU_DB_DICH")
[ "$host_dich" = "$SAO_LUU_XAC_NHAN_DICH" ] || chet "host xác nhận không khớp host của SAO_LUU_DB_DICH"

if [ -f "$goi.sha256" ]; then
  ( cd "$(dirname "$goi")" && sha256sum --quiet -c "$(basename "$goi").sha256" ) \
    || chet "sha256 không khớp: tệp hỏng hoặc bị sửa"
  bao "sha256 khớp"
else
  bao "cảnh báo: không có $goi.sha256 đi kèm, bỏ qua kiểm sha256 của tệp mã hoá"
fi

so_bang=$(dem_hang "$SAO_LUU_DB_DICH" | wc -l)
[ "$so_bang" -eq 0 ] || chet "DB đích đã có $so_bang bảng; script không khôi phục đè"

tam=$(mktemp -d)
trap 'rm -rf "$tam"' EXIT

age -d -i "$SAO_LUU_AGE_IDENTITY" "$goi" | tar -C "$tam" -xf - db.dump dem-hang.tsv thong-tin.txt
sha_ghi=$(sed -n 's/^sha256_db_dump=//p' "$tam/thong-tin.txt")
sha_that=$(sha256sum "$tam/db.dump" | cut -d' ' -f1)
[ "$sha_ghi" = "$sha_that" ] || chet "sha256 của db.dump không khớp thong-tin.txt"
bao "$(grep -E '^(moc_utc|postgres_nguon|so_bang)=' "$tam/thong-tin.txt" | tr '\n' ' ')"

v_dich=$(pg_major_may_chu "$SAO_LUU_DB_DICH" "DB đích")
v_nguon=$(sed -n 's/^postgres_nguon=//p' "$tam/thong-tin.txt")
[ "$v_dich" -ge "$v_nguon" ] || chet "DB đích Postgres $v_dich cũ hơn nguồn $v_nguon"

bao "pg_restore vào $host_dich"
pg_restore --dbname="$SAO_LUU_DB_DICH" --no-owner --no-privileges --exit-on-error \
  --single-transaction "$tam/db.dump"

dem_hang "$SAO_LUU_DB_DICH" > "$tam/dem-dich.tsv"
# Cùng một bản dump nên ở đây phải khớp TUYỆT ĐỐI, khác với lúc sao lưu (nguồn vẫn đang được ghi).
if cmp -s "$tam/dem-hang.tsv" "$tam/dem-dich.tsv"; then
  bao "khớp tuyệt đối: $(wc -l < "$tam/dem-dich.tsv") bảng, $(awk -F '\t' '{s += $2} END {print s}' "$tam/dem-dich.tsv") hàng"
else
  so_dem "$tam/dem-hang.tsv" "$tam/dem-dich.tsv" >&2 || true
  chet "số hàng sau khôi phục khác số hàng ghi lúc sao lưu"
fi
