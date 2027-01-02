import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  conHieuLuc,
  PHIEN_BAN_WEB_VITALS,
  type BanGhiDongY,
} from 'src/learning-events/learning-event-consent';
import { PrismaService } from 'src/prisma/prisma.service';
import type { CreateWebVitalDto } from './dto/create-web-vital.dto';

@Injectable()
export class WebVitalsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: number, data: CreateWebVitalDto): Promise<void> {
    const ban: BanGhiDongY = await this.prisma.learningEventConsent.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { granted: true, version: true },
    });
    if (!conHieuLuc(ban, PHIEN_BAN_WEB_VITALS)) {
      throw new ForbiddenException('Chưa có sự đồng ý đo hiệu năng');
    }

    try {
      await this.prisma.webVital.create({
        data: {
          metric: data.metric,
          value: data.value,
          pagePath: data.pagePath,
          deviceType: data.deviceType,
          networkType: data.networkType,
        },
      });
    } catch {
      throw new ServiceUnavailableException('Tạm thời không ghi được số đo');
    }
  }
}
