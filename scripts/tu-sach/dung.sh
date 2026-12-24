#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p phong

tai_phong() {
  [ -s "phong/$2.ttf" ] || curl -fsSL "$(curl -fsSL -A python "https://fonts.googleapis.com/css2?family=$1" | grep -o 'https://[^)]*\.ttf' | head -1)" -o "phong/$2.ttf"
}
tai_phong Gloock Gloock
tai_phong Yeseva+One YesevaOne
node --experimental-strip-types ve.mjs "$@"
"${PY:-python3}" webp.py ra ../../frontend/public/tu-sach
