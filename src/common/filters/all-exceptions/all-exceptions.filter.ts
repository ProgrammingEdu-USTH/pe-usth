import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ThrottlerException, throttlerMessage } from '@nestjs/throttler';
import { redactQuery } from 'src/common/logging/redact-url';

import {
  classifyDbError,
  DB_ERROR_MESSAGES,
  RETRY_AFTER_SECONDS,
} from 'src/common/db-errors';

type ThanLoiHttp = { message?: unknown; fields?: unknown };

function chuoiHoac(v: unknown, duPhong: string): string {
  return typeof v === 'string' && v ? v : duPhong;
}

function mapChuoi(v: unknown): Record<string, string> | null {
  if (typeof v !== 'object' || v === null) return null;
  const ra: Record<string, string> = {};
  for (const [k, giaTri] of Object.entries(v)) {
    if (typeof giaTri === 'string') ra[k] = giaTri;
  }
  return Object.keys(ra).length ? ra : null;
}

@Catch()
export class AllExceptionsFilter<T> implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: T, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Đã có lỗi xảy ra, xin vui lòng thử lại sau';
    let detail: unknown = null;
    let fields: Record<string, string> | null = null;
    let code: string | null = null;

    if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      message =
        exception.message && exception.message !== throttlerMessage
          ? exception.message
          : 'Quá nhiều yêu cầu, vui lòng thử lại sau';
    } else if (classifyDbError(exception)) {
      const kind = classifyDbError(exception)!;
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = DB_ERROR_MESSAGES[kind];
      response.setHeader?.('Retry-After', String(RETRY_AFTER_SECONDS[kind]));
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res != null) {
        const resObj = res as ThanLoiHttp;
        const c: unknown = (res as { code?: unknown }).code;
        if (typeof c === 'string') code = c;
        if (Array.isArray(resObj.message)) {
          message = chuoiHoac(resObj.message[0], 'Dữ liệu không hợp lệ');
          detail = resObj.message;
          fields = mapChuoi(resObj.fields);
        } else {
          message = chuoiHoac(resObj.message, message);
        }
      }

      if (
        exception instanceof UnauthorizedException &&
        message === 'Unauthorized'
      ) {
        message = 'Chưa đăng nhập';
      } else if (
        exception instanceof ForbiddenException &&
        message === 'Forbidden'
      ) {
        message = 'Không có quyền truy cập';
      }
    }

    const requestId = request.requestId || null;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(
        `${request.method} ${redactQuery(request.originalUrl ?? request.url)} -> ${status} ${message}`,
        stack,
      );
    }

    response.status(status).json({
      error: {
        status,
        message,
        detail,
        ...(fields ? { fields } : {}),
        ...(code ? { code } : {}),
      },
      request_id: requestId,
    });
  }
}
