import type { Instrumentation } from 'next';

// PostHog Logs: chỉ chạy ở Node runtime; module OTel nạp động để không lọt vào bundle edge/trình duyệt.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { initPostHogLogger, logInfo } = await import('./lib/posthog-logger');
  initPostHogLogger();
  logInfo('frontend_server_started', { node_env: process.env.NODE_ENV ?? 'unknown' });
}

// Lỗi khi máy chủ xử lý request: chỉ ghi đường dẫn (bỏ query), phương thức, loại route và tên lỗi/digest. Không ghi body hay nội dung lỗi.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { logError } = await import('./lib/posthog-logger');
    const e = err as { name?: string; digest?: string };
    logError('frontend_request_error', {
      path: request.path.split('?')[0],
      method: request.method,
      route_path: context.routePath,
      route_type: context.routeType,
      error_name: e?.name ?? 'Error',
      error_digest: e?.digest ?? '',
    });
  } catch {
    // Log không bao giờ được làm hỏng việc của ứng dụng.
  }
};
