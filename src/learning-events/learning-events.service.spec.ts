import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';

import {
  PHIEN_BAN_DONG_Y,
  PHIEN_BAN_WEB_VITALS,
} from './learning-event-consent';
import { GIOI_HAN } from './learning-event-kinds';
import { LearningEventsService } from './learning-events.service';

type AsyncMock<A extends unknown[] = unknown[]> = jest.Mock<
  Promise<unknown>,
  A
>;

const asyncMock = <A extends unknown[] = unknown[]>(): AsyncMock<A> =>
  jest.fn<Promise<unknown>, A>();

type CreateManyArg = {
  data: Prisma.LearningEventCreateManyInput[];
  skipDuplicates?: boolean;
};

type ConsentFindArg = {
  where: { userId: number };
  orderBy: { createdAt: 'desc' } | { id: 'desc' };
  select?: Record<string, boolean>;
};

type PrismaMock = {
  learningEvent: { createMany: AsyncMock<[CreateManyArg]> };
  learningEventConsent: {
    findFirst: AsyncMock<[ConsentFindArg]>;
    create: AsyncMock<[{ data: Record<string, unknown> }]>;
  };
};

let demEid = 0;
function eid(): string {
  demEid += 1;
  return `00000000-0000-4000-8000-${demEid.toString(16).padStart(12, '0')}`;
}

function suKien(doi: Record<string, unknown> = {}) {
  return {
    eid: eid(),
    kind: 'Submit',
    courseId: 'python_advanced',
    lessonNo: 97,
    screenKey: 's4-sandbox',
    clientAt: new Date().toISOString(),
    payload: {
      env: 'browser',
      passed: false,
      failed: ['ca 1'],
      sameAsPrev: true,
      editsSinceLastRun: 4,
      attemptNo: 2,
    },
    ...doi,
  };
}

describe('LearningEventsService.record', () => {
  let service: LearningEventsService;
  let prisma: PrismaMock;

  function chenDuoc(n: number) {
    prisma.learningEvent.createMany.mockResolvedValue({ count: n });
  }

  beforeEach(async () => {
    prisma = {
      learningEvent: {
        createMany: asyncMock<[CreateManyArg]>().mockResolvedValue({
          count: 0,
        }),
      },
      learningEventConsent: {
        findFirst: asyncMock<[ConsentFindArg]>().mockResolvedValue({
          granted: true,
          version: PHIEN_BAN_DONG_Y,
        }),
        create: asyncMock<
          [{ data: Record<string, unknown> }]
        >().mockResolvedValue({ id: 1 }),
      },
    };
    const mod = await Test.createTestingModule({
      providers: [
        LearningEventsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(LearningEventsService);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });

  it('ghi cả lô bằng MỘT câu createMany, không vòng lặp insert', async () => {
    chenDuoc(3);
    const res = await service.record(7, [suKien(), suKien(), suKien()]);

    expect(prisma.learningEvent.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.learningEvent.createMany.mock.calls[0][0].data).toHaveLength(
      3,
    );
    expect(res).toMatchObject({
      ok: true,
      accepted: 3,
      dropped: 0,
      duplicates: 0,
    });
  });

  it('`skipDuplicates: true` — thiếu nó là lô gửi lại làm mất CẢ LÔ', async () => {
    chenDuoc(1);
    await service.record(7, [suKien()]);
    expect(
      prisma.learningEvent.createMany.mock.calls[0][0].skipDuplicates,
    ).toBe(true);
  });

  it('`duplicates` = số sự kiện đã có — một SỐ ĐO, lấy miễn phí từ `count`', async () => {
    chenDuoc(1);
    const res = await service.record(7, [suKien(), suKien(), suKien()]);
    expect(res.accepted).toBe(1);
    expect(res.duplicates).toBe(2);
    expect(res.dropped).toBe(0);
  });

  it('`user_id` lấy từ tham số (JWT), KHÔNG từ body', async () => {
    chenDuoc(1);
    await service.record(7, [suKien({ userId: 999, user_id: 999 })]);
    const hang = prisma.learningEvent.createMany.mock.calls[0][0].data[0];
    expect(hang.userId).toBe(7);
  });

  it('`clientSentAt` đặt CHO CẢ LÔ từ `sentAt`, không từ từng sự kiện', async () => {
    chenDuoc(2);
    const sentAt = new Date(Date.now() - 60_000).toISOString();
    await service.record(7, [suKien(), suKien()], sentAt);
    for (const hang of prisma.learningEvent.createMany.mock.calls[0][0].data) {
      expect(hang.clientSentAt).toEqual(new Date(sentAt));
    }
  });

  it('`sentAt` thiếu/rác -> cột null, SỰ KIỆN VẪN GHI', async () => {
    chenDuoc(1);
    for (const xau of [undefined, 'khong-phai-ngay', '2097-01-01T00:00:00Z']) {
      prisma.learningEvent.createMany.mockClear();
      await service.record(7, [suKien()], xau);
      const hang = prisma.learningEvent.createMany.mock.calls[0][0].data[0];
      expect(hang.clientSentAt).toBeNull();
    }
  });

  it('hàng ghi xuống mang đúng các cột, payload đã cắt trần', async () => {
    chenDuoc(1);
    await service.record(7, [
      suKien({ payload: { passed: false, errorMessage: 'E'.repeat(9_000) } }),
    ]);
    const hang = prisma.learningEvent.createMany.mock.calls[0][0].data[0];
    expect(hang).toMatchObject({
      kind: 'Submit',
      courseId: 'python_advanced',
      lessonNo: 97,
      screenKey: 's4-sandbox',
    });
    expect(hang.eventId).toMatch(/^[0-9a-f-]{36}$/);
    const payload = hang.payload as { errorMessage: string };
    expect(payload.errorMessage).toHaveLength(GIOI_HAN.kyTuChuoi);
  });

  it('payload rỗng ghi `Prisma.DbNull`, không ghi `undefined`', async () => {
    chenDuoc(1);
    await service.record(7, [
      suKien({ kind: 'X-Lesson.Heartbeat', payload: null }),
    ]);
    const hang = prisma.learningEvent.createMany.mock.calls[0][0].data[0];
    expect(hang.payload).toBe(Prisma.DbNull);
  });

  it('sự kiện hỏng bị bỏ, phần còn lại VẪN ghi, số bị bỏ đi ra response', async () => {
    chenDuoc(2);
    const res = await service.record(7, [
      suKien(),
      suKien({ kind: 'khong-co-loai-nay' }),
      suKien({ payload: { code: 'print(1)' } }),
      suKien({ eid: 'khong-phai-uuid' }),
      suKien({ kind: 'X-Lesson.Open' }),
    ]);

    expect(res.accepted).toBe(2);
    expect(res.dropped).toBe(3);
    expect(res.reasons).toEqual({ kind_la: 1, payload_cam: 1, eid_la: 1 });
    expect(prisma.learningEvent.createMany.mock.calls[0][0].data).toHaveLength(
      2,
    );
  });

  it('lô toàn rác -> KHÔNG gọi DB, và không ném', async () => {
    const res = await service.record(7, [null, 'x', { kind: 'la' }]);
    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
    expect(res).toMatchObject({ accepted: 0, dropped: 3, duplicates: 0 });
  });

  it('lô rỗng -> KHÔNG gọi DB', async () => {
    await service.record(7, []);
    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
  });

  it('lô quá lớn -> ném 400 và KHÔNG chạm DB (lọc trước, không tốn vòng DB)', async () => {
    const qua = Array.from({ length: GIOI_HAN.suKienMoiLo + 1 }, () =>
      suKien(),
    );
    await expect(service.record(7, qua)).rejects.toThrow(BadRequestException);
    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
  });

  it('`events` không phải mảng -> ném 400, không chạm DB', async () => {
    await expect(service.record(7, { kind: 'X-Lesson.Open' })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
  });
});

describe('LearningEventsService — cổng đồng ý', () => {
  let service: LearningEventsService;
  let prisma: PrismaMock;

  function datDongY(ban: { granted: boolean; version: string } | null) {
    prisma.learningEventConsent.findFirst.mockResolvedValue(ban);
  }

  beforeEach(async () => {
    prisma = {
      learningEvent: {
        createMany: asyncMock<[CreateManyArg]>().mockResolvedValue({
          count: 1,
        }),
      },
      learningEventConsent: {
        findFirst: asyncMock<[ConsentFindArg]>().mockResolvedValue(null),
        create: asyncMock<
          [{ data: Record<string, unknown> }]
        >().mockResolvedValue({ id: 1 }),
      },
    };
    const mod = await Test.createTestingModule({
      providers: [
        LearningEventsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(LearningEventsService);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });

  it('CHƯA đồng ý -> KHÔNG ghi một hàng nào, và nói ra bằng `refused`', async () => {
    datDongY(null);
    const res = await service.record(7, [suKien(), suKien()]);

    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
    expect(res.refused).toBe('no-consent');
    expect(res.dropped).toBe(2);
    expect(res.accepted).toBe(0);
  });

  it('đã RÚT LẠI -> KHÔNG ghi, dù trước đó từng đồng ý', async () => {
    datDongY({ granted: false, version: PHIEN_BAN_DONG_Y });
    const res = await service.record(7, [suKien()]);

    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
    expect(res.refused).toBe('no-consent');
  });

  it('đồng ý với phiên bản CŨ -> KHÔNG ghi', async () => {
    datDongY({ granted: true, version: '2026-01-01' });
    const res = await service.record(7, [suKien()]);

    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
    expect(res.refused).toBe('no-consent');
  });

  it('đã đồng ý ĐÚNG phiên bản -> ghi bình thường, không có `refused`', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_DONG_Y });
    const res = await service.record(7, [suKien()]);

    expect(prisma.learningEvent.createMany).toHaveBeenCalledTimes(1);
    expect(res.refused).toBeUndefined();
    expect(res.accepted).toBe(1);
  });

  it('đọc bản ghi theo `created_at` DESC, không theo `id`', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_DONG_Y });
    await service.record(7, [suKien()]);

    const arg = prisma.learningEventConsent.findFirst.mock.calls[0][0];
    expect(arg.orderBy).toEqual({ createdAt: 'desc' });
    expect(arg.where).toEqual({ userId: 7 });
  });

  it('CHỈ MỘT vòng DB cho phép kiểm đồng ý, dù lô có bao nhiêu sự kiện', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_DONG_Y });
    await service.record(7, [suKien(), suKien(), suKien(), suKien()]);

    expect(prisma.learningEventConsent.findFirst).toHaveBeenCalledTimes(1);
  });

  it('`ghiDongY` THÊM hàng, không cập nhật, và phiên bản do MÁY CHỦ đặt', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_DONG_Y });
    await service.ghiDongY(7, true);

    expect(prisma.learningEventConsent.create).toHaveBeenCalledTimes(1);
    expect(prisma.learningEventConsent.create.mock.calls[0][0].data).toEqual({
      userId: 7,
      granted: true,
      version: PHIEN_BAN_DONG_Y,
    });
  });

  it('`trangThaiDongY` phân biệt "không được ghi" với "phải hỏi"', async () => {
    datDongY({ granted: false, version: PHIEN_BAN_DONG_Y });
    expect(await service.trangThaiDongY(7)).toEqual({
      granted: false,
      shouldAsk: false,
      version: PHIEN_BAN_DONG_Y,
    });

    datDongY(null);
    expect(await service.trangThaiDongY(7)).toEqual({
      granted: false,
      shouldAsk: true,
      version: PHIEN_BAN_DONG_Y,
    });
  });

  it('`ghiDongY` với `webVitals: true` ghi phiên bản MỞ RỘNG, không phải v1', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_DONG_Y });
    await service.ghiDongY(7, true, true);

    expect(prisma.learningEventConsent.create.mock.calls[0][0].data).toEqual({
      userId: 7,
      granted: true,
      version: PHIEN_BAN_WEB_VITALS,
    });
  });

  it('`webVitals` thiếu (client cũ) -> vẫn ghi v1 như trước, không tự nâng phiên bản', async () => {
    datDongY(null);
    await service.ghiDongY(7, true);

    expect(prisma.learningEventConsent.create.mock.calls[0][0].data).toEqual({
      userId: 7,
      granted: true,
      version: PHIEN_BAN_DONG_Y,
    });
  });

  it('GHIM: đã đồng ý PHIEN_BAN_WEB_VITALS -> `record()` VẪN ghi nhật ký bình thường', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    const res = await service.record(7, [suKien()]);

    expect(prisma.learningEvent.createMany).toHaveBeenCalledTimes(1);
    expect(res.refused).toBeUndefined();
    expect(res.accepted).toBe(1);
  });

  it('`trangThaiDongY` sau khi đồng ý v2 -> granted true, shouldAsk false', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    expect(await service.trangThaiDongY(7)).toEqual({
      granted: true,
      shouldAsk: false,
      version: PHIEN_BAN_DONG_Y,
    });
  });

  it('từ chối Ở PHIEN_BAN_WEB_VITALS -> `record()` KHÔNG ghi (rút CẢ HAI)', async () => {
    datDongY({ granted: false, version: PHIEN_BAN_WEB_VITALS });
    const res = await service.record(7, [suKien()]);

    expect(prisma.learningEvent.createMany).not.toHaveBeenCalled();
    expect(res.refused).toBe('no-consent');
  });
});
