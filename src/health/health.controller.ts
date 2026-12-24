import {
  Controller,
  HttpCode,
  Get,
  HttpStatus,
  Logger,
  NotFoundException,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public.decorators';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  proxyProbe,
  proxyProbeEnabled,
  trustProxyHops,
  type ProxyProbe,
} from 'src/api-gateway/trust-proxy';
import { docBuildSha } from './build-sha';

const DB_CHECK_TTL_MS = Number(process.env.HEALTH_DB_TTL_MS ?? 5000);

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

@Controller('health')
@Public()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  private dbCache: { ok: boolean; checkedAt: number; error?: string } = {
    ok: true,
    checkedAt: 0,
  };
  private inFlight: Promise<void> | null = null;
  private readonly sha = docBuildSha();

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ ip_hour: true, ip_day: true })
  async check() {
    await this.ensureDbChecked();
    return {
      status: 200,
      message: 'ok',
      db: this.dbCache.ok ? 'up' : 'down',
      sha: this.sha,
    };
  }

  @Get('proxy')
  proxy(@Req() req: Request): ProxyProbe {
    if (!proxyProbeEnabled()) throw new NotFoundException();
    return proxyProbe(req, trustProxyHops());
  }

  @Get('ready')
  @SkipThrottle({ ip_hour: true, ip_day: true })
  async ready(@Res({ passthrough: true }) res: Response) {
    await this.ensureDbChecked();
    const ok = this.dbCache.ok;
    res.status(ok ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: ok ? 200 : 503,
      message: ok ? 'ready' : 'DB không với tới được',
      db: ok ? 'up' : 'down',
      sha: this.sha,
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
