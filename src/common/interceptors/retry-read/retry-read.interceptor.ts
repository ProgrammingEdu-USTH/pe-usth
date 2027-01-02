import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, retry, throwError, timer } from 'rxjs';
import { classifyDbError } from 'src/common/db-errors';

@Injectable()
export class RetryReadInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RetryReadInterceptor.name);

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx
      .switchToHttp()
      .getRequest<{ method: string; url: string }>();
    if (req.method !== 'GET') return next.handle();

    return next.handle().pipe(
      retry({
        count: 1,
        delay: (err) => {
          if (classifyDbError(err) !== 'connection-dropped') {
            return throwError(() => err as Error);
          }
          this.logger.warn(
            `GET ${req.url.split('?')[0]}: connection DB bị ngắt, thử lại 1 lần`,
          );
          return timer(200);
        },
      }),
    );
  }
}
