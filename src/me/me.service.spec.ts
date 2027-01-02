import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AchievementsService } from 'src/achievements/achievements.service';
import { CachedUserService } from 'src/auth/cached-user.service';
import { StreakService } from 'src/common/streak/streak.service';
import { CoursesService } from 'src/courses/courses.service';
import { LeaderboardService } from 'src/leaderboard/leaderboard.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { KHOA_CO_PHAN } from 'src/quizzes/module-test';
import { QuizzesService } from 'src/quizzes/quizzes.service';
import { StatsService } from 'src/stats/stats.service';
import { UserService } from 'src/user/user.service';
import { MeService } from './me.service';

const DOC = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

type Du = {
  user?: Record<string, unknown> | null;
  enrollments?: Record<string, unknown>[];
  lessonProgress?: { completedAt: Date; status: string }[];
  achievements?: Record<string, unknown>[];
  quizzes?: Record<string, unknown>[];
};

function prismaChiDoc(du: Du) {
  const ghi: string[] = [];
  const goi: { model: string; op: string; args: unknown }[] = [];

  const docModel = (
    model: string,
    op: string,
    args: { where?: { status?: string } } | undefined,
  ): unknown => {
    goi.push({ model, op, args });
    switch (model) {
      case 'user':
        return du.user ?? null;
      case 'enrollment':
        return op === 'count' ? 0 : [];
      case 'lessonProgress': {
        const rows = (du.lessonProgress ?? []).filter(
          (r) => !args?.where?.status || r.status === args.where.status,
        );
        return op === 'count' ? rows.length : rows;
      }
      case 'achievement':
        return du.achievements ?? [];
      case 'userAchievement':
        return [];
      case 'quiz':
        return du.quizzes ?? [];
      default:
        return op === 'count' ? 0 : op.startsWith('findMany') ? [] : null;
    }
  };

  const prisma = new Proxy(
    {},
    {
      get(_t, key: string) {
        if (key === 'then') return undefined;
        if (key === '$queryRaw') {
          return (sql: { strings?: string[] }) => {
            const text = (sql?.strings ?? []).join('?');
            if (text.includes('completed_lessons'))
              return Promise.resolve(du.enrollments ?? []);
            return Promise.resolve([]);
          };
        }
        if (key.startsWith('$')) {
          return () => {
            ghi.push(key);
            return Promise.reject(new Error(`ghi DB qua ${key}`));
          };
        }
        return new Proxy(
          {},
          {
            get(_m, op: string) {
              return (args: unknown) => {
                if (!DOC.has(op)) {
                  ghi.push(`${key}.${op}`);
                  return Promise.reject(new Error(`ghi DB: ${key}.${op}`));
                }
                return Promise.resolve(
                  docModel(key, op, args as { where?: { status?: string } }),
                );
              };
            },
          },
        );
      },
    },
  );
  return { prisma, ghi, goi };
}

async function dung(du: Du) {
  const fake = prismaChiDoc(du);
  const mod = await Test.createTestingModule({
    providers: [
      MeService,
      CoursesService,
      StatsService,
      UserService,
      AchievementsService,
      LeaderboardService,
      QuizzesService,
      StreakService,
      { provide: PrismaService, useValue: fake.prisma },
      { provide: CachedUserService, useValue: {} },
      { provide: ConfigService, useValue: { get: () => undefined } },
    ],
  }).compile();
  return { me: mod.get(MeService), ...fake };
}

const LUC = new Date('2026-12-01T08:00:00+07:00');

const NGUOI = {
  id: 7,
  name: 'Lan',
  password: 'scrypt:bí-mật',
  xp: 120,
  streak: 3,
  gems: 0,
  certificates: 0,
  lastStudyDate: null,
  questionnaireCompleted: true,
};

describe('MeService.getOverview — GET /me/overview (#112)', () => {
  it('ngày học theo giờ Việt Nam: 23:30 vẫn là hôm đó, 00:30 là hôm sau; không trùng, tăng dần', async () => {
    const { me } = await dung({
      user: NGUOI,
      lessonProgress: [
        {
          completedAt: new Date('2026-12-19T00:30:00+07:00'),
          status: 'completed',
        },
        {
          completedAt: new Date('2026-12-18T23:30:00+07:00'),
          status: 'completed',
        },
        {
          completedAt: new Date('2026-12-18T09:00:00+07:00'),
          status: 'completed',
        },
        {
          completedAt: new Date('2026-12-01T06:00:00+07:00'),
          status: 'completed',
        },
        {
          completedAt: new Date('2026-12-05T10:00:00+07:00'),
          status: 'in_progress',
        },
      ],
    });

    const r = await me.getOverview(7);

    expect(r.study_days).toEqual(['2026-12-01', '2026-12-18', '2026-12-19']);
  });

  it('gộp đúng số của năm route cũ và thêm phần đã vững', async () => {
    const { me } = await dung({
      user: NGUOI,
      enrollments: [
        {
          courseId: 'python_advanced',
          progress: 10,
          completedLessons: 2,
          status: 'active',
          timeSpent: '1h',
          enrolledAt: new Date('2026-12-01T00:00:00Z'),
          title: 'Python',
          lessonCount: 179,
          accentColor: null,
          contentMeta: {},
          baiVuaXong: null,
          baiKe: null,
        },
      ],
      achievements: [
        {
          id: 1,
          code: 'first',
          name: 'Bài đầu',
          description: '',
          icon: '',
          conditionType: 'lesson_count',
          conditionValue: 1,
        },
      ],
      quizzes: [
        {
          kind: 'module_test:py-nen',
          createdAt: LUC,
          reviewQuizResults: [{ score: 8, total: 10, submittedAt: LUC }],
        },
        {
          kind: 'module_test:py-numpy',
          createdAt: LUC,
          reviewQuizResults: [{ score: 3, total: 10, submittedAt: LUC }],
        },
      ],
    });

    const r = await me.getOverview(7);

    expect(r).toMatchObject({ ok: true, name: 'Lan', xp: 120, streak: 3 });
    expect(r.enrolled.map((e) => e.id)).toEqual(['python_advanced']);
    expect(r.achievements.map((a) => [a.code, a.unlocked])).toEqual([
      ['first', false],
    ]);
    expect(r.leaderboard).toEqual({ entries: [], me: null });
    expect(r.mastered_units).toEqual({ python_advanced: ['py-nen'] });
    const cup = (u: string) => r.cups.find((c) => c.unit === u);
    expect(cup('py-nen')).toMatchObject({
      course_id: 'python_advanced',
      state: 'open',
      first: { score: 8, total: 10, on: '2026-12-01' },
    });
    expect(cup('py-numpy')).toMatchObject({ state: 'none', first: null });
    expect(cup('py-thuc-hanh')).toBeUndefined();
    expect(JSON.stringify(r)).not.toContain('scrypt');
  });

  it('chưa có dữ liệu: mọi mục rỗng, không lỗi', async () => {
    const { me } = await dung({
      user: { ...NGUOI, name: null, xp: 0, streak: 0 },
    });

    const { cups, ...r } = await me.getOverview(7);

    expect(cups.length).toBeGreaterThanOrEqual(5);
    expect(new Set(cups.map((c) => c.state))).toEqual(new Set(['none']));
    expect(r).toEqual({
      ok: true,
      name: null,
      xp: 0,
      streak: 0,
      enrolled: [],
      achievements: [],
      leaderboard: { entries: [], me: null },
      mastered_units: Object.fromEntries(KHOA_CO_PHAN.map((k) => [k, []])),
      study_days: [],
    });
  });

  it('GET không ghi DB: không phép ghi nào chạm Prisma', async () => {
    const { me, ghi, goi } = await dung({
      user: NGUOI,
      lessonProgress: [
        {
          completedAt: new Date('2026-12-18T09:00:00+07:00'),
          status: 'completed',
        },
      ],
    });

    await me.getOverview(7);

    expect(ghi).toEqual([]);
    expect(goi.length).toBeGreaterThan(5);
  });
});
