import { Module } from '@nestjs/common';
import { WebVitalsController } from './web-vitals.controller';
import { WebVitalsService } from './web-vitals.service';

/**
 * Ghi số đo hiệu năng (issue #9). Không `imports` `LearningEventsModule`: chỉ
 * dùng lại phần logic THUẦN của nó (`conHieuLuc`, `PHIEN_BAN_WEB_VITALS` từ
 * `learning-event-consent.ts`), không phụ thuộc service hay module — cùng chủ
 * đích tách rời đã ghi ở `LearningEventsModule`.
 */
@Module({
  controllers: [WebVitalsController],
  providers: [WebVitalsService],
})
export class WebVitalsModule {}
