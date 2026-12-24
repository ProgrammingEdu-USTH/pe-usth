import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NextFunction, Response, Request } from 'express';
import cors from 'cors';

const CORS_SCOPED_PATHS = ['/api', '/auth'];

function isScopedPath(path: string): boolean {
  return CORS_SCOPED_PATHS.some(
    (prefix) => path === prefix || path.startsWith(prefix + '/'),
  );
}

@Injectable()
export class CorsMiddleware implements NestMiddleware {
  private readonly corsHandler: ReturnType<typeof cors>;

  constructor(private readonly configService: ConfigService) {
    this.corsHandler = cors({
      origin: this.configService.get<string[]>('app.allowedOrigins'),
      credentials: true,
      maxAge: 86400,
    });
  }

  use(req: Request, res: Response, next: NextFunction) {
    if (isScopedPath(req.path)) {
      this.corsHandler(req, res, next);
    } else {
      next();
    }
  }
}
