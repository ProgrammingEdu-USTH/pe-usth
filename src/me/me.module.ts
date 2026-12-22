import { Module } from '@nestjs/common';
import { AchievementsModule } from 'src/achievements/achievements.module';
import { CoursesModule } from 'src/courses/courses.module';
import { LeaderboardModule } from 'src/leaderboard/leaderboard.module';
import { QuizzesModule } from 'src/quizzes/quizzes.module';
import { StatsModule } from 'src/stats/stats.module';
import { UserModule } from 'src/user/user.module';
import { MeController } from './me.controller';
import { MeService } from './me.service';

@Module({
  imports: [
    CoursesModule,
    StatsModule,
    UserModule,
    AchievementsModule,
    LeaderboardModule,
    QuizzesModule,
  ],
  controllers: [MeController],
  providers: [MeService],
})
export class MeModule {}
