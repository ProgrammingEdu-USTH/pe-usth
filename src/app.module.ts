import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { envValidationSchema } from './config/env.validation';
import jwtConfig from './config/jwt.config';
import appConfig from './config/app.config';
import oauthConfig from './config/oauth.config';
import throttleConfig from './config/throttle.config';
import geminiConfig from './config/gemini.config';
import { HealthController } from './health/health.controller';
import { ApiGatewayModule } from './api-gateway/api-gateway.module';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { CoursesModule } from './courses/courses.module';
import { LessonsModule } from './lessons/lessons.module';
import { LearningEventsModule } from './learning-events/learning-events.module';
import { WebVitalsModule } from './web-vitals/web-vitals.module';
import { AchievementsModule } from './achievements/achievements.module';
import { QuizzesModule } from './quizzes/quizzes.module';
import { StatsModule } from './stats/stats.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ForumModule } from './forum/forum.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { CourseAdminModule } from './course-admin/course-admin.module';
import { ChatbotModule } from './chatbot/chatbot.module';
import { ArenaModule } from './arena/arena.module';
import { ArenaQuizModule } from './arena-quiz/arena-quiz.module';
import { MeModule } from './me/me.module';
import { DiagnosticModule } from './diagnostic/diagnostic.module';
import { ConsentModule } from './consent/consent.module';

@Module({
  imports: [
    ApiGatewayModule,
    PrismaModule,
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      load: [appConfig, jwtConfig, oauthConfig, throttleConfig, geminiConfig],
    }),
    UserModule,
    AuthModule,
    CoursesModule,
    LessonsModule,
    LearningEventsModule,
    WebVitalsModule,
    AchievementsModule,
    QuizzesModule,
    StatsModule,
    LeaderboardModule,
    NotificationsModule,
    ForumModule,
    RoadmapModule,
    CourseAdminModule,
    ChatbotModule,
    ArenaModule,
    ArenaQuizModule,
    MeModule,
    DiagnosticModule,
    ConsentModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
