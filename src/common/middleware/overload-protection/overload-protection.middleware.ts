import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class OverloadProtectionMiddleware implements NestMiddleware {
  private readonly logger = new Logger(OverloadProtectionMiddleware.name);

  private inFlight = 0;
  private rejectedTotal = 0;
  private lastWarnAt = 0;

  private readonly max = Number(process.env.MAX_IN_FLIGHT ?? 250);
  private readonly enabled = process.env.OVERLOAD_PROTECTION !== 'false';

  private isExempt(req: Request): boolean {
    return req.path === '/health' || req.path.startsWith('/health/');
  }

  use(req: Request, res: Response, next: NextFunction): void {
    if (!this.enabled || this.isExempt(req)) {
      next();
      return;
    }

    if (this.inFlight >= this.max) {
      this.rejectedTotal++;

      const now = Date.now();
      if (now - this.lastWarnAt > 1000) {
        this.lastWarnAt = now;
        this.logger.warn(
          `Quá tải: ${this.inFlight} request đang xử lý (trần ${this.max}), đã từ chối tổng cộng ${this.rejectedTotal}`,
        );
      }

      res.setHeader('Retry-After', '5');
      res.status(503).json({
        error: {
          status: 503,
          message: 'Hệ thống đang quá tải, vui lòng thử lại sau ít phút',
          detail: null,
        },
        request_id: req.requestId ?? null,
      });
      return;
    }

    this.inFlight++;

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.inFlight--;
    };
    res.on('finish', release);
    res.on('close', release);

    next();
  }
}
