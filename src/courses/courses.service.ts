import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CourseLevel, Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { TX_OPTIONS } from 'src/common/prisma-tx.options';

const VALID_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const VALID_LANGUAGES = [
  'python',
  'javascript',
  'java',
  'c',
  'c++',
  'csharp',
  'go',
  'rust',
  'sql',
] as const;

const SKILLS_CACHE_TTL_MS = 5 * 60 * 1000;

const COURSE_ICONS: Record<string, string> = {
  python: '🐍',
  python_advanced: '🐍',
  javascript: '📜',
  java: '☕',
  c: '🔧',
  'c++': '⚙️',
  sql: '🗄️',
  go: '🐹',
  rust: '🦀',
};

export const STUDIO_COURSES = ['python_advanced'];

const COURSE_CARD_SELECT = {
  id: true,
  title: true,
  level: true,
  rating: true,
  lessonCount: true,
  xp_reward: true,
  isPublished: true,
  language: true,
  accentColor: true,
  contentMeta: true,
} satisfies Prisma.CourseSelect;

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Cơ bản',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
};

function isAutoImage(image: string | undefined, courseId: string): boolean {
  return !image || image === `static/images/${courseId}.svg`;
}

@Injectable()
export class CoursesService {
  private skillsCache: { data: unknown; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async listCourses(
    userId: number,
    q?: string,
    level?: string,
    language?: string,
  ) {
    const where: Prisma.CourseWhereInput = {};
    const and: Prisma.CourseWhereInput[] = [];

    if (!(await this.isAdmin(userId))) {
      and.push({ isPublished: true });
    }

    if (q?.trim()) {
      const term = q.trim();
      const lower = term.toLowerCase();

      if (lower === 'c' || lower === 'c++') {
        and.push({
          OR: [
            { language: { equals: lower, mode: 'insensitive' } },
            { title: { equals: term, mode: 'insensitive' } },
          ],
        });
      } else {
        and.push({
          OR: [
            { title: { contains: term, mode: 'insensitive' } },
            { language: { contains: term, mode: 'insensitive' } },
            { id: { contains: term, mode: 'insensitive' } },
          ],
        });
      }
    }

    if (level && (VALID_LEVELS as readonly string[]).includes(level)) {
      and.push({ level: level as CourseLevel });
    }
    if (
      language &&
      (VALID_LANGUAGES as readonly string[]).includes(language.toLowerCase())
    ) {
      and.push({
        language: { equals: language.toLowerCase(), mode: 'insensitive' },
      });
    }
    if (and.length) where.AND = and;

    const [courses, enrollments] = await Promise.all([
      this.prisma.course.findMany({ where, orderBy: { id: 'asc' } }),
      this.prisma.enrollment.findMany({
        where: { userId },
        select: { courseId: true },
      }),
    ]);

    const enrolledIds = new Set(enrollments.map((e) => e.courseId));

    return {
      ok: true,
      courses: courses.map((c) => this.mapCourse(c, enrolledIds.has(c.id))),
    };
  }

  async getEnrolled(userId: number) {
    const [rows, studioDone] = await Promise.all([
      this.docGhiDanh(userId),
      this.docBaiStudioDaXong(userId),
    ]);

    return {
      ok: true,
      enrolled: rows.map((r) => ({
        ...this.mapEnrollment(r),
        ...(STUDIO_COURSES.includes(r.courseId)
          ? {
              completedLessonNumbers: studioDone
                .filter((p) => p.courseId === r.courseId)
                .map((p) => p.sortOrder),
            }
          : {}),
      })),
    };
  }

  async getCoursesEnrolled(userId: number) {
    const visible: Prisma.CourseWhereInput | undefined = (await this.isAdmin(
      userId,
    ))
      ? undefined
      : { OR: [{ isPublished: true }, { enrollments: { some: { userId } } }] };

    const [courses, rows] = await Promise.all([
      this.prisma.course.findMany({
        where: visible,
        orderBy: { id: 'asc' },
        select: COURSE_CARD_SELECT,
      }),
      this.docGhiDanh(userId),
    ]);

    const enrolledIds = new Set(rows.map((r) => r.courseId));
    return {
      ok: true,
      courses: courses.map((c) => this.mapCourse(c, enrolledIds.has(c.id))),
      enrolled: rows.map((r) => this.mapEnrollment(r)),
    };
  }

  async enroll(userId: number, courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Không tìm thấy khoá học');

    if (!course.isPublished) {
      const existing = await this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { userId: true },
      });
      if (!existing && !(await this.isAdmin(userId))) {
        throw new ForbiddenException('Khoá học này chưa được phát hành');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.enrollment.createMany({
        data: [{ userId, courseId, progress: 0, completedLessons: 0 }],
        skipDuplicates: true,
      });

      const stats = await this.recomputeProgress(
        tx,
        userId,
        courseId,
        course.lessonCount,
      );

      return { ok: true, ...stats };
    }, TX_OPTIONS);
  }

  async unenroll(userId: number, courseId: string) {
    await this.prisma.enrollment.deleteMany({ where: { userId, courseId } });
    return { ok: true };
  }

  async rateCourse(userId: number, courseId: string, rating: number) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Đánh giá phải từ 1 đến 5 sao');
    }

    const enrolled = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrolled) {
      throw new ForbiddenException(
        'Bạn cần đăng ký khoá học trước khi đánh giá',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.courseRating.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: { userId, courseId, rating },
        update: { rating },
      });

      const agg = await tx.courseRating.aggregate({
        where: { courseId },
        _avg: { rating: true },
        _count: { rating: true },
      });
      const average = agg._avg.rating
        ? Math.round(agg._avg.rating * 10) / 10
        : 0;

      await tx.course.update({
        where: { id: courseId },
        data: { rating: average },
      });

      return { average, count: agg._count.rating };
    }, TX_OPTIONS);

    return { ok: true, ...result };
  }

  async getCourseRating(courseId: string) {
    const agg = await this.prisma.courseRating.aggregate({
      where: { courseId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    return {
      average: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0,
      count: agg._count.rating,
    };
  }

  async getSkills(userId: number) {
    const structure = await this.getSkillStructure();

    const done = await this.prisma.lessonProgress.findMany({
      where: { userId, status: 'completed' },
      select: { lessonId: true },
    });
    const doneIds = new Set(done.map((d) => d.lessonId));

    const visibleIds = (await this.isAdmin(userId))
      ? null
      : new Set(
          (
            await this.prisma.course.findMany({
              where: {
                OR: [
                  { isPublished: true },
                  { enrollments: { some: { userId } } },
                ],
              },
              select: { id: true },
            })
          ).map((c) => c.id),
        );

    const skills = structure
      .filter((s) => !visibleIds || visibleIds.has(s.courseId))
      .map((s) => {
        const completed = s.lessonIds.filter((id) => doneIds.has(id)).length;
        return {
          courseId: s.courseId,
          skill: s.module,
          total: s.lessonIds.length,
          completed,
          progress: s.lessonIds.length
            ? Math.round((completed / s.lessonIds.length) * 100)
            : 0,
        };
      });

    return { ok: true, skills };
  }

  private async isAdmin(userId: number): Promise<boolean> {
    const viewer = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return viewer?.role === 'admin';
  }

  private async getSkillStructure() {
    if (this.skillsCache && this.skillsCache.expiresAt > Date.now()) {
      return this.skillsCache.data as Array<{
        courseId: string;
        module: string;
        lessonIds: number[];
      }>;
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { module: { not: null } },
      select: { id: true, courseId: true, module: true, sortOrder: true },
      orderBy: [{ courseId: 'asc' }, { sortOrder: 'asc' }],
    });

    const grouped = new Map<
      string,
      { courseId: string; module: string; lessonIds: number[] }
    >();
    for (const l of lessons) {
      if (!l.module || l.module.trim() === '') continue;
      const key = `${l.courseId}::${l.module}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          courseId: l.courseId,
          module: l.module,
          lessonIds: [],
        });
      }
      grouped.get(key)!.lessonIds.push(l.id);
    }

    const data = [...grouped.values()];
    this.skillsCache = { data, expiresAt: Date.now() + SKILLS_CACHE_TTL_MS };
    return data;
  }

  async recomputeProgress(
    tx: Prisma.TransactionClient,
    userId: number,
    courseId: string,
    totalLessons: number,
  ) {
    const completedLessons = await tx.lessonProgress.count({
      where: {
        userId,
        courseId,
        status: 'completed',
        lesson: { sortOrder: { gte: 1, lte: totalLessons } },
      },
    });

    const progress =
      totalLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
        : 0;

    await tx.enrollment.updateMany({
      where: { userId, courseId },
      data: { completedLessons, progress },
    });

    return { completedLessons, progress };
  }

  private mapCourse(
    c: {
      id: string;
      title: string | null;
      level: CourseLevel | null;
      rating: number;
      lessonCount: number;
      xp_reward: number;
      isPublished: boolean;
      language: string | null;
      accentColor: string | null;
      contentMeta?: Prisma.JsonValue;
    },
    enrolled: boolean,
  ) {
    const meta = (c.contentMeta ?? {}) as Record<string, string>;

    return {
      id: c.id,
      title: c.title,
      level: c.level ? (LEVEL_LABELS[c.level] ?? c.level) : null,
      rating: c.rating,
      totalLessons: c.lessonCount,
      xpReward: c.xp_reward,
      isPublished: c.isPublished,
      language: c.language,
      accentColor: c.accentColor,
      icon: COURSE_ICONS[c.id.toLowerCase()] ?? '📘',
      enrolled,
      subtitle: meta.subtitle ?? '',
      description: meta.description ?? '',
      duration: meta.duration ?? '',
      tag: meta.tag ?? (c.language ?? '').toUpperCase(),
      image: isAutoImage(meta.image, c.id)
        ? `static/images/${c.id}.webp`
        : meta.image,
      color: meta.color ?? c.accentColor ?? '#3B82F6',
      students: '0',
      lessons: c.lessonCount,
    };
  }

  private mapEnrollment(r: {
    courseId: string;
    progress: number;
    completedLessons: number;
    status: string | null;
    timeSpent: string | null;
    enrolledAt: Date;
    course: {
      title: string | null;
      lessonCount: number;
      accentColor: string | null;
      contentMeta?: Prisma.JsonValue;
    };
    baiVuaXong: string | null;
    baiKe: string | null;
  }) {
    const meta = (r.course.contentMeta ?? {}) as Record<string, string>;
    const done = r.completedLessons;

    return {
      id: r.courseId,
      courseId: r.courseId,
      title: r.course.title,
      subtitle: meta.subtitle ?? '',
      duration: meta.duration ?? '',
      color: meta.color ?? r.course.accentColor ?? '#3B82F6',
      accentColor: r.course.accentColor ?? meta.color ?? '#3B82F6',
      image: isAutoImage(meta.image, r.courseId)
        ? `static/images/${r.courseId}.webp`
        : meta.image,
      progress: r.progress,
      completedLessons: done,
      totalLessons: r.course.lessonCount,
      timeSpent: r.timeSpent ?? '0h',
      status: r.status,
      icon: COURSE_ICONS[r.courseId.toLowerCase()] ?? '📘',
      lastLesson: done > 0 ? r.baiVuaXong || `Bài ${done}` : 'Chưa bắt đầu',
      nextLesson:
        done < r.course.lessonCount
          ? r.baiKe || `Bài ${done + 1}`
          : 'Đã hoàn thành khoá học',
      enrolledAt: r.enrolledAt,
    };
  }

  private async docGhiDanh(userId: number) {
    const rows = await this.prisma.$queryRaw<
      Array<{
        courseId: string;
        progress: number;
        completedLessons: number;
        status: string | null;
        timeSpent: string | null;
        enrolledAt: Date;
        title: string | null;
        lessonCount: number;
        accentColor: string | null;
        contentMeta: Prisma.JsonValue;
        baiVuaXong: string | null;
        baiKe: string | null;
      }>
    >(Prisma.sql`
      SELECT e.course_id AS "courseId", e.progress,
             e.completed_lessons AS "completedLessons", e.status,
             e.time_spent AS "timeSpent", e.enrolled_at AS "enrolledAt",
             c.title, c.lessons AS "lessonCount",
             c.accent_color AS "accentColor", c.content_meta AS "contentMeta",
             lv.title AS "baiVuaXong", lk.title AS "baiKe"
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN lessons lv
        ON lv.course_id = e.course_id AND lv.sort_order = e.completed_lessons
      LEFT JOIN lessons lk
        ON lk.course_id = e.course_id AND lk.sort_order = e.completed_lessons + 1
      WHERE e.user_id = ${userId}
      ORDER BY e.enrolled_at DESC
    `);

    return rows.map(
      ({ title, lessonCount, accentColor, contentMeta, ...r }) => ({
        ...r,
        course: { title, lessonCount, accentColor, contentMeta },
      }),
    );
  }

  private docBaiStudioDaXong(userId: number) {
    return this.prisma.$queryRaw<
      Array<{ courseId: string; sortOrder: number }>
    >(
      Prisma.sql`
        SELECT lp.course_id AS "courseId", l.sort_order AS "sortOrder"
        FROM lesson_progress lp
        JOIN lessons l ON l.id = lp.lesson_id
        WHERE lp.user_id = ${userId}
          AND lp.course_id = ANY(${STUDIO_COURSES}::text[])
          AND lp.status = 'completed'
        ORDER BY l.sort_order
      `,
    );
  }
}
