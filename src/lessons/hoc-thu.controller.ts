import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Throttle, days, seconds } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public.decorators';
import { LessonsService } from './lessons.service';

/**
 * Học thử CÔNG KHAI cho khách: `GET /api/hoc-thu/lessons/:lessonNo/content` (luật ở `common/hoc-thu.ts`).
 *
 * `@Public()` vì khách không có token — chính là chỗ khác với `GET /api/courses/:id/lessons/:n/content`, đòi JWT và
 * ghi danh. Chỉ ĐỌC: controller này không có route ghi nào và service không nhận `userId`, nên khách không để lại
 * dấu vết nào trong DB.
 */
@Controller('hoc-thu')
@Public()
export class HocThuController {
  constructor(private readonly lessons: LessonsService) {}

  // Route công khai nên phải có trần, nhưng KHÔNG chặt: cả lớp ngồi chung Wi-Fi là chung một IP NAT, 40 máy mở
  // 3 bài học thử cùng lúc là ~120 lượt trong vài chục giây. Mỗi lượt chỉ là một SELECT theo khoá, không ghi gì.
  @Get('lessons/:lessonNo/content')
  @Throttle({
    ip_hour: { limit: 240, ttl: seconds(60) },
    ip_day: { limit: 5000, ttl: days(1) },
  })
  content(@Param('lessonNo', ParseIntPipe) lessonNo: number) {
    return this.lessons.getTrialLessonContent(lessonNo);
  }
}
