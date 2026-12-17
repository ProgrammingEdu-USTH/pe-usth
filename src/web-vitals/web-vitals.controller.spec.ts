import { HttpStatus } from '@nestjs/common';
import { HTTP_CODE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';

import { WebVitalsController } from './web-vitals.controller';
import { WebVitalsService } from './web-vitals.service';

/**
 * HỢP ĐỒNG với GATEWAY — cùng cách đọc METADATA thay vì dựng app Nest thật mà
 * `learning-events.controller.spec.ts` dùng, tránh đúng cái bẫy đồng hồ
 * AGENTS.md đã ghi (`python-runner.controller.spec.ts` dựng app thật rồi gọi
 * nhiều lượt HTTP trong một ca, 0,3 s chạy riêng nhưng gần 3 s khi chạy cả bộ).
 * Việc phân biệt 400/401/403/429/503 nằm ở `web-vitals.service.spec.ts` và
 * `create-web-vital.dto.spec.ts` — thuần, không cần HTTP.
 */
function metaCua(key: string, target: object): unknown {
  return Reflect.getMetadata(key, target) as unknown;
}

function handler(ten: string): object {
  const d = Object.getOwnPropertyDescriptor(WebVitalsController.prototype, ten);
  if (!d || typeof d.value !== 'function') {
    throw new Error(`WebVitalsController không còn method \`${ten}\``);
  }
  return d.value as object;
}

describe('WebVitalsController — hợp đồng với gateway', () => {
  it('path là `web-vitals`, KHÔNG mang prefix/version', () => {
    const path = metaCua(PATH_METADATA, WebVitalsController);
    expect(path).toBe('web-vitals');
    expect(String(path)).not.toMatch(/api|v1/);
  });

  it('trả 204 No Content — thành công không mang body, khác 403 có thể xảy ra', () => {
    expect(metaCua(HTTP_CODE_METADATA, handler('record'))).toBe(
      HttpStatus.NO_CONTENT,
    );
  });

  it('CÓ rate limit riêng theo tài khoản, và ngưỡng > 0', () => {
    const h = handler('record');
    const so = (v: unknown) => (typeof v === 'number' ? v : Number(v));
    expect(so(metaCua(`${THROTTLER_LIMIT}ip_hour`, h))).toBeGreaterThan(0);
    expect(so(metaCua(`${THROTTLER_TTL}ip_hour`, h))).toBeGreaterThan(0);
  });

  it('controller chỉ chuyển tiếp — validate/chuẩn hoá nằm ở `parseVital`, luật đồng ý nằm ở service', () => {
    const service = { record: jest.fn().mockResolvedValue(undefined) };
    const controller = new WebVitalsController(
      service as unknown as WebVitalsService,
    );
    const body = {
      metric: 'CLS',
      value: 0.04,
      pagePath: '/card/the-rieng?x=private#y',
      deviceType: 'mobile',
      networkType: 'unknown',
    };
    void controller.record(7, body);
    expect(service.record).toHaveBeenCalledWith(7, {
      metric: 'CLS',
      value: 0.04,
      pagePath: '/card/:cardId',
      deviceType: 'mobile',
      networkType: 'unknown',
    });
  });
});
