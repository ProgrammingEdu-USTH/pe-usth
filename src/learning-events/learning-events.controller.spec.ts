import { HttpStatus } from '@nestjs/common';
import { HTTP_CODE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';

import { LearningEventsController } from './learning-events.controller';
import { LearningEventsService } from './learning-events.service';

function metaCua(key: string, target: object): unknown {
  return Reflect.getMetadata(key, target) as unknown;
}

function handler(ten: string): object {
  const d = Object.getOwnPropertyDescriptor(
    LearningEventsController.prototype,
    ten,
  );
  if (!d || typeof d.value !== 'function') {
    throw new Error(`LearningEventsController không còn method \`${ten}\``);
  }
  return d.value as object;
}

describe('LearningEventsController — hợp đồng với gateway', () => {
  it('path là `events`, KHÔNG mang prefix/version', () => {
    const path = metaCua(PATH_METADATA, LearningEventsController);
    expect(path).toBe('events');
    expect(String(path)).not.toMatch(/api|v1/);
  });

  it('trả 202 Accepted — nói đúng rằng đây là ghi-rồi-quên', () => {
    expect(metaCua(HTTP_CODE_METADATA, handler('record'))).toBe(
      HttpStatus.ACCEPTED,
    );
  });

  it('CÓ rate limit riêng, và ngưỡng > 0', () => {
    const h = handler('record');
    const so = (v: unknown) => (typeof v === 'number' ? v : Number(v));
    expect(so(metaCua(`${THROTTLER_LIMIT}ip_hour`, h))).toBeGreaterThan(0);
    expect(so(metaCua(`${THROTTLER_TTL}ip_hour`, h))).toBeGreaterThan(0);
  });

  it('controller chỉ chuyển tiếp — mọi luật nằm ở service', () => {
    const events = [
      { eid: '3f2a9b1c-4d5e-4a7b-9c8d-0e1f2a3b4c5d', kind: 'X-Lesson.Open' },
    ];
    const sentAt = '2026-10-28T03:04:05.000Z';
    const service = { record: jest.fn().mockResolvedValue({ ok: true }) };
    const controller = new LearningEventsController(
      service as unknown as LearningEventsService,
    );
    void controller.record(7, { events, sentAt });
    expect(service.record).toHaveBeenCalledWith(7, events, sentAt);
  });

  it('`setConsent` chuyển tiếp `webVitals` (issue #9) tới service, không tự ý suy ra', () => {
    const service = { ghiDongY: jest.fn().mockResolvedValue({ ok: true }) };
    const controller = new LearningEventsController(
      service as unknown as LearningEventsService,
    );
    void controller.setConsent(7, { granted: true, webVitals: true });
    expect(service.ghiDongY).toHaveBeenCalledWith(7, true, true);

    void controller.setConsent(7, { granted: true });
    expect(service.ghiDongY).toHaveBeenLastCalledWith(7, true, undefined);
  });
});
