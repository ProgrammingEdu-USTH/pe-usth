import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Chọn driver theo nơi DB đứng.
 *
 * Vì sao có hai: `PrismaNeon` nói chuyện qua WebSocket với PROXY của Neon, không nói giao thức Postgres
 * thường — trỏ nó vào một Postgres cài trên máy (`localhost:5432`) thì kết nối hỏng ngay với một
 * `ErrorEvent` không có thông điệp (đo 20/12/2026 trên PostgreSQL 19). Nên DB ở chính máy này đi
 * `PrismaPg` (TCP thường), mọi chỗ khác giữ nguyên `PrismaNeon` như trước — production không đổi.
 */
const HOST_TREN_MAY = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function laDbTrenMay(connectionString: string): boolean {
  try {
    return HOST_TREN_MAY.has(new URL(connectionString).hostname);
  } catch {
    return false;
  }
}

export function taoAdapter(
  connectionString: string,
  tuyChon: {
    max?: number;
    connectionTimeoutMillis?: number;
    idleTimeoutMillis?: number;
  } = {},
) {
  if (laDbTrenMay(connectionString)) {
    // PHIÊN PHẢI Ở UTC. PrismaPg ghi/đọc timestamptz như giờ UTC mà BỎ phần múi giờ, nên trên một Postgres cài
    // ở máy Việt Nam (TimeZone = Asia/Bangkok) mọi mốc lệch 7 tiếng: bài xong lúc 20:01 ngày 14/12 giờ VN đọc ra
    // 20:01Z → `toStudyDate` báo ngày 15/12 (đo 20/12/2026). Neon chạy UTC nên đường Neon chưa từng gặp.
    return new PrismaPg({
      connectionString,
      options: '-c TimeZone=UTC',
      ...tuyChon,
    });
  }
  return new PrismaNeon({ connectionString, ...tuyChon });
}
