-- Arena: trận chỉ kết thúc khi CẢ HAI đã chốt bài (hoặc hết giờ / đầu hàng), rồi phân định theo
-- số test đúng → Big O thời gian → Big O bộ nhớ → thời gian chạy → bộ nhớ → ai đạt sớm hơn.

-- Lý do kết thúc mới: cả hai đã chốt bài, máy phân định.
ALTER TYPE "arena_end_reason" ADD VALUE IF NOT EXISTS 'judged';

-- Thời điểm mỗi bên chốt bài (đúng hết test, hết lượt nộp, hoặc bấm "Chốt bài").
ALTER TABLE "arena_matches" ADD COLUMN "host_done_at" TIMESTAMPTZ(6);
ALTER TABLE "arena_matches" ADD COLUMN "guest_done_at" TIMESTAMPTZ(6);

-- Chi tiết phân định: tiêu chí quyết định + số liệu hai bên (để hiện ở màn kết quả).
ALTER TABLE "arena_matches" ADD COLUMN "judge" JSONB;
