#!/usr/bin/env bash
# Sao lưu DB bằng pg_dump, THỬ KHÔI PHỤC ngay vào một DB tạm, rồi mã hoá bằng age (issue #141).
#
# Vì sao có tệp này: Neon gói Free chỉ giữ khoảng 6 giờ lịch sử để khôi phục theo thời điểm. Một lỗi phát
# hiện sau nửa ngày (migration hỏng, script dọn dữ liệu chạy nhầm) là mất tiến độ của người học, không
# lấy lại được. Một bản dump mỗi ngày đẩy cửa sổ đó ra N ngày.
#
# Vì sao THỬ KHÔI PHỤC trong cùng lượt chạy: bản sao lưu chưa từng được khôi phục thì chưa biết có dùng
# được không. Lượt chạy chỉ xanh khi bản dump đã nạp được vào một Postgres trống và đủ mọi bảng.
#
# Vì sao BẮT BUỘC mã hoá: repo này công khai. Artifact của GitHub Actions trên repo công khai thì người
# có tài khoản GitHub tải được, và bản dump chứa email cùng hash mật khẩu. Tệp rời khỏi máy chạy chỉ ở
# dạng .age; bản rõ nằm trong thư mục tạm quyền 700 và bị xoá khi script thoát, kể cả khi lỗi.
#
# Biến môi trường (không nhận qua tham số dòng lệnh để chuỗi kết nối không lọt vào lịch sử shell):
#   SAO_LUU_NGUON            chuỗi kết nối DB cần sao lưu. Nên là host KHÔNG có "-pooler" và một role
#                            chỉ đọc. BÍ MẬT.
#   SAO_LUU_DB_TAM           chuỗi kết nối một DB TRỐNG để thử khôi phục (container dùng một lần).
#   SAO_LUU_AGE_RECIPIENTS   khoá CÔNG KHAI age của người được giải mã, cách nhau bằng dấu cách/xuống dòng.
#   SAO_LUU_THU_MUC          nơi ghi kết quả; mặc định backups/sao-luu (git đã bỏ qua backups/).
#   SAO_LUU_TEN              tiền tố tên tệp; mặc định "pe".
#
# Kết quả: <thư mục>/<tên>-<UTC>.tar.age (bên trong: db.dump, dem-hang.tsv, thong-tin.txt) và
# <tên>-<UTC>.tar.age.sha256. Thoát 0 chỉ khi dump, khôi phục thử và mã hoá đều xong.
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

# Khoá công khai: kiểm hình dạng trước khi tốn công dump. age tự kiểm lại lần nữa khi mã hoá.
recipients=()
for k in $SAO_LUU_AGE_RECIPIENTS; do
  [[ "$k" =~ ^age1[0-9a-z]{58}$ ]] || chet "SAO_LUU_AGE_RECIPIENTS có một mục không phải khoá công khai age (age1...)"
  recipients+=(-r "$k")
done
[ "${#recipients[@]}" -gt 0 ] || chet "SAO_LUU_AGE_RECIPIENTS rỗng"

# Phiên bản: pg_dump phải cùng hoặc mới hơn máy chủ nguồn; DB tạm cũng vậy, không thì pg_restore có thể
# vấp cú pháp mới. Báo rõ ở đây thay vì để pg_dump in một dòng khó hiểu.
v_nguon=$(pg_major_may_chu "$SAO_LUU_NGUON" "DB nguồn")
v_tam=$(pg_major_may_chu "$SAO_LUU_DB_TAM" "DB tạm")
v_dump=$(pg_major_cong_cu pg_dump)
bao "Postgres nguồn $v_nguon, pg_dump $v_dump, DB tạm $v_tam"
[ "$v_dump" -ge "$v_nguon" ] || chet "pg_dump $v_dump cũ hơn máy chủ $v_nguon: cài postgresql-client-$v_nguon"
[ "$v_tam" -ge "$v_nguon" ] || chet "DB tạm (Postgres $v_tam) cũ hơn nguồn ($v_nguon): dùng image postgres:$v_nguon"

# DB tạm phải TRỐNG: chặn trường hợp trỏ nhầm SAO_LUU_DB_TAM sang một DB đang dùng rồi đè lên nó.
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
