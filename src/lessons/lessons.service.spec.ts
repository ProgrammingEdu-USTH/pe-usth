import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/prisma/prisma.service';
import { StreakService } from 'src/common/streak/streak.service';
import { AchievementsService } from 'src/achievements/achievements.service';
import { CoursesService } from 'src/courses/courses.service';
import { Semaphore } from 'src/common/concurrency/semaphore';
import { LessonsService, scaledXp } from './lessons.service';

type AsyncMock<A extends unknown[] = unknown[]> = jest.Mock<
  Promise<unknown>,
  A
>;

const asyncMock = <A extends unknown[] = unknown[]>(): AsyncMock<A> =>
  jest.fn<Promise<unknown>, A>();

type UserUpdateArg = {
  data: { xp: { increment: number } };
};

type PrismaMock = {
  course: { findUnique: AsyncMock };
  enrollment: { findUnique: AsyncMock };
  lesson: { findFirst: AsyncMock; create: AsyncMock };
  lessonProgress: {
    createMany: AsyncMock;
    updateMany: AsyncMock;
    count: AsyncMock;
  };
  user: { findUnique: AsyncMock; update: AsyncMock<[UserUpdateArg]> };
  userDailyXpLog: {
    findFirst: AsyncMock;
    create: AsyncMock;
    update: AsyncMock;
  };
  $transaction: AsyncMock<[(tx: PrismaMock) => Promise<unknown>]>;
};

type CoursesMock = { recomputeProgress: AsyncMock };

describe('LessonsService.completeLesson', () => {
  let service: LessonsService;
  let prisma: PrismaMock;
  let courses: CoursesMock;

  beforeEach(async () => {
    prisma = {
      course: { findUnique: asyncMock() },
      enrollment: { findUnique: asyncMock() },
      lesson: { findFirst: asyncMock(), create: asyncMock() },
      lessonProgress: {
        createMany: asyncMock().mockResolvedValue({ count: 1 }),
        updateMany: asyncMock().mockResolvedValue({ count: 0 }),
        count: asyncMock().mockResolvedValue(1),
      },
      user: {
        findUnique: asyncMock().mockResolvedValue({
          streak: 0,
          lastStudyDate: null,
        }),
        update: asyncMock<[UserUpdateArg]>().mockResolvedValue({}),
      },
      userDailyXpLog: {
        findFirst: asyncMock().mockResolvedValue(null),
        create: asyncMock().mockResolvedValue({}),
        update: asyncMock().mockResolvedValue({}),
      },
      $transaction: jest.fn<
        Promise<unknown>,
        [(tx: PrismaMock) => Promise<unknown>]
      >((cb) => cb(prisma)),
    };

    courses = {
      recomputeProgress: asyncMock().mockResolvedValue({
        completedLessons: 1,
        progress: 5,
      }),
    };

    const mod = await Test.createTestingModule({
      providers: [
        LessonsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: StreakService,
          useValue: { computeNewStreak: jest.fn().mockReturnValue(1) },
        },
        {
          provide: AchievementsService,
          useValue: {
            checkAndAwardAchievements: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: CoursesService, useValue: courses },
      ],
    }).compile();
    service = mod.get(LessonsService);
  });

  const COURSE = { id: 'python', lessonCount: 20 };

  describe('BẮT BUỘC ghi danh trước khi hoàn thành bài (chặn farm XP)', () => {
    it('CHƯA ghi danh -> 403 và KHÔNG cộng XP/streak, KHÔNG ghi tiến độ', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.completeLesson(1, 1, { courseId: 'python' }),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.lessonProgress.createMany).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.userDailyXpLog.create).not.toHaveBeenCalled();
    });

    it('ĐÃ ghi danh -> chạy bình thường, có cộng XP', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });
      prisma.lesson.findFirst.mockResolvedValue({ id: 10, xpReward: 0 });

      const res = await service.completeLesson(1, 1, { courseId: 'python' });

      expect(res.ok).toBe(true);
      expect(res.xpGained).toBeGreaterThan(0);
      expect(prisma.user.update).toHaveBeenCalled();
      const xpArg = prisma.user.update.mock.calls[0][0].data.xp.increment;
      expect(xpArg).toBe(50);
    });

    it('client gửi xpEarned rất lớn -> vẫn chỉ cộng theo server', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });
      prisma.lesson.findFirst.mockResolvedValue({ id: 10, xpReward: 0 });

      await service.completeLesson(1, 1, {
        courseId: 'python',
        xpEarned: 999999,
      });

      expect(prisma.user.update.mock.calls[0][0].data.xp.increment).toBe(50);
    });
  });

  describe('course + enrollment đọc song song, thứ tự lỗi giữ nguyên', () => {
    it('enrollment được gọi khi course CHƯA trả về (song song thật, không nối đuôi)', async () => {
      let baoEnrollmentDaGoi!: () => void;
      const enrollmentDaGoi = new Promise<void>((r) => {
        baoEnrollmentDaGoi = r;
      });
      prisma.course.findUnique.mockImplementation(async () => {
        await Promise.race([
          enrollmentDaGoi,
          new Promise((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new Error(
                    'course.findUnique chờ mãi mà enrollment chưa được gọi — hai truy vấn đang NỐI ĐUÔI',
                  ),
                ),
              1000,
            ),
          ),
        ]);
        return COURSE;
      });
      prisma.enrollment.findUnique.mockImplementation(() => {
        baoEnrollmentDaGoi();
        return Promise.resolve({ userId: 1 });
      });
      prisma.lesson.findFirst.mockResolvedValue({ id: 10, xpReward: 0 });

      const res = await service.completeLesson(1, 1, { courseId: 'python' });
      expect(res.ok).toBe(true);
    });

    it('chỉ lấy cột cần dùng — không kéo JSONB content_meta của course', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({ userId: 1 });
      prisma.lesson.findFirst.mockResolvedValue({ id: 10, xpReward: 0 });

      await service.completeLesson(1, 1, { courseId: 'python' });

      expect(prisma.course.findUnique).toHaveBeenCalledWith({
        where: { id: 'python' },
        select: { id: true, lessonCount: true },
      });
      expect(prisma.enrollment.findUnique).toHaveBeenCalledWith({
        where: { userId_courseId: { userId: 1, courseId: 'python' } },
        select: { userId: true },
      });
    });

    it('khoá KHÔNG tồn tại và cũng chưa ghi danh -> vẫn 404, không phải 403', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.completeLesson(1, 1, { courseId: 'khong-co' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('chưa ghi danh VÀ lessonNo ngoài khoảng -> 403 trước 400', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.completeLesson(1, 999999, { courseId: 'python' }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('các chốt chặn khác vẫn giữ nguyên', () => {
    it('thiếu courseId -> 400', async () => {
      await expect(service.completeLesson(1, 1, {})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('khoá học không tồn tại -> 404', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      await expect(
        service.completeLesson(1, 1, { courseId: 'khong-co' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lessonNo vượt số bài của khoá -> 400, không tạo bài rác', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });

      await expect(
        service.completeLesson(1, 999999, { courseId: 'python' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.lesson.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('lessonNo đúng bằng lessonCount -> hoàn thành được bài cuối', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });
      prisma.lesson.findFirst.mockResolvedValue({ id: 20, xpReward: 0 });

      await expect(
        service.completeLesson(1, 20, { courseId: 'python' }),
      ).resolves.toMatchObject({ ok: true });
    });

    it('transaction hoàn thành bài đi qua vách ngăn completeGate đúng một lần', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });
      prisma.lesson.findFirst.mockResolvedValue({ id: 20, xpReward: 0 });
      const gate = (service as unknown as { completeGate: Semaphore })
        .completeGate;
      const run = jest.spyOn(gate, 'run');

      await service.completeLesson(1, 20, { courseId: 'python' });

      expect(run).toHaveBeenCalledTimes(1);
    });

    it('lessonNo ngay sau lessonCount -> 400, không tạo bài rác', async () => {
      prisma.course.findUnique.mockResolvedValue(COURSE);
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'python',
      });

      await expect(
        service.completeLesson(1, 21, { courseId: 'python' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.lesson.create).not.toHaveBeenCalled();
    });

    it('khoá lessonCount = 0 -> chặn MỌI lessonNo, không còn farm XP vô hạn', async () => {
      prisma.course.findUnique.mockResolvedValue({ id: 'moi', lessonCount: 0 });
      prisma.enrollment.findUnique.mockResolvedValue({
        userId: 1,
        courseId: 'moi',
      });

      await expect(
        service.completeLesson(1, 1, { courseId: 'moi' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.lesson.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});

describe('scaledXp — XP theo chất lượng làm bài (khoá Python Advanced)', () => {
  it('không gửi điểm thì nhận đủ xp_reward', () => {
    expect(scaledXp(20, undefined)).toBe(20);
  });

  it('chia trong khung 50–100% theo % màn đúng ngay lần đầu', () => {
    expect(scaledXp(20, 100)).toBe(20);
    expect(scaledXp(20, 50)).toBe(15);
    expect(scaledXp(20, 0)).toBe(10);
  });

  it('client gửi điểm vượt khung cũng không vượt xp_reward', () => {
    expect(scaledXp(20, 1000)).toBe(20);
    expect(scaledXp(20, -50)).toBe(10);
    expect(scaledXp(20, Number.NaN)).toBe(20);
  });
});
