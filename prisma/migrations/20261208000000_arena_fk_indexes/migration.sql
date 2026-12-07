-- Ba cột khoá ngoại của Đấu trường chưa đứng đầu chỉ mục nào (bảng ra đời sau migration fk_indexes).
-- Chỉ THÊM chỉ mục; bảng còn nhỏ nên không cần CONCURRENTLY (Prisma bọc cả file trong một giao dịch).
-- Hoàn tác: DROP INDEX IF EXISTS "<tên>"; cho từng dòng.
CREATE INDEX IF NOT EXISTS "arena_matches_winner_id_idx" ON "arena_matches"("winner_id");
CREATE INDEX IF NOT EXISTS "arena_quiz_matches_winner_id_idx" ON "arena_quiz_matches"("winner_id");
CREATE INDEX IF NOT EXISTS "arena_submissions_user_id_idx" ON "arena_submissions"("user_id");
