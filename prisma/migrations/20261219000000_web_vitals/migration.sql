CREATE TABLE IF NOT EXISTS "web_vitals" (
  "id" BIGSERIAL PRIMARY KEY,
  "metric" VARCHAR(4) NOT NULL CHECK (metric IN ('LCP', 'INP', 'CLS', 'TTFB')),
  "value" DOUBLE PRECISION NOT NULL CHECK (value >= 0 AND value < 'Infinity'::float8),
  "page_path" VARCHAR(64) NOT NULL CHECK (page_path IN (
    '/', '/ide', '/login', '/register', '/reset-password', '/goc-hoc', '/may-tinh',
    '/bookshelf', '/lo-trinh', '/lo-trinh/backend', '/dai-thien-van', '/interface',
    '/auth/callback', '/bookshelf/:courseSlug', '/card/:cardId', '/lesson/:courseId',
    '/du-an/:id', '/thu-90-giay', '/khao-sat', '/cup',
    '/bat-loi-ai', '/bat-loi-ai/tong-hop', '/dai-thien-van/vu-tru'
  )),
  "device_type" VARCHAR(7) NOT NULL CHECK (device_type IN ('mobile', 'desktop')),
  "network_type" VARCHAR(7) NOT NULL CHECK (network_type IN ('slow-2g', '2g', '3g', '4g', 'unknown')),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_web_vitals_created ON web_vitals (created_at);

ALTER TABLE "web_vitals" DROP CONSTRAINT IF EXISTS "web_vitals_page_path_check";
ALTER TABLE "web_vitals" ADD CONSTRAINT "web_vitals_page_path_check" CHECK (page_path IN (
  '/', '/ide', '/login', '/register', '/reset-password', '/goc-hoc', '/may-tinh',
  '/bookshelf', '/lo-trinh', '/lo-trinh/backend', '/dai-thien-van', '/interface',
  '/auth/callback', '/bookshelf/:courseSlug', '/card/:cardId', '/lesson/:courseId',
  '/du-an/:id', '/thu-90-giay', '/khao-sat', '/cup',
  '/bat-loi-ai', '/bat-loi-ai/tong-hop', '/dai-thien-van/vu-tru'
));
