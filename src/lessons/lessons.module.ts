import { Module } from '@nestjs/common';
import { AchievementsModule } from 'src/achievements/achievements.module';
import { CoursesModule } from 'src/courses/courses.module';
import { StreakService } from 'src/common/streak/streak.service';
import { HocThuController } from './hoc-thu.controller';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';

@Module({
  imports: [CoursesModule, AchievementsModule],
  controllers: [LessonsController, HocThuController],
  providers: [LessonsService, StreakService],
  exports: [LessonsService, StreakService],
})
export class LessonsModule {}
