#!/usr/bin/env bash
# Dựng lại ảnh của Tủ sách. Xem README.md. Dùng: ./dung.sh [tên ảnh ...]   (không ghi tên thì dựng hết)
set -euo pipefail
cd "$(dirname "$0")"
PY=${PY:-python3}
mkdir -p khuon ra

tai_phong() { # Google Fonts trả TTF khi không nhận ra trình duyệt
  [ -s "khuon/$2.ttf" ] || curl -fsSL "$(curl -fsSL -A python "https://fonts.googleapis.com/css2?family=$1" | grep -o 'https://[^)]*\.ttf' | head -1)" -o "khuon/$2.ttf"
}
tai_phong Gloock Gloock
tai_phong Yeseva+One YesevaOne
NODE_PATH=${NODE_PATH:-$(npm root -g)} node --experimental-strip-types khuon-in.mjs

KHOA="python sql database-advanced machine-learning"
do_net() { # tên ảnh → độ nét (điểm ảnh trên một đơn vị cảnh) và số mẫu
  case $1 in
    ke-dt|bia-dt) echo 1.7 64 ;;
    ke-mt|bia-mt) echo 1.5 64 ;;
    ban) echo 1.2 48 ;;
    mo-*) echo 0.8 48 ;;
    *) echo 1.2 64 ;;
  esac
}
[ $# -gt 0 ] || set -- ke-mt ke-dt bia-mt bia-dt ban $(for k in $KHOA; do echo "mo-$k sach-$k vang-$k"; done)
for ten in "$@"; do
  # shellcheck disable=SC2046
  "$PY" canh.py "$ten" $(do_net "$ten") "ra/$ten.png" >/dev/null
  echo "$ten $(date +%T)"
done
"$PY" webp.py ra ../../frontend/public/tu-sach
