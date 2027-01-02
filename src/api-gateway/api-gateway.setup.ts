import { INestApplication, RequestMethod } from '@nestjs/common';
import { CorsMiddleware } from 'src/common/middleware/cors/cors.middleware';
import { OverloadProtectionMiddleware } from 'src/common/middleware/overload-protection/overload-protection.middleware';
import { RequestIdMiddleware } from 'src/common/middleware/request-id/request-id.middleware';
import { SecurityHeadersMiddleware } from 'src/common/middleware/security-headers/security-headers.middleware';
import { applyTrustProxy, trustProxyHops } from './trust-proxy';

export const API_PREFIX = 'api';

const PREFIX_EXCLUDED = [
  { path: 'health', method: RequestMethod.GET },
  { path: 'health/ready', method: RequestMethod.GET },
  { path: 'health/proxy', method: RequestMethod.GET },
  { path: 'auth/login', method: RequestMethod.POST },
  { path: 'auth/register', method: RequestMethod.POST },
  { path: 'auth/logout', method: RequestMethod.ALL },
  { path: 'auth/refresh', method: RequestMethod.POST },
  { path: 'auth/guest', method: RequestMethod.POST },
  { path: 'auth/google', method: RequestMethod.GET },
  { path: 'auth/google/callback', method: RequestMethod.GET },
  { path: 'auth/facebook', method: RequestMethod.GET },
  { path: 'auth/facebook/callback', method: RequestMethod.GET },
];

export function setupApiGateway(app: INestApplication): void {
  applyTrustProxy(
    app.getHttpAdapter().getInstance() as {
      set: (k: string, v: unknown) => void;
    },
    trustProxyHops(),
  );

  const requestId = app.get(RequestIdMiddleware);
  const overload = app.get(OverloadProtectionMiddleware);
  const securityHeaders = app.get(SecurityHeadersMiddleware);
  const cors = app.get(CorsMiddleware);

  app.use(requestId.use.bind(requestId));
  app.use(overload.use.bind(overload));
  app.use(securityHeaders.use.bind(securityHeaders));
  app.use(cors.use.bind(cors));

  app.setGlobalPrefix(API_PREFIX, { exclude: PREFIX_EXCLUDED });
}
