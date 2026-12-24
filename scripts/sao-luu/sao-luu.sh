#!/usr/bin/env bash
set -euo pipefail
umask 077

DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=scripts/sao-luu/chung.sh
. "$DIR/chung.sh"

: "${SAO_LUU_NGUON:?thiếu SAO_LUU_NGUON (chuỗi kết nối DB nguồn)}"
: "${SAO_LUU_DB_TAM:?thiếu SAO_LUU_DB_TAM (DB trống để thử khôi phục)}"
: "${SAO_LUU_AGE_RECIPIENTS:?thiếu SAO_LUU_AGE_RECIPIENTS: không có khoá công khai thì không ghi bản sao lưu}"
THU_MUC=${SAO_LUU_THU_MUC:-backups/sao-luu}
TEN=${SAO_LUU_TEN:-pe}

can_lenh pg_dump pg_restore psql age tar sha256sum awk sed sort

host_nguon=$(host_cua "$SAO_LUU_NGUON")
host_tam=$(host_cua "$SAO_LUU_DB_TAM")
[ "$SAO_LUU_NGUON" != "$SAO_LUU_DB_TAM" ] || chet "DB tạm trùng DB nguồn"
case "$host_tam" in
  *neon.tech*) chet "DB tạm nằm trên Neon. Bước thử khôi phục chỉ chạy vào Postgres dùng một lần (container); khôi phục vào Neon branch thì dùng khoi-phuc-thu.sh" ;;
esac
case "$host_nguon" in
  *-pooler*) bao "cảnh báo: nguồn đi qua pooler. Neon khuyên pg_dump nối thẳng (bỏ '-pooler' khỏi host)" ;;
esac

recipients=()
for k in $SAO_LUU_AGE_RECIPIENTS; do
  [[ "$k" =~ ^age1[0-9a-z]{58}$ ]] || chet "SAO_LUU_AGE_RECIPIENTS có một mục không phải khoá công khai age (age1...)"
  recipients+=(-r "$k")
done
[ "${#recipients[@]}" -gt 0 ] || chet "SAO_LUU_AGE_RECIPIENTS rỗng"

v_nguon=$(pg_major_may_chu "$SAO_LUU_NGUON" "DB nguồn")
v_tam=$(pg_major_may_chu "$SAO_LUU_DB_TAM" "DB tạm")
v_dump=$(pg_major_cong_cu pg_dump)
bao "Postgres nguồn $v_nguon, pg_dump $v_dump, DB tạm $v_tam"
[ "$v_dump" -ge "$v_nguon" ] || chet "pg_dump $v_dump cũ hơn máy chủ $v_nguon: cài postgresql-client-$v_nguon"
[ "$v_tam" -ge "$v_nguon" ] || chet "DB tạm (Postgres $v_tam) cũ hơn nguồn ($v_nguon): dùng image postgres:$v_nguon"

so_bang_tam=$(dem_hang "$SAO_LUU_DB_TAM" | wc -l)
[ "$so_bang_tam" -eq 0 ] || chet "DB tạm đã có $so_bang_tam bảng; chỉ thử khôi phục vào DB trống"

tam=$(mktemp -d)
trap 'rm -rf "$tam"' EXIT
mkdir -p "$tam/goi"

moc=$(date -u +%Y%m%dT%H%M%SZ)
bao "đếm hàng ở nguồn"
dem_hang "$SAO_LUU_NGUON" > "$tam/dem-nguon.tsv"
[ -s "$tam/dem-nguon.tsv" ] || chet "nguồn không có bảng nào: sai DB hoặc role không thấy schema"

bao "pg_dump (định dạng custom, không owner, không quyền)"
pg_dump --dbname="$SAO_LUU_NGUON" --format=custom --compress=6 \
  --no-owner --no-privileges --no-subscriptions --no-publications \
  --file="$tam/goi/db.dump"

bao "thử khôi phục vào DB tạm"
pg_restore --dbname="$SAO_LUU_DB_TAM" --no-owner --no-privileges --exit-on-error \
  --single-transaction "$tam/goi/db.dump"

dem_hang "$SAO_LUU_DB_TAM" > "$tam/goi/dem-hang.tsv"
if ! so_dem "$tam/dem-nguon.tsv" "$tam/goi/dem-hang.tsv" >&2; then
  chet "bản dump khôi phục ra thiếu bảng hoặc thiếu dữ liệu; không ghi bản sao lưu này"
fi

{
  printf 'moc_utc=%s\n' "$moc"
  printf 'postgres_nguon=%s\npg_dump=%s\n' "$v_nguon" "$(pg_dump --version)"
  printf 'so_bang=%s\n' "$(wc -l < "$tam/goi/dem-hang.tsv")"
  printf 'sha256_db_dump=%s\n' "$(sha256sum "$tam/goi/db.dump" | cut -d' ' -f1)"
  printf 'git_sha=%s\n' "${GITHUB_SHA:-}"
  printf 'khoi_phuc_thu=dat\n'
} > "$tam/goi/thong-tin.txt"

mkdir -p "$THU_MUC"
dich="$THU_MUC/$TEN-$moc.tar.age"
tar -C "$tam/goi" -cf - db.dump dem-hang.tsv thong-tin.txt | age "${recipients[@]}" -o "$dich"
( cd "$THU_MUC" && sha256sum "$(basename "$dich")" > "$(basename "$dich").sha256" )

bao "xong: $(basename "$dich") ($(du -h "$dich" | cut -f1)), $(wc -l < "$tam/goi/dem-hang.tsv") bảng, khôi phục thử đạt"
printf '%s\n' "$dich"
