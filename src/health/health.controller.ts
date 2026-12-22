import {
  Controller,
  HttpCode,
  Get,
  HttpStatus,
  Logger,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public.decorators';
import { PrismaService } from 'src/prisma/prisma.service';

/** Kết quả kiểm tra DB được dùng lại trong bao lâu (ms). */
const DB_CHECK_TTL_MS = Number(process.env.HEALTH_DB_TTL_MS ?? 5000);

/**
 * Lỗi từ adapter Neon thường có `message` RỖNG (nguyên nhân nằm ở `name`,
 * `code` hoặc `cause`), nên log "Health check DB thất bại: " trống trơn và
 * không ai biết DB hỏng vì sai mật khẩu, sai host hay hết hạn mức.
 */
export function describeDbError(e: unknown): string {
  const parts: string[] = [];
  let cur: unknown = e;
  for (let i = 0; i < 4 && cur != null; i++) {
    if (cur instanceof Error) {
      const code = (cur as { code?: unknown }).code;
      parts.push(
        [cur.name, typeof code === 'string' ? code : '', cur.message]
          .filter(Boolean)
          .join(' '),
      );
      cur = cur.cause;
    } else {
      parts.push(typeof cur === 'string' ? cur : JSON.stringify(cur));
      break;
    }
  }
  return parts.join(' <- ') || 'không rõ nguyên nhân';
}

// /health nằm ở root (đã exclude khỏi prefix 'api' trong api-getway.setup.ts).
@Controller('health')
@Public()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  /** Kết quả kiểm tra DB gần nhất, dùng lại trong DB_CHECK_TTL_MS. */
  private dbCache: { ok: boolean; checkedAt: number; error?: string } = {
    ok: true,
    checkedAt: 0,
  };
  /** Lời gọi kiểm tra đang bay — gộp mọi request cùng lúc vào 1 truy vấn. */
  private inFlight: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Liveness: tiến trình còn sống. KHÔNG hỏi DB, nên không nói gì về DB.
   *
   * Tới 23/12/2026 đường này chạy `SELECT 1` (gộp còn tối đa một lượt mỗi 5
   * giây). Đường kiểm sức khoẻ của Render bị gọi vài giây một lần suốt lúc máy
   * chủ thức, và mỗi lượt giữ ấm từ ngoài cũng vào đây, nên Neon không bao giờ
   * được nghỉ. Gói Free cho 100 CU-giờ mỗi tháng và chỉ thôi tính khi DB rảnh 5
   * phút: máy chủ thức 16 giờ/ngày là ít nhất 4 CU-giờ/ngày (ước tính với cỡ
   * nhỏ nhất 0,25 CU), cạn quanh ngày 25, và khi cạn thì mọi API chết tới kỳ sau.
   *
   * Muốn biết DB thì gọi `/health/ready`. Đừng thêm lại `db` vào đây bằng kết
   * quả đã lưu: một chữ "up" từ ba giờ trước tệ hơn không nói gì.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ ip_hour: true, ip_day: true })
  check() {
    return { status: 200, message: 'ok' };
  }

  /**
   * Readiness: 503 khi DB không với tới được.
   *
   * Vì sao phải TÁCH khỏi /health thay vì sửa /health cho trả 503: hai endpoint
   * trả lời hai câu hỏi khác nhau, và gộp lại thì câu nào cũng sai.
   *  · /health là Health Check Path của Render — nó hỏi "tiến trình còn sống
   *    không". DB chết KHÔNG có nghĩa tiến trình chết. Trả 503 ở đó là mời
   *    Render restart service giữa lúc DB trục trặc: đá văng toàn bộ người đang
   *    dùng, mà restart không chữa được DB nên có thể restart vòng lặp. Đó là
   *    lý do /health không đụng tới DB (xem chú thích ở trên, có ca test khẳng định).
   *  · Nhưng vì /health luôn 200, sự cố ngày 14/10/2026 — mật khẩu Neon không
   *    còn đúng, mọi route nghiệp vụ hỏng — KHÔNG phát ra tín hiệu tự động nào.
   *    Render vẫn báo "healthy".
   *
   * Nên: /health giữ nguyên 200 cho trình điều phối, còn đường này trả 503 cho
   * dịch vụ giám sát ngoài (UptimeRobot, cron-job.org…). Có cảnh báo mà không
   * có restart.
   *
   * ĐỪNG trỏ Health Check Path của Render vào đây.
   *
   * Kết quả được lưu 5 giây và các request cùng lúc dùng chung MỘT truy vấn: một
   * vòng tới Neon mất ~237 ms và chiếm một connection trong pool, nên giám sát
   * dày hay một loạt người cùng mở trang không được thành một loạt truy vấn.
   */
  @Get('ready')
  @SkipThrottle({ ip_hour: true, ip_day: true })
  async ready(@Res({ passthrough: true }) res: Response) {
    await this.ensureDbChecked();
    const ok = this.dbCache.ok;
    res.status(ok ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    // Không trả `this.dbCache.error` ra ngoài: thông điệp lỗi của Prisma/pg có
    // thể mang tên vai trò và tên host. Nguyên nhân đã nằm trong log máy chủ.
    return {
      status: ok ? 200 : 503,
      message: ok ? 'ready' : 'DB không với tới được',
      db: ok ? 'up' : 'down',
    };
  }

  private async ensureDbChecked(): Promise<void> {
    const fresh = Date.now() - this.dbCache.checkedAt < DB_CHECK_TTL_MS;
    if (fresh) return;
    if (this.inFlight) return this.inFlight;

    this.inFlight = (async () => {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        this.dbCache = { ok: true, checkedAt: Date.now() };
      } catch (e) {
        const error = describeDbError(e);
        this.dbCache = { ok: false, checkedAt: Date.now(), error };
        this.logger.error(`Health check DB thất bại: ${error}`);
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }
}
