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

/**
 * Ghi số đo hiệu năng — issue #9.
 *
 * Đọc riêng `learning_event_consents` ở đây thay vì gọi một method của
 * `LearningEventsService`: method đó (`banGhiDongY`) là `private`, và
 * `LearningEventsModule` không export nó có chủ đích (xem chú thích module đó
 * — "không import module nghiệp vụ nào... một lỗi ở đây không bao giờ với tới
 * được đường hoàn thành bài"). Giữ hai module tách rời, chỉ CHIA SẺ phần logic
 * thuần (`conHieuLuc`, `PHIEN_BAN_WEB_VITALS`) qua `learning-event-consent.ts`.
 */
@Injectable()
export class WebVitalsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: number, data: CreateWebVitalDto): Promise<void> {
    // CÙNG một lần đọc, CÙNG một snapshot cho cả việc gác cổng lẫn việc ghi —
    // không có cache 60 giây như `LearningEventsService` vì route này nhận
    // nhiều nhất 60 lượt/giờ/người (xem throttle ở controller), không đáng kể
    // so với 600 lượt/giờ của `/api/events`.
    //
    // ĐÚNG `PHIEN_BAN_WEB_VITALS`, không phải `dongYChoNhatKy()`: một người chỉ
    // đồng ý phạm vi GỐC (`PHIEN_BAN_DONG_Y`) chưa từng được hỏi về đo hiệu
    // năng — hộp của họ không nhắc tới nó — nên không được coi là đã đồng ý.
    const ban: BanGhiDongY = await this.prisma.learningEventConsent.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { granted: true, version: true },
    });
    if (!conHieuLuc(ban, PHIEN_BAN_WEB_VITALS)) {
      // 403, KHÔNG 2xx-im-lặng như `/api/events`: route đó là ghi-rồi-quên cho
      // MỌI lượt mở bài nên một 403 đều đặn sẽ chìm trong log; route này chỉ
      // chạy sau khi người học đã chủ động đồng ý, nên một 403 ở đây LÀ tín
      // hiệu bất thường frontend nên biết (ví dụ: rút quyền ở tab khác trong
      // lúc tab này vẫn đang gửi) — xem `web-vitals.controller.spec.ts`.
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
      // Không log chi tiết lỗi Prisma ở đây: thông điệp của nó có thể lặp lại
      // giá trị tham số (đúng bẫy đã sửa ở `PrismaExceptionFilter` cho
      // `all-exceptions.filter.ts`) — mà đây chỉ là số đo hiệu năng, một lượt
      // mất không đáng giá rủi ro đó. 503 để client biết đây là lỗi hạ tầng
      // tạm thời, không phải lỗi dữ liệu của chính nó (đã phân biệt ở DTO).
      throw new ServiceUnavailableException('Tạm thời không ghi được số đo');
    }
  }
}
