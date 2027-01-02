import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';

export function setupHttpApp(app: NestExpressApplication): void {
  app.disable('x-powered-by');

  app.useBodyParser('json', { limit: process.env.BODY_LIMIT || '1mb' });
  app.useBodyParser('urlencoded', {
    limit: process.env.BODY_LIMIT || '1mb',
    extended: true,
  });

  app.use(compression());
}
