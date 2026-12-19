-- Issue #9: số đo hiệu năng THẬT từ trình duyệt (LCP/INP/CLS/TTFB), chỉ ghi sau
-- khi `learning_event_consents` có hàng mới nhất `granted = true` và
-- `version = '2026-12-17'` (PHIEN_BAN_WEB_VITALS — xem
-- src/learning-events/learning-event-consent.ts). Bảng này KHÔNG có cột nào
-- định danh người học (không user_id, không IP): mỗi hàng là MỘT chỉ số của
-- MỘT lượt xem trang, không cần gắn với ai để tính p75 theo trang/thiết bị.
--
-- Bảng mới có 0 hàng khi tạo, nên chỉ ADD, không rủi ro dữ liệu có sẵn.
-- Hoàn tác: tắt route ghi (gỡ WebVitalsModule) rồi `DROP TABLE web_vitals;`.
--
-- `metric`/`page_path`/`device_type`/`network_type` đều CHECK theo một danh
-- sách hữu hạn — khớp đúng ROUTE_ALLOWLIST và hai enum trong
-- src/web-vitals/dto/create-web-vital.dto.ts (lớp ứng dụng từ chối TRƯỚC khi
-- chạm DB; CHECK ở đây là lớp phòng thủ thứ hai, đúng chủ đích OWASP API4:2023
-- đã áp cho src/learning-events). Thêm một trang/metric mới thì sửa CẢ HAI chỗ
-- — `create-web-vital.dto.spec.ts` có ca đọc thẳng file migration này để đối
-- chiếu hai danh sách, tránh lệch âm thầm.
CREATE TABLE IF NOT EXISTS "web_vitals" (
  "id" BIGSERIAL PRIMARY KEY,
  "metric" VARCHAR(4) NOT NULL CHECK (metric IN ('LCP', 'INP', 'CLS', 'TTFB')),
  "value" DOUBLE PRECISION NOT NULL CHECK (value >= 0 AND value < 'Infinity'::float8),
  "page_path" VARCHAR(64) NOT NULL CHECK (page_path IN (
    '/', '/ide', '/login', '/register', '/reset-password', '/goc-hoc', '/may-tinh',
    '/bookshelf', '/lo-trinh', '/lo-trinh/backend', '/dai-thien-van', '/interface',
    '/auth/callback', '/bookshelf/:courseSlug', '/card/:cardId', '/lesson/:courseId',
    '/du-an/:id'
  )),
  "device_type" VARCHAR(7) NOT NULL CHECK (device_type IN ('mobile', 'desktop')),
  "network_type" VARCHAR(7) NOT NULL CHECK (network_type IN ('slow-2g', '2g', '3g', '4g', 'unknown')),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Phục vụ cả báo cáo p75 (scripts/web-vitals/p75.sql, lọc theo cửa sổ thời
-- gian) và dọn quá hạn 90 ngày (scripts/web-vitals/cleanup.ts).
CREATE INDEX IF NOT EXISTS idx_web_vitals_created ON web_vitals (created_at);

-- Sửa CHECK `page_path` cho DB nào đã có bảng `web_vitals` từ TRƯỚC migration
-- này — đo được trên branch thử cá nhân (19/12/2026): một migration cùng tên
-- `20261217000000_web_vitals` của một nhánh làm việc khác đã tạo bảng với
-- danh sách trang CŨ (`/profile`, `/practice`, `/onboarding`,
-- `/lesson/python_advanced` tả nguyên văn thay vì mẫu `/lesson/:courseId`) —
-- không khớp `DUONG_DAN_CO_DINH`/`MAU_DONG` ở create-web-vital.dto.ts của
-- nhánh này. `CREATE TABLE IF NOT EXISTS` ở trên không sửa được constraint
-- của bảng đã có sẵn, nên đổi riêng bằng ALTER. An toàn trên CẢ hai trường
-- hợp: bảng vừa tạo (constraint đã đúng, đổi tên rồi gán lại giống hệt là
-- no-op) lẫn bảng cũ còn danh sách sai (bảng không hàng nào vi phạm — 0 dòng
-- khi đo — nên ALTER không bao giờ bị từ chối vì dữ liệu hiện có).
ALTER TABLE "web_vitals" DROP CONSTRAINT IF EXISTS "web_vitals_page_path_check";
ALTER TABLE "web_vitals" ADD CONSTRAINT "web_vitals_page_path_check" CHECK (page_path IN (
  '/', '/ide', '/login', '/register', '/reset-password', '/goc-hoc', '/may-tinh',
  '/bookshelf', '/lo-trinh', '/lo-trinh/backend', '/dai-thien-van', '/interface',
  '/auth/callback', '/bookshelf/:courseSlug', '/card/:cardId', '/lesson/:courseId',
  '/du-an/:id'
));
