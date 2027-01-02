import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Throttle, days, seconds } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public.decorators';
import { LessonsService } from './lessons.service';

@Controller('hoc-thu')
@Public()
export class HocThuController {
  constructor(private readonly lessons: LessonsService) {}

  @Get('lessons/:lessonNo/content')
  @Throttle({
    ip_hour: { limit: 240, ttl: seconds(60) },
    ip_day: { limit: 5000, ttl: days(1) },
  })
  content(@Param('lessonNo', ParseIntPipe) lessonNo: number) {
    return this.lessons.getTrialLessonContent(lessonNo);
  }
}
