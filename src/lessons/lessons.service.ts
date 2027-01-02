import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Semaphore } from 'src/common/concurrency/semaphore';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { StreakService, toStudyDate } from 'src/common/streak/streak.service';
import { AchievementsService } from 'src/achievements/achievements.service';
import { CoursesService } from 'src/courses/courses.service';
import { TX_OPTIONS } from 'src/common/prisma-tx.options';
import { KHOA_HOC_THU, laBaiHocThu } from 'src/common/hoc-thu';

const DEFAULT_XP = 50;
const MAX_XP = 500;

const SCORED_XP_COURSES = ['python_advanced'];

export function scaledXp(base: number, quizScore: number | undefined): number {
  if (quizScore === undefined || !Number.isFinite(quizScore)) return base;
  const pct = Math.min(100, Math.max(0, quizScore));
  return Math.max(1, Math.round(base * (0.5 + 0.5 * (pct / 100))));
}

function readStep4(
  contentJson: Prisma.JsonValue | null | undefined,
): Record<string, unknown> | null {
  if (
    !contentJson ||
    typeof contentJson !== 'object' ||
    Array.isArray(contentJson)
  )
    return null;
  const step4 = (contentJson as Record<string, unknown>)['step_4'];
  if (!step4 || typeof step4 !== 'object' || Array.isArray(step4)) return null;
  return step4 as Record<string, unknown>;
}

export function isSelfTestGateLesson(
  contentJson: Prisma.JsonValue | null | undefined,
): boolean {
  return readStep4(contentJson)?.['gate'] === true;
}

export function withholdSolutionCode(
  contentJson: Prisma.JsonValue,
): Prisma.JsonValue {
  const step4 = readStep4(contentJson);
  if (!step4 || !('solutionCode' in step4)) return contentJson;

  const keptStep4 = { ...step4 };
  delete keptStep4.solutionCode;
  return {
    ...(contentJson as Record<string, unknown>),
    step_4: { ...keptStep4, solutionWithheld: true },
  };
}

const COT_NOI_DUNG_BAI = {
  id: true,
  title: true,
  subtitle: true,
  module: true,
  sortOrder: true,
  xpReward: true,
  contentJson: true,
} as const;

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);

  private readonly completeGate = new Semaphore(
    Number(process.env.COMPLETE_LESSON_MAX_CONCURRENT ?? 25),
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly streak: StreakService,
    private readonly achievements: AchievementsService,
    private readonly courses: CoursesService,
  ) {}

  async resolveLesson(
    tx: Prisma.TransactionClient,
    courseId: string,
    lessonNo: number,
    title?: string,
  ): Promise<{ id: number; xpReward: number }> {
    const existing = await tx.lesson.findFirst({
      where: { courseId, sortOrder: lessonNo },
      select: { id: true, xpReward: true },
    });
    if (existing) return existing;

    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { lessonCount: true },
    });
    if (
      !course ||
      !Number.isInteger(lessonNo) ||
      lessonNo < 1 ||
      lessonNo > course.lessonCount
    ) {
      throw new BadRequestException(
        `Số thứ tự bài học không hợp lệ (khoá này có ${course?.lessonCount ?? 0} bài)`,
      );
    }

    try {
      return await tx.lesson.create({
        data: {
          courseId,
          sortOrder: lessonNo,
          title: title ?? `Bài ${lessonNo}`,
          xpReward: 0,
        },
        select: { id: true, xpReward: true },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const winner = await tx.lesson.findFirst({
          where: { courseId, sortOrder: lessonNo },
          select: { id: true, xpReward: true },
        });
        if (winner) return winner;
      }
      throw e;
    }
  }

  async getLessonContent(userId: number, courseId: string, lessonNo: number) {
    const [enrollment, lesson, daXong] = await Promise.all([
      this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { userId: true },
      }),
      this.prisma.lesson.findFirst({
        where: { courseId, sortOrder: lessonNo },
        select: {
          ...COT_NOI_DUNG_BAI,
        },
      }),
      this.prisma.lessonProgress.findFirst({
        where: {
          userId,
          courseId,
          status: 'completed',
          lesson: { courseId, sortOrder: lessonNo },
        },
        select: { lessonId: true },
      }),
    ]);

    let knownAdmin = false;
    if (!enrollment) {
      const viewer = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      if (viewer?.role !== 'admin') {
        throw new ForbiddenException('Bạn chưa đăng ký khóa học này');
      }
      knownAdmin = true;
    }

    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');

    const completed = daXong !== null;

    const gated = isSelfTestGateLesson(lesson.contentJson);
    if (gated && !completed) {
      const isAdmin =
        knownAdmin ||
        (
          await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
          })
        )?.role === 'admin';

      if (!isAdmin) {
        return {
          ok: true,
          lesson: {
            ...lesson,
            contentJson: withholdSolutionCode(lesson.contentJson),
          },
          completed,
        };
      }
    }

    return { ok: true, lesson, completed };
  }

  async getTrialLessonContent(lessonNo: number) {
    if (!laBaiHocThu(lessonNo)) {
      throw new ForbiddenException({
        code: 'LOGIN_REQUIRED',
        message:
          'Đăng nhập để học tiếp các bài sau — khách chỉ học thử vài bài đầu',
      });
    }
    const lesson = await this.prisma.lesson.findFirst({
      where: { courseId: KHOA_HOC_THU, sortOrder: lessonNo },
      select: COT_NOI_DUNG_BAI,
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');

    return {
      ok: true,
      lesson: isSelfTestGateLesson(lesson.contentJson)
        ? { ...lesson, contentJson: withholdSolutionCode(lesson.contentJson) }
        : lesson,
      completed: false,
    };
  }

  async completeLesson(
    userId: number,
    lessonNo: number,
    body: {
      courseId?: string;
      course_id?: string;
      lessonTitle?: string;
      title?: string;
      xpEarned?: number;
      xp?: number;
      quizScore?: number;
      quiz_score?: number;
    },
  ) {
    const courseId = body.courseId ?? body.course_id;
    if (!courseId) throw new BadRequestException('Thiếu courseId');

    const lessonTitle = body.lessonTitle ?? body.title;
    const quizScore = body.quizScore ?? body.quiz_score;

    const [course, enrolled] = await Promise.all([
      this.prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, lessonCount: true },
      }),
      this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { userId: true },
      }),
    ]);
    if (!course) throw new NotFoundException('Không tìm thấy khóa học');

    if (!enrolled) {
      throw new ForbiddenException(
        'Bạn cần đăng ký khoá học trước khi hoàn thành bài học',
      );
    }

    if (
      !Number.isInteger(lessonNo) ||
      lessonNo < 1 ||
      lessonNo > course.lessonCount
    ) {
      throw new BadRequestException(
        `Số thứ tự bài học không hợp lệ (khoá này có ${course.lessonCount} bài)`,
      );
    }

    const result = await this.completeGate.run(() =>
      this.prisma.$transaction(async (tx) => {
        const lesson = await this.resolveLesson(
          tx,
          courseId,
          lessonNo,
          lessonTitle,
        );
        const lessonId = lesson.id;

        const baseXp =
          lesson.xpReward > 0 ? Math.min(lesson.xpReward, MAX_XP) : DEFAULT_XP;
        const xpGain = SCORED_XP_COURSES.includes(courseId)
          ? scaledXp(baseXp, quizScore)
          : baseXp;

        const created = await tx.lessonProgress.createMany({
          data: [
            {
              userId,
              lessonId,
              courseId,
              status: 'completed',
              quizScore: quizScore ?? 0,
              xpEarned: xpGain,
            },
          ],
          skipDuplicates: true,
        });

        let isFirstCompletion = created.count === 1;

        if (!isFirstCompletion) {
          const claimed = await tx.lessonProgress.updateMany({
            where: { userId, lessonId, status: { not: 'completed' } },
            data: {
              status: 'completed',
              xpEarned: xpGain,
              ...(quizScore !== undefined ? { quizScore } : {}),
            },
          });
          isFirstCompletion = claimed.count === 1;

          if (!isFirstCompletion) {
            await tx.lessonProgress.updateMany({
              where: { userId, lessonId, xpEarned: { lt: xpGain } },
              data: { xpEarned: xpGain },
            });
            if (quizScore !== undefined) {
              await tx.lessonProgress.updateMany({
                where: { userId, lessonId, quizScore: { lt: quizScore } },
                data: { quizScore },
              });
            }
          }
        }

        const alreadyCompleted = !isFirstCompletion;

        const progress = await this.courses.recomputeProgress(
          tx,
          userId,
          courseId,
          course.lessonCount,
        );

        let newStreak: number | null = null;

        if (!alreadyCompleted) {
          const user = await tx.user.findUnique({
            where: { id: userId },
            select: { streak: true, lastStudyDate: true },
          });

          const today = new Date();
          newStreak = this.streak.computeNewStreak(
            user?.lastStudyDate,
            user?.streak ?? 0,
            today,
          );

          await tx.user.update({
            where: { id: userId },
            data: {
              xp: { increment: xpGain },
              gems: { increment: xpGain },
              streak: newStreak,
              lastStudyDate: toStudyDate(today),
            },
          });

          const logDate = toStudyDate(today);
          const existingLog = await tx.userDailyXpLog.findFirst({
            where: { userId, logDate },
          });
          if (existingLog) {
            await tx.userDailyXpLog.update({
              where: { id: existingLog.id },
              data: { xpEarned: { increment: xpGain } },
            });
          } else {
            await tx.userDailyXpLog.create({
              data: { userId, logDate, xpEarned: xpGain },
            });
          }
        }

        return {
          completedLessons: progress.completedLessons,
          progress: progress.progress,
          xpGain,
          newStreak,
          alreadyCompleted,
        };
      }, TX_OPTIONS),
    );

    let awarded: unknown[] = [];
    if (!result.alreadyCompleted) {
      try {
        awarded = await this.achievements.checkAndAwardAchievements(userId);
      } catch (e) {
        this.logger.warn(
          `Trao thành tích thất bại cho user ${userId}: ${e instanceof Error ? e.message : e}`,
        );
      }
    }

    return {
      ok: true,
      completedLessons: result.completedLessons,
      progress: result.progress,
      xpGained: result.alreadyCompleted ? 0 : result.xpGain,
      newAchievements: awarded,
      streak: result.newStreak,
      alreadyCompleted: result.alreadyCompleted,
    };
  }
}
