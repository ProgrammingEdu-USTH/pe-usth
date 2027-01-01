import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { StreakService } from 'src/common/streak/streak.service';
import { AchievementsService } from 'src/achievements/achievements.service';
import { CoursesService } from 'src/courses/courses.service';
import {
  LessonsService,
  isSelfTestGateLesson,
  withholdSolutionCode,
} from './lessons.service';

const SOLUTION = 'def is_palindrome(text):\n    return text == text[::-1]\n';

type Step4 = {
  gate?: boolean;
  task?: { body: string };
  starterCode?: string;
  solutionCode?: string;
  solutionWithheld?: boolean;
  hints?: Array<{ title: string; body: string }>;
  tests?: Array<{ name: string; call: string; expect: string }>;
};

type LessonContent = {
  schema?: string;
  step_1?: { context: { body: string } };
  step_3?: { scaffold: { slots: Array<{ n: number; answer: string }> } };
  step_4: Step4;
};

function asContent(value: unknown): LessonContent {
  return value as LessonContent;
}

function gateContent(): Prisma.JsonObject {
  return {
    schema: 'studio-lesson/v1',
    step_1: { context: { body: 'ly thuyet' } },
    step_3: { scaffold: { slots: [{ n: 1, answer: 'x' }] } },
    step_4: {
      gate: true,
      task: { body: 'de bai' },
      starterCode: '# viet code o day',
      solutionCode: SOLUTION,
      hints: [{ title: 'Nguyen ly', body: 'nop truoc' }],
      tests: [{ name: 'ca 1', call: 'f("a")', expect: 'True' }],
    },
  };
}

function normalContent(): Prisma.JsonObject {
  return {
    schema: 'studio-lesson/v1',
    step_4: {
      task: { body: 'de bai' },
      solutionCode: SOLUTION,
      tests: [{ name: 'ca 1', call: 'f("a")', expect: 'True' }],
    },
  };
}

describe('withholdSolutionCode / isSelfTestGateLesson', () => {
  it('nhận diện cửa tự kiểm tra qua cờ step_4.gate', () => {
    expect(isSelfTestGateLesson(gateContent())).toBe(true);
    expect(isSelfTestGateLesson(normalContent())).toBe(false);
  });

  it('không nổ với content_json rác do admin nhập sai', () => {
    expect(isSelfTestGateLesson(null)).toBe(false);
    expect(isSelfTestGateLesson(undefined)).toBe(false);
    expect(isSelfTestGateLesson('chuoi')).toBe(false);
    expect(isSelfTestGateLesson([1, 2])).toBe(false);
    expect(isSelfTestGateLesson({ step_4: 'khong-phai-object' })).toBe(false);
    expect(isSelfTestGateLesson({ step_4: { gate: 'true' } })).toBe(false);
  });

  it('bỏ solutionCode nhưng GIỮ mọi thứ FE cần để dựng màn', () => {
    const out = asContent(withholdSolutionCode(gateContent()));

    expect(out.step_4.solutionCode).toBeUndefined();
    expect(out.step_4.solutionWithheld).toBe(true);
    expect(out.step_4.tests).toHaveLength(1);
    expect(out.step_4.task?.body).toBe('de bai');
    expect(out.step_4.starterCode).toBe('# viet code o day');
    expect(out.step_4.hints).toHaveLength(1);
    expect(out.step_4.gate).toBe(true);
    expect(out.step_1).toEqual({ context: { body: 'ly thuyet' } });
    expect(out.step_3?.scaffold.slots).toHaveLength(1);
  });

  it('KHÔNG mutate object đọc từ Prisma', () => {
    const original = gateContent();
    withholdSolutionCode(original);
    expect(asContent(original).step_4.solutionCode).toBe(SOLUTION);
    expect(asContent(original).step_4.solutionWithheld).toBeUndefined();
  });

  it('bài không có solutionCode thì trả về y nguyên', () => {
    const noSolution: Prisma.JsonObject = { step_4: { gate: true, tests: [] } };
    expect(withholdSolutionCode(noSolution)).toBe(noSolution);
  });
});

type AsyncMock<A extends unknown[] = unknown[]> = jest.Mock<
  Promise<unknown>,
  A
>;

const asyncMock = <A extends unknown[] = unknown[]>(): AsyncMock<A> =>
  jest.fn<Promise<unknown>, A>();

type PrismaMock = {
  enrollment: { findUnique: AsyncMock };
  lesson: { findFirst: AsyncMock };
  lessonProgress: { findFirst: AsyncMock };
  user: { findUnique: AsyncMock };
};

describe('LessonsService.getLessonContent — lời giải của cửa tự kiểm tra', () => {
  let service: LessonsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = {
      enrollment: { findUnique: asyncMock() },
      lesson: { findFirst: asyncMock() },
      lessonProgress: { findFirst: asyncMock().mockResolvedValue(null) },
      user: { findUnique: asyncMock().mockResolvedValue({ role: 'user' }) },
    };

    const mod = await Test.createTestingModule({
      providers: [
        LessonsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StreakService, useValue: {} },
        { provide: AchievementsService, useValue: {} },
        { provide: CoursesService, useValue: {} },
      ],
    }).compile();
    service = mod.get(LessonsService);
  });

  function lessonRow(contentJson: unknown) {
    return {
      id: 20,
      title: 'B20',
      subtitle: null,
      module: 'M2',
      sortOrder: 20,
      xpReward: 40,
      contentJson,
    };
  }

  function daXong() {
    prisma.lessonProgress.findFirst.mockResolvedValue({ lessonId: 20 });
  }

  function enrolled() {
    prisma.enrollment.findUnique.mockResolvedValue({ userId: 1 });
  }

  it('học viên đã ghi danh, CHƯA xong bài cửa -> response KHÔNG chứa lời giải', async () => {
    enrolled();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const res = await service.getLessonContent(1, 'python', 20);

    expect(res.completed).toBe(false);
    expect(
      asContent(res.lesson.contentJson).step_4.solutionCode,
    ).toBeUndefined();
    expect(asContent(res.lesson.contentJson).step_4.solutionWithheld).toBe(
      true,
    );
    expect(JSON.stringify(res)).not.toContain('is_palindrome');
  });

  it('đã hoàn thành bài cửa -> được xem lời giải để đối chiếu', async () => {
    enrolled();
    daXong();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const res = await service.getLessonContent(1, 'python', 20);

    expect(res.completed).toBe(true);
    expect(asContent(res.lesson.contentJson).step_4.solutionCode).toBe(
      SOLUTION,
    );
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('bài KHÔNG phải cửa tự kiểm tra -> vẫn gửi lời giải (nút gợi ý bậc cuối)', async () => {
    enrolled();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(normalContent()));

    const res = await service.getLessonContent(1, 'python', 5);

    expect(asContent(res.lesson.contentJson).step_4.solutionCode).toBe(
      SOLUTION,
    );
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('admin xem trước (chưa ghi danh) -> vẫn thấy lời giải, không bị khoá', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({ role: 'admin' });
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const res = await service.getLessonContent(9, 'python', 20);

    expect(asContent(res.lesson.contentJson).step_4.solutionCode).toBe(
      SOLUTION,
    );
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it('admin ĐÃ ghi danh, bài cửa chưa xong -> vẫn thấy lời giải', async () => {
    enrolled();
    prisma.user.findUnique.mockResolvedValue({ role: 'admin' });
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const res = await service.getLessonContent(9, 'python', 20);

    expect(asContent(res.lesson.contentJson).step_4.solutionCode).toBe(
      SOLUTION,
    );
  });

  it('chưa ghi danh và không phải admin -> 403, KHÔNG trả về nội dung', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({ role: 'user' });
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    await expect(service.getLessonContent(2, 'python', 20)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('403 rồi thì không có đường nào trả nội dung ra — kiểm bằng giá trị trả về', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({ role: 'user' });
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const kq = await service
      .getLessonContent(2, 'python', 20)
      .then((r) => ({ tra: r }))
      .catch((e: unknown) => ({ nem: e }));

    expect('nem' in kq).toBe(true);
    expect('tra' in kq).toBe(false);
  });

  it('ghi danh, bài và tiến độ được hỏi CÙNG LÚC — một vòng tới DB, không phải hai', async () => {
    const treo = new Promise<unknown>(() => undefined);
    prisma.enrollment.findUnique.mockReturnValue(treo);
    prisma.lesson.findFirst.mockReturnValue(treo);
    prisma.lessonProgress.findFirst.mockReturnValue(treo);

    void service.getLessonContent(1, 'python', 20);
    await new Promise((r) => setImmediate(r));

    expect(prisma.enrollment.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.lesson.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.lessonProgress.findFirst).toHaveBeenCalledTimes(1);
    const chon = prisma.lesson.findFirst.mock.calls[0][0] as {
      select: Record<string, unknown>;
    };
    expect(Object.values(chon.select).every((v) => v === true)).toBe(true);
  });

  it('tiến độ hỏi đúng người, đúng khoá, đúng bài và chỉ nhận bài ĐÃ hoàn thành', async () => {
    enrolled();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    await service.getLessonContent(7, 'python', 20);

    expect(prisma.lessonProgress.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 7,
          courseId: 'python',
          status: 'completed',
          lesson: { courseId: 'python', sortOrder: 20 },
        },
      }),
    );
  });

  it('response không mang thêm trường nào ngoài ok, lesson, completed', async () => {
    enrolled();
    daXong();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(normalContent()));

    const res = await service.getLessonContent(1, 'python', 5);

    expect(Object.keys(res).sort()).toEqual(['completed', 'lesson', 'ok']);
    expect(res.lesson).not.toHaveProperty('lessonProgress');
  });

  it('bài không tồn tại -> 404', async () => {
    enrolled();
    prisma.lesson.findFirst.mockResolvedValue(null);

    await expect(service.getLessonContent(1, 'python', 99)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('expect của ca kiểm thử VẪN gửi về client (chấm ở trình duyệt)', async () => {
    enrolled();
    prisma.lesson.findFirst.mockResolvedValue(lessonRow(gateContent()));

    const res = await service.getLessonContent(1, 'python', 20);

    expect(asContent(res.lesson.contentJson).step_4.tests?.[0].expect).toBe(
      'True',
    );
  });
});
