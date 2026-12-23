/**
 * `trust proxy` của Express và phép đo số hop proxy (T-06, #142).
 *
 * Tách khỏi api-gateway.setup.ts để có thể dựng một app Express trần trong test và chứng
 * minh hai điều bằng request thật (trust-proxy.spec.ts): (1) đặt ĐÚNG số hop thì
 * `X-Forwarded-For` do client tự bịa không đổi được `req.ip`; (2) đặt 0 sau proxy thì mọi
 * người chung một IP.
 */

type ExpressLike = { set: (k: string, v: unknown) => void };

/** Số hop đọc từ env. Joi đã từ chối giá trị không phải số nguyên 0–3 lúc khởi động. */
export function trustProxyHops(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.TRUST_PROXY_HOPS ?? 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * Giá trị là SỐ HOP, KHÔNG dùng `true`: `true` khiến Express tin toàn bộ chuỗi
 * X-Forwarded-For, kẻ tấn công chỉ cần bịa header là có IP mới mỗi request và vượt qua
 * rate-limit hoàn toàn. Chạy trực tiếp không proxy -> 0 (không gọi `set`).
 */
export function applyTrustProxy(app: ExpressLike, hops: number): void {
  if (hops > 0) app.set('trust proxy', hops);
}

/**
 * Bật phép đo `GET /health/proxy`. Mặc định TẮT: route trả 404 như không tồn tại.
 * Chỉ bật trong lúc đo (vài phút), rồi tắt — xem docs/HAN-MUC-VA-PROXY.md.
 */
export function proxyProbeEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.HEALTH_PROXY_PROBE === 'true';
}

export interface ProxyProbe {
  /** TRUST_PROXY_HOPS đang chạy. */
  trustProxyHops: number;
  /** Số mục trong X-Forwarded-For máy chủ nhận được. */
  forwardedEntries: number;
  /** req.ip có trùng mục TRÁI NHẤT của X-Forwarded-For không. */
  ipIsLeftmostForwarded: boolean;
}

/**
 * Kết quả đo, KHÔNG chứa địa chỉ IP nào (IP là dữ liệu cá nhân; số hop thì không).
 *
 * Cách đọc: gọi từ một máy thường, KHÔNG tự gửi X-Forwarded-For. Khi đó mỗi proxy phía
 * trước đã ghi đúng một mục, nên `forwardedEntries` = số hop cần đặt. Đặt xong, gọi lại:
 * `ipIsLeftmostForwarded` phải là true. Gửi kèm `X-Forwarded-For: 203.0.113.7` (IP bịa):
 * `forwardedEntries` tăng 1 và `ipIsLeftmostForwarded` phải là FALSE — tức IP bịa bị bỏ qua.
 */
export function proxyProbe(
  req: { ip?: string; headers: Record<string, string | string[] | undefined> },
  hops: number,
): ProxyProbe {
  const raw = req.headers['x-forwarded-for'];
  const joined = Array.isArray(raw) ? raw.join(',') : (raw ?? '');
  const entries = joined
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    trustProxyHops: hops,
    forwardedEntries: entries.length,
    ipIsLeftmostForwarded: entries.length > 0 && req.ip === entries[0],
  };
}
