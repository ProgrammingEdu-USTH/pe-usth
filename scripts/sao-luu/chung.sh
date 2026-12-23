# shellcheck shell=bash
# Hàm dùng chung cho sao-luu.sh và khoi-phuc-thu.sh (issue #141). Chỉ `source`, không chạy riêng.
#
# Luật xuyên suốt: KHÔNG in chuỗi kết nối, KHÔNG in một hàng dữ liệu nào. Repo này công khai, log của
# GitHub Actions cũng công khai, và bản dump chứa email cùng hash mật khẩu của người học. Thứ duy nhất
# được ra log là: số bảng, số bảng lệch, kích thước tệp, sha256, và câu báo lỗi.

bao() { printf '[sao-luu] %s\n' "$*" >&2; }
chet() { printf '[sao-luu] LỖI: %s\n' "$*" >&2; exit 1; }

can_lenh() {
  local l
  for l in "$@"; do
    command -v "$l" >/dev/null 2>&1 || chet "thiếu lệnh '$l' trên máy này"
  done
}

# Major version của máy chủ, đọc bằng server_version_num (170004 -> 17).
pg_major_may_chu() {
  local n
  n=$(psql "$1" -XAtq -v ON_ERROR_STOP=1 -c 'SHOW server_version_num') || chet "không nối được tới $2"
  printf '%s\n' $(( n / 10000 ))
}

pg_major_cong_cu() {
  # "pg_dump (PostgreSQL) 17.4 (Ubuntu ...)" -> 17
  "$1" --version | sed -E 's/^[^0-9]*([0-9]+).*/\1/'
}

# In "schema.bang<TAB>số hàng" cho mọi bảng thường của mọi schema không phải hệ thống, đã sắp xếp.
# Đếm chính xác bằng count(*), không dùng reltuples (ước lượng, có thể bằng 0 khi chưa ANALYZE).
dem_hang() {
  psql "$1" -XAtq -v ON_ERROR_STOP=1 -F $'\t' <<'SQL' | LC_ALL=C sort
SELECT format('SELECT %L, count(*) FROM %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p')
  AND NOT c.relispartition
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND n.nspname NOT LIKE 'pg\_%'
ORDER BY 1
\gexec
SQL
}

# So hai bảng đếm (nguồn lúc dump, bản đã khôi phục). In một báo cáo ngắn ra stdout.
# Trượt (trả 1) khi: tập bảng khác nhau, hoặc một bảng có hàng ở nguồn mà rỗng sau khi khôi phục.
# Số hàng lệch nhỏ KHÔNG tính là trượt: lượt đếm nguồn và bản dump không cùng một snapshot, trong lúc
# dump người học vẫn ghi tiếp. Số bảng lệch vẫn được in ra để người đọc thấy.
so_dem() {
  local nguon="$1" khoi_phuc="$2"
  awk -F '\t' '
    NR == FNR { a[$1] = $2; next }
    { b[$1] = $2 }
    END {
      hong = 0; lech = 0; nb = 0
      for (t in a) {
        nb++
        if (!(t in b)) { print "  thiếu sau khôi phục: " t; hong = 1; continue }
        if (a[t] + 0 > 0 && b[t] + 0 == 0) { print "  rỗng sau khôi phục: " t; hong = 1 }
        else if (a[t] != b[t]) lech++
      }
      for (t in b) if (!(t in a)) { print "  thừa sau khôi phục: " t; hong = 1 }
      printf "  %d bảng, %d bảng số hàng lệch nhẹ (ghi trong lúc dump)\n", nb, lech
      exit hong
    }' "$nguon" "$khoi_phuc"
}

# Lấy host từ chuỗi kết nối (postgres://user:pass@HOST:port/db?...), không in gì.
host_cua() {
  printf '%s' "$1" | sed -E 's#^[a-z]+://([^@/]*@)?([^:/?]+).*#\2#'
}
