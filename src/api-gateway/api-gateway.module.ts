import { Module, ValidationPipe, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, days, hours } from '@nestjs/throttler';
import { AuthModule } from 'src/auth/auth.module';
import { AllExceptionsFilter } from 'src/common/filters/all-exceptions/all-exceptions.filter';
import { PrismaExceptionFilter } from 'src/common/filters/prisma-exception/prisma-exception.filter';
import { validationExceptionFactory } from 'src/common/filters/validation-exception.factory';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth/jwt-auth.guard';
import { JwtStrategy } from 'src/common/guards/jwt-auth/jwt.strategy';
import { CustomThrottlerGuard } from 'src/common/guards/throttler/custom-throttler.guard';
import { FixedWindowThrottlerStorage } from 'src/common/guards/throttler/fixed-window-throttler.storage';
import { ThrottlerStorageModule } from 'src/common/guards/throttler/throttler-storage.module';
import { RetryReadInterceptor } from 'src/common/interceptors/retry-read/retry-read.interceptor';
import { RequestLoggerInterceptor } from 'src/common/interceptors/request-logger/request-logger.interceptor';
import { CorsMiddleware } from 'src/common/middleware/cors/cors.middleware';
import { OverloadProtectionMiddleware } from 'src/common/middleware/overload-protection/overload-protection.middleware';
import { RequestIdMiddleware } from 'src/common/middleware/request-id/request-id.middleware';
import { SecurityHeadersMiddleware } from 'src/common/middleware/security-headers/security-headers.middleware';

@Global()
@Module({
  imports: [
    AuthModule,
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [ConfigService, FixedWindowThrottlerStorage],
      useFactory: (
        config: ConfigService,
        storage: FixedWindowThrottlerStorage,
      ) => ({
        storage,
        throttlers: [
          {
            name: 'ip_hour',
            ttl: hours(1),
            limit: config.get<number>('throttle.ipHourLimit') ?? 1000,
          },
          {
            name: 'ip_day',
            ttl: days(1),
            limit: config.get<number>('throttle.ipDayLimit') ?? 10000,
          },
        ],
      }),
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
        signOptions: {
          expiresIn: config.get<string>('jwt.accessExpires') as any,
        },
      }),
    }),
  ],
  providers: [
    JwtStrategy,
    RequestIdMiddleware,
    OverloadProtectionMiddleware,
    SecurityHeadersMiddleware,
    CorsMiddleware,
    { provide: APP_INTERCEPTOR, useClass: RequestLoggerInterceptor },
    { provide: APP_INTERCEPTOR, useClass: RetryReadInterceptor },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: CustomThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: validationExceptionFactory,
      }),
    },
  ],
})
export class ApiGatewayModule {}
