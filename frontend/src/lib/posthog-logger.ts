// Xuất log phía máy chủ Next.js sang PostHog Logs qua OTLP. Chỉ Node runtime (instrumentation.ts nạp động).
// Logger riêng này chỉ nhận các dòng log do tích hợp PostHog thêm vào; log sẵn có của ứng dụng KHÔNG đi qua đây.
// Muốn đẩy thêm log của ứng dụng: gọi logInfo/logError ở chỗ cần (hoặc thêm một OTel log record vào cùng LoggerProvider).
import { SeverityNumber, type Logger } from '@opentelemetry/api-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';

type Attrs = Record<string, string | number | boolean>;

let provider: LoggerProvider | undefined;
let logger: Logger | undefined;

export function initPostHogLogger(): void {
  if (provider) return;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!token || !host) {
    if (process.env.NODE_ENV !== 'production') {
      const missing = !token ? 'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN' : 'NEXT_PUBLIC_POSTHOG_HOST';
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return;
  }

  try {
    // Logger lấy từ chính LoggerProvider này (không dùng global `logs`) để không thành no-op khi lệch phiên bản OTel.
    provider = new LoggerProvider({
      resource: resourceFromAttributes({ 'service.name': 'pe-usth-frontend' }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host.replace(/\/+$/, '')}/i/v1/logs`,
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          }),
        }),
      ],
    });
    logger = provider.getLogger('pe-usth-frontend');
  } catch {
    provider = undefined;
    logger = undefined;
    return;
  }

  // Chỉ xả log lúc tắt máy chủ; không chờ gì khi khởi động. Nhường việc thoát cho Next nếu Next đã có handler.
  process.once('SIGTERM', () => {
    void flushPostHogLogs().finally(() => {
      if (process.listenerCount('SIGTERM') === 0) process.kill(process.pid, 'SIGTERM');
    });
  });
}

function emit(severityNumber: SeverityNumber, severityText: string, body: string, attributes?: Attrs): void {
  try {
    logger?.emit({ body, severityNumber, severityText, attributes });
  } catch {
    // Log không bao giờ được làm hỏng việc của ứng dụng.
  }
}

export const logInfo = (body: string, attributes?: Attrs) => emit(SeverityNumber.INFO, 'INFO', body, attributes);
export const logError = (body: string, attributes?: Attrs) => emit(SeverityNumber.ERROR, 'ERROR', body, attributes);

/** Xả log còn trong bộ đệm, tối đa 2 giây, không bao giờ ném lỗi. */
export async function flushPostHogLogs(): Promise<void> {
  if (!provider) return;
  try {
    await Promise.race([provider.forceFlush(), new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
  } catch {
    // bỏ qua
  }
}
