CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auth_sessions_token
  ON auth_sessions (token);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_user_read_created
  ON notifications (user_id, is_read, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_lesson_progress_user_course
  ON lesson_progress (user_id, course_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_xp_user_date
  ON user_daily_xp_logs (user_id, log_date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_xp_desc
  ON users (xp DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_streak_desc
  ON users (streak DESC);

CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS uq_lessons_course_sort
  ON lessons (course_id, sort_order);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_comments_post_parent_created
  ON comments (post_id, parent_comment_id, created_at);
