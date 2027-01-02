import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { setupApiGateway } from './api-gateway/api-gateway.setup';
import { setupHttpApp } from './config/http-app.setup';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  process.on('unhandledRejection', (reason) => {
    logger.error(
      `unhandledRejection: ${reason instanceof Error ? reason.message : String(reason)}`,
      reason instanceof Error ? reason.stack : undefined,
    );
  });
  process.on('uncaughtException', (err) => {
    logger.error(`uncaughtException: ${err.message}`, err.stack);
    process.exit(1);
  });

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: true,
    rawBody: false,
  });

  setupHttpApp(app);

  setupApiGateway(app);

  app.enableShutdownHooks();

  const port = Number(process.env.PORT) || 5000;
  await app.listen(port, '0.0.0.0');

  logger.log(
    `Server sẵn sàng trên cổng ${port} | UV_THREADPOOL_SIZE=${process.env.UV_THREADPOOL_SIZE ?? '4 (mặc định)'} | rate limit ${process.env.THROTTLE_DISABLED === 'true' ? 'ĐÃ TẮT (chỉ dùng khi đo tải)' : 'đang bật'}`,
  );
}
bootstrap();
