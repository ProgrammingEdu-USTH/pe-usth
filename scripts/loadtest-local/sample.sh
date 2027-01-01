#!/bin/bash
# Lấy mẫu mỗi giây: số kết nối Postgres đang mở/đang chạy, CPU% và RSS của tiến trình API.
OUT=$1; PID=$(pgrep -f "dist/main.js" | tail -1)
while true; do
  C=$(psql -U postgres -h 127.0.0.1 -d pe_lt -tAc "select count(*)||','||count(*) filter (where state='active') from pg_stat_activity where datname='pe_lt'")
  P=$(ps -o %cpu=,rss= -p $PID | awk '{print $1","$2}')
  echo "$(date +%s),$C,$P" >> $OUT; sleep 1
done
