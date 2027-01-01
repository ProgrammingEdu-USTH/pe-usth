import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { StreakService, toStudyDate } from 'src/common/streak/streak.service';
import { AchievementsService } from 'src/achievements/achievements.service';
import { TX_OPTIONS } from 'src/common/prisma-tx.options';

const REVIEW_QUIZ_LESSONS_REQUIRED = 5;

export function parseTimeSpent(value: unknown): number {
  if (typeof value === 'number') return clamp(value);
  if (typeof value !== 'string') return 0;

  const match = value.trim().match(/-?\d+(\.\d+)?/);
  if (!match) return 0;

  const n = Number.parseFloat(match[0]);
  return Number.isFinite(n) ? clamp(n) : 0;
}

function clamp(n: number): number {
  return Math.min(500, Math.max(0, n));
}

@Injectable()
export class StatsService {
  private readonly logger = new Logger(StatsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly streak: StreakService,
    private readonly achievements: AchievementsService,
  ) {}

  async getStats(userId: number) {
    const [user, enrollments] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          streak: true,
          certificates: true,
          lastStudyDate: true,
          xp: true,
          gems: true,
        },
      }),
      this.prisma.enrollment.findMany({
        where: { userId },
        select: { progress: true, timeSpent: true },
      }),
    ]);
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const avgProgress = enrollments.length
      ? Math.round(
          enrollments.reduce((s, e) => s + e.progress, 0) / enrollments.length,
        )
      : 0;

    const totalHours =
      Math.round(
        enrollments.reduce((s, e) => s + parseTimeSpent(e.timeSpent), 0) * 10,
      ) / 10;

    return {
      ok: true,
      xp: user.xp,
      gems: user.gems,
      streak: user.streak,
      certificates: user.certificates,
      lastStudyDate: user.lastStudyDate,
      coursesEnrolled: enrollments.length,
      avgProgress,
      totalHours,
      streakActive: this.streak.isStreakActive(user.lastStudyDate),
    };
  }

  async getXpByCourse(userId: number) {
    const rows = await this.prisma.lessonProgress.groupBy({
      by: ['courseId'],
      where: { userId },
      _sum: { xpEarned: true },
    });

    return {
      ok: true,
      xp_by_course: rows.map((r) => ({
        courseId: r.courseId,
        xp: r._sum.xpEarned ?? 0,
      })),
    };
  }

  async completeMission(
    userId: number,
    body: { course_id: string; condition?: string; action?: string },
  ) {
    const mission = await this.prisma.mission.findUnique({
      where: { userId_courseId: { userId, courseId: body.course_id } },
    });

    if (!mission || !mission.isActive) {
      throw new NotFoundException('Không tìm thấy nhiệm vụ đang hoạt động');
    }
    if (
      mission.correctCondition &&
      body.condition &&
      mission.correctCondition !== body.condition
    ) {
      throw new BadRequestException('Điều kiện nhiệm vụ không khớp');
    }

    const xpGain = mission.xpReward ?? 0;

    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.mission.updateMany({
        where: { userId, courseId: body.course_id, isActive: true },
        data: { isActive: false },
      });
      if (claimed.count === 0) {
        return null;
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { streak: true, lastStudyDate: true },
      });

      const today = new Date();
      const newStreak = this.streak.computeNewStreak(
        user?.lastStudyDate,
        user?.streak ?? 0,
        today,
      );

      await tx.user.update({
        where: { id: userId },
        data: {
          xp: { increment: xpGain },
          gems: { increment: 10 },
          streak: newStreak,
          lastStudyDate: toStudyDate(today),
        },
      });

      const logDate = toStudyDate(today);
      const existing = await tx.userDailyXpLog.findFirst({
        where: { userId, logDate },
      });
      if (existing) {
        await tx.userDailyXpLog.update({
          where: { id: existing.id },
          data: { xpEarned: { increment: xpGain } },
        });
      } else {
        await tx.userDailyXpLog.create({
          data: { userId, logDate, xpEarned: xpGain },
        });
      }

      return {
        xp_earned: xpGain,
        gems_earned: 10,
        streak: newStreak,
      };
    }, TX_OPTIONS);

    if (!result) {
      throw new NotFoundException('Không tìm thấy nhiệm vụ đang hoạt động');
    }

    let awarded: unknown[] = [];
    try {
      awarded = await this.achievements.checkAndAwardAchievements(userId);
    } catch (e) {
      this.logger.warn(
        `Trao thành tích thất bại cho user ${userId}: ${e instanceof Error ? e.message : e}`,
      );
    }

    return { ok: true, ...result, new_achievements: awarded };
  }

  async getReviewQuizStatus(userId: number) {
    const [user, todayRows, latest] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { streak: true },
      }),
      this.prisma.lessonProgress.findMany({
        where: {
          userId,
          status: 'completed',
          completedAt: { gte: new Date(Date.now() - 48 * 3_600_000) },
        },
        select: { completedAt: true },
      }),
      this.prisma.reviewQuizResult.findFirst({
        where: { userId },
        orderBy: { submittedAt: 'desc' },
        select: { submittedAt: true },
      }),
    ]);

    const todayKey = toStudyDate().getTime();
    const lessonsCompleted = todayRows.filter(
      (r) => toStudyDate(r.completedAt).getTime() === todayKey,
    ).length;

    const doneToday =
      !!latest && toStudyDate(latest.submittedAt).getTime() === todayKey;

    const isUnlocked = lessonsCompleted >= REVIEW_QUIZ_LESSONS_REQUIRED;

    return {
      ok: true,
      streak: user?.streak ?? 0,
      is_unlocked: isUnlocked,
      lessons_completed: lessonsCompleted,
      lessons_required: REVIEW_QUIZ_LESSONS_REQUIRED,
      lessons_remaining: Math.max(
        0,
        REVIEW_QUIZ_LESSONS_REQUIRED - lessonsCompleted,
      ),
      done_today: doneToday,
    };
  }
}
