import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';

import {
  dongYChoNhatKy,
  nenHoiLaiNhatKy,
  PHIEN_BAN_DONG_Y,
  PHIEN_BAN_WEB_VITALS,
  type BanGhiDongY,
} from './learning-event-consent';
import {
  gioClientHoacNull,
  locLo,
  type KetQuaLoc,
  type SuKienSach,
} from './learning-events.sanitize';

export type KetQuaGhi = {
  ok: true;
  accepted: number;
  dropped: number;
  duplicates: number;
  reasons: KetQuaLoc['reasons'];
  refused?: 'no-consent';
};

export type TrangThaiDongY = {
  granted: boolean;
  shouldAsk: boolean;
  version: string;
};

@Injectable()
export class LearningEventsService {
  private readonly logger = new Logger(LearningEventsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(
    userId: number,
    raw: unknown,
    sentAt?: unknown,
  ): Promise<KetQuaGhi> {
    const { events, dropped, reasons } = locLo(raw);
    const clientSentAt = gioClientHoacNull(sentAt);

    if (!dongYChoNhatKy(await this.banGhiDongY(userId))) {
      return {
        ok: true,
        accepted: 0,
        dropped: dropped + events.length,
        duplicates: 0,
        reasons,
        refused: 'no-consent',
      };
    }

    let accepted = 0;
    if (events.length) {
      const res = await this.prisma.learningEvent.createMany({
        data: events.map((e) => this.hang(userId, e, clientSentAt)),
        skipDuplicates: true,
      });
      accepted = res.count;
    }
    const duplicates = events.length - accepted;

    if (dropped) {
      this.logger.warn(
        `Bỏ ${dropped}/${dropped + events.length} sự kiện của user ${userId}: ` +
          JSON.stringify(reasons),
      );
    }

    return { ok: true, accepted, dropped, duplicates, reasons };
  }

  private async banGhiDongY(userId: number): Promise<BanGhiDongY> {
    const ban = await this.prisma.learningEventConsent.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { granted: true, version: true },
    });
    return ban ?? null;
  }

  async trangThaiDongY(userId: number): Promise<TrangThaiDongY> {
    const ban = await this.banGhiDongY(userId);
    return {
      granted: dongYChoNhatKy(ban),
      shouldAsk: nenHoiLaiNhatKy(ban),
      version: PHIEN_BAN_DONG_Y,
    };
  }

  async ghiDongY(
    userId: number,
    granted: boolean,
    webVitals = false,
  ): Promise<TrangThaiDongY> {
    const version = webVitals ? PHIEN_BAN_WEB_VITALS : PHIEN_BAN_DONG_Y;
    await this.prisma.learningEventConsent.create({
      data: { userId, granted, version },
    });
    return this.trangThaiDongY(userId);
  }

  private hang(
    userId: number,
    e: SuKienSach,
    clientSentAt: Date | null,
  ): Prisma.LearningEventCreateManyInput {
    return {
      eventId: e.eventId,
      userId,
      kind: e.kind,
      courseId: e.courseId,
      lessonNo: e.lessonNo,
      screenKey: e.screenKey,
      payload: (e.payload as Prisma.InputJsonValue) ?? Prisma.DbNull,
      clientAt: e.clientAt,
      clientSentAt,
    };
  }
}
