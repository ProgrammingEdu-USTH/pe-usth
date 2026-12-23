import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { CustomThrottlerGuard } from 'src/common/guards/throttler/custom-throttler.guard';
import {
  applyTrustProxy,
  proxyProbe,
  proxyProbeEnabled,
  trustProxyHops,
} from './trust-proxy';

/**
 * T-06 (#142): rate limit theo IP phải đứng vững trước X-Forwarded-For giả, và không gộp
 * oan những người khác nhau đứng sau proxy.
 *
 * supertest gọi thẳng từ 127.0.0.1, nên test ĐÓNG VAI proxy của Render: proxy ghi IP thật
 * của client vào CUỐI X-Forwarded-For (sau mọi thứ client tự gửi). Một proxy = 1 hop.
 */
@Controller('t')
class ProbeController {
  @Get()
  ip(@Req() req: { ip?: string }) {
    return { ip: req.ip };
  }
}

async function dungApp(
  trust: number | boolean,
  limit = 2,
): Promise<INestApplication> {
  const mod = await Test.createTestingModule({
    imports: [
      ThrottlerModule.forRoot({
        throttlers: [{ name: 'ip_hour', ttl: 60_000, limit }],
      }),
    ],
    controllers: [ProbeController],
    providers: [{ provide: APP_GUARD, useClass: CustomThrottlerGuard }],
  }).compile();
  const app = mod.createNestApplication({ logger: false });
  const express = app.getHttpAdapter().getInstance() as {
    set: (k: string, v: unknown) => void;
  };
  // `true` chỉ để chứng minh vì sao code KHÔNG dùng nó.
  if (typeof trust === 'boolean') express.set('trust proxy', trust);
  else applyTrustProxy(express, trust);
  await app.init();
  return app;
}

/** Request đi qua "proxy": phần client tự gửi + IP thật do proxy ghi thêm. */
function quaProxy(
  app: INestApplication,
  ipThat: string,
  tuBia?: string,
): request.Test {
  return request(app.getHttpServer() as Parameters<typeof request>[0])
    .get('/t')
    .set('X-Forwarded-For', tuBia ? `${tuBia}, ${ipThat}` : ipThat);
}

describe('trust proxy và rate limit theo IP (T-06)', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('đặt đúng 1 hop: req.ip là IP do proxy ghi, IP client tự bịa bị bỏ qua', async () => {
    app = await dungApp(1);
    const r = await quaProxy(app, '198.51.100.7', '203.0.113.99');
    expect(r.status).toBe(200);
    expect((r.body as { ip?: string }).ip).toBe('198.51.100.7');
  });

  it('đặt đúng 1 hop: đổi X-Forwarded-For giả mỗi lượt KHÔNG qua mặt được hạn mức', async () => {
    app = await dungApp(1, 2);
    const s: number[] = [];
    for (const gia of ['1.1.1.1', '2.2.2.2', '3.3.3.3']) {
      s.push((await quaProxy(app, '198.51.100.7', gia)).status);
    }
    expect(s).toEqual([200, 200, 429]);
  });

  it('đặt đúng 1 hop: hai người khác IP thật thì hai bucket riêng (không chặn oan)', async () => {
    app = await dungApp(1, 2);
    await quaProxy(app, '198.51.100.7');
    await quaProxy(app, '198.51.100.7');
    expect((await quaProxy(app, '198.51.100.7')).status).toBe(429);
    expect((await quaProxy(app, '198.51.100.8')).status).toBe(200);
  });

  // Hai ca dưới là ĐỐI CHỨNG: chúng mô tả đúng hai cách đặt sai mà code chặn.
  it('đối chứng: `trust proxy = true` thì header giả qua mặt hạn mức (vì vậy code không dùng true)', async () => {
    app = await dungApp(true, 2);
    const s: number[] = [];
    for (const gia of ['1.1.1.1', '2.2.2.2', '3.3.3.3']) {
      s.push((await quaProxy(app, '198.51.100.7', gia)).status);
    }
    expect(s).toEqual([200, 200, 200]);
  });

  it('đối chứng: 0 hop sau proxy thì mọi người chung IP của proxy (người thứ 3 bị chặn oan)', async () => {
    app = await dungApp(0, 2);
    await quaProxy(app, '198.51.100.7');
    await quaProxy(app, '198.51.100.8');
    expect((await quaProxy(app, '198.51.100.9')).status).toBe(429);
  });
});

describe('trustProxyHops / proxyProbeEnabled', () => {
  it('đọc số nguyên dương, còn lại là 0', () => {
    expect(trustProxyHops({ TRUST_PROXY_HOPS: '2' })).toBe(2);
    expect(trustProxyHops({})).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY_HOPS: 'one' })).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY_HOPS: '1.5' })).toBe(0);
  });

  it('phép đo chỉ bật khi đúng chữ "true"', () => {
    expect(proxyProbeEnabled({})).toBe(false);
    expect(proxyProbeEnabled({ HEALTH_PROXY_PROBE: 'True' })).toBe(false);
    expect(proxyProbeEnabled({ HEALTH_PROXY_PROBE: 'true' })).toBe(true);
  });
});

describe('proxyProbe (GET /health/proxy)', () => {
  it('client sạch qua 2 proxy: 2 mục, req.ip trùng mục trái nhất khi đặt 2 hop', () => {
    expect(
      proxyProbe(
        {
          ip: '198.51.100.7',
          headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.2' },
        },
        2,
      ),
    ).toEqual({
      trustProxyHops: 2,
      forwardedEntries: 2,
      ipIsLeftmostForwarded: true,
    });
  });

  it('client gửi IP bịa: thêm 1 mục, và req.ip KHÔNG phải mục trái nhất', () => {
    expect(
      proxyProbe(
        {
          ip: '198.51.100.7',
          headers: { 'x-forwarded-for': '203.0.113.7, 198.51.100.7, 10.0.0.2' },
        },
        2,
      ),
    ).toEqual({
      trustProxyHops: 2,
      forwardedEntries: 3,
      ipIsLeftmostForwarded: false,
    });
  });

  it('không có header thì 0 mục, cờ false; kết quả không chứa IP nào', () => {
    const r = proxyProbe({ ip: '127.0.0.1', headers: {} }, 0);
    expect(r).toEqual({
      trustProxyHops: 0,
      forwardedEntries: 0,
      ipIsLeftmostForwarded: false,
    });
    expect(JSON.stringify(r)).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });
});
