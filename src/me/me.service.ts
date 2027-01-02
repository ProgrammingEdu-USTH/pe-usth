import { Injectable } from '@nestjs/common';
import { AchievementsService } from 'src/achievements/achievements.service';
import { toStudyDate } from 'src/common/streak/streak.service';
import { CoursesService } from 'src/courses/courses.service';
import { LeaderboardService } from 'src/leaderboard/leaderboard.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { KHOA_CO_PHAN } from 'src/quizzes/module-test';
import { QuizzesService } from 'src/quizzes/quizzes.service';
import { StatsService } from 'src/stats/stats.service';
import { UserService } from 'src/user/user.service';

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CoursesService,
    private readonly stats: StatsService,
    private readonly user: UserService,
    private readonly achievements: AchievementsService,
    private readonly leaderboard: LeaderboardService,
    private readonly quizzes: QuizzesService,
  ) {}

  async getOverview(userId: number) {
    const [enrolled, stats, profile, badges, board, moduleTests, studyDays] =
      await Promise.all([
        this.courses.getEnrolled(userId),
        this.stats.getStats(userId),
        this.user.getProfile(userId),
        this.achievements.listForUser(userId),
        this.leaderboard.getLeaderboard(userId),
        Promise.all(
          KHOA_CO_PHAN.map(async (courseId) => ({
            courseId,
            res: await this.quizzes.getModuleTests(userId, courseId),
          })),
        ),
        this.studyDays(userId),
      ]);

    const mastered_units: Record<string, string[]> = {};
    const cups = moduleTests.flatMap(({ courseId, res }) =>
      res.units
        .filter((u) => u.cup.state !== 'unavailable')
        .map((u) => ({ course_id: courseId, unit: u.unit, ...u.cup })),
    );
    for (const { courseId, res } of moduleTests) {
      mastered_units[courseId] = res.units
        .filter((u) => u.mastered)
        .map((u) => u.unit);
    }

    return {
      ok: true,
      name: typeof profile.name === 'string' ? profile.name : null,
      xp: stats.xp,
      streak: stats.streak,
      enrolled: enrolled.enrolled,
      achievements: badges.achievements,
      leaderboard: { entries: board.entries, me: board.me },
      mastered_units,
      cups,
      study_days: studyDays,
    };
  }

  private async studyDays(userId: number): Promise<string[]> {
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId, status: 'completed' },
      select: { completedAt: true },
    });
    const days = new Set(
      rows.map((r) => toStudyDate(r.completedAt).toISOString().slice(0, 10)),
    );
    return [...days].sort();
  }
}
