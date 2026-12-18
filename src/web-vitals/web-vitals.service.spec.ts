import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PHIEN_BAN_WEB_VITALS } from 'src/learning-events/learning-event-consent';
import { PrismaService } from 'src/prisma/prisma.service';
import { WebVitalsService } from './web-vitals.service';
import type { CreateWebVitalDto } from './dto/create-web-vital.dto';

/**
 * Theo đúng khuôn `PrismaMock` đã dọn ở `learning-events.service.spec.ts`:
 * kiểu thật ở phần ĐỐI SỐ, `Promise<unknown>` cho giá trị trả về là đủ.
 */
type AsyncMock<A extends unknown[] = unknown[]> = jest.Mock<
  Promise<unknown>,
  A
>;
const asyncMock = <A extends unknown[] = unknown[]>(): AsyncMock<A> =>
  jest.fn<Promise<unknown>, A>();

type ConsentFindArg = {
  where: { userId: number };
  orderBy: { createdAt: 'desc' };
  select?: Record<string, boolean>;
};
type WebVitalCreateArg = { data: Record<string, unknown> };

type PrismaMock = {
  learningEventConsent: { findFirst: AsyncMock<[ConsentFindArg]> };
  webVital: { create: AsyncMock<[WebVitalCreateArg]> };
};

const mau: CreateWebVitalDto = {
  metric: 'LCP',
  value: 234.5,
  pagePath: '/lesson/:courseId',
  deviceType: 'mobile',
  networkType: '4g',
};

describe('WebVitalsService.record', () => {
  let service: WebVitalsService;
  let prisma: PrismaMock;

  function datDongY(ban: { granted: boolean; version: string } | null) {
    prisma.learningEventConsent.findFirst.mockResolvedValue(ban);
  }

  beforeEach(async () => {
    prisma = {
      learningEventConsent: {
        findFirst: asyncMock<[ConsentFindArg]>().mockResolvedValue(null),
      },
      webVital: {
        create: asyncMock<[WebVitalCreateArg]>().mockResolvedValue({ id: 1n }),
      },
    };
    const mod = await Test.createTestingModule({
      providers: [
        WebVitalsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(WebVitalsService);
  });

  it('chưa hỏi bao giờ -> 403, KHÔNG chạm bảng web_vitals', async () => {
    datDongY(null);
    await expect(service.record(7, mau)).rejects.toThrow(ForbiddenException);
    expect(prisma.webVital.create).not.toHaveBeenCalled();
  });

  it('chỉ đồng ý PHIEN_BAN_DONG_Y (chưa từng được hỏi về đo hiệu năng) -> 403', async () => {
    // Đây CHÍNH LÀ lý do route này không dùng `dongYChoNhatKy` như
    // `LearningEventsService` — hộp xin đồng ý gốc không nhắc gì tới đo hiệu
    // năng, nên "đã đồng ý ghi nhật ký" không phải "đã đồng ý đo hiệu năng".
    datDongY({ granted: true, version: '2026-11-19' });
    await expect(service.record(7, mau)).rejects.toThrow(ForbiddenException);
    expect(prisma.webVital.create).not.toHaveBeenCalled();
  });

  it('đã TỪ CHỐI ở PHIEN_BAN_WEB_VITALS -> 403', async () => {
    datDongY({ granted: false, version: PHIEN_BAN_WEB_VITALS });
    await expect(service.record(7, mau)).rejects.toThrow(ForbiddenException);
  });

  it('đã đồng ý ĐÚNG PHIEN_BAN_WEB_VITALS -> ghi, không ném', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    await expect(service.record(7, mau)).resolves.toBeUndefined();
    expect(prisma.webVital.create).toHaveBeenCalledTimes(1);
  });

  it('hàng ghi xuống KHÔNG mang `userId` — chỉ đúng 5 cột của DTO', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    await service.record(7, mau);

    const data = prisma.webVital.create.mock.calls[0][0].data;
    expect(data).toEqual({
      metric: 'LCP',
      value: 234.5,
      pagePath: '/lesson/:courseId',
      deviceType: 'mobile',
      networkType: '4g',
    });
    expect(Object.keys(data)).not.toContain('userId');
  });

  it('lỗi ghi DB -> 503, không ném lỗi Prisma thô ra ngoài', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    prisma.webVital.create.mockRejectedValueOnce(
      new Error('kết nối Postgres bị huỷ giữa chừng'),
    );
    await expect(service.record(7, mau)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('đọc đồng ý theo `created_at` DESC, lọc theo đúng userId', async () => {
    datDongY({ granted: true, version: PHIEN_BAN_WEB_VITALS });
    await service.record(42, mau);
    const arg = prisma.learningEventConsent.findFirst.mock.calls[0][0];
    expect(arg.where).toEqual({ userId: 42 });
    expect(arg.orderBy).toEqual({ createdAt: 'desc' });
  });
});
