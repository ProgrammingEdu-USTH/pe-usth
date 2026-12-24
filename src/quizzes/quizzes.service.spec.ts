import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { QuizzesService } from './quizzes.service';
import { KHOA_SO_NGAY_TRE, POST_TEST_KIND } from './post-test';
import { readFileSync } from 'fs';
import { join } from 'path';

const PE_DA = JSON.parse(
  readFileSync(
    join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'),
    'utf8',
  ),
) as {
  lessons: Array<{
    lesson_code: string;
    content_json: { step_2?: { mcq?: unknown[] } };
  }>;
};

function peDa(code: string): unknown {
  const found = PE_DA.lessons.find((l) => l.lesson_code === code);
  if (!found) throw new Error(`không có bài ${code} trong bản dựng`);
  return found.content_json;
}

function mcqTrongBai(code: string): Array<{ question?: string }> {
  const found = PE_DA.lessons.find((l) => l.lesson_code === code);
  return (found?.content_json.step_2?.mcq ?? []) as Array<{
    question?: string;
  }>;
}

const HAU_KIEM = JSON.parse(
  readFileSync(join(__dirname, 'post-test-bank.json'), 'utf8'),
) as {
  course_id: string;
  held_back_from: number;
  lessons: Array<{
    lesson_code: string;
    source_ids: string[];
    questions: Array<{
      question: string;
      options: Array<{ text?: string; detail?: string; correct?: boolean }>;
      explanation?: string;
    }>;
  }>;
};

const SNAPSHOT = [
  { question: 'Q1', options: ['a', 'b'], correct: 0, explanation: 'vì a' },
  { question: 'Q2', options: ['x', 'y'], correct: 1 },
];

const PE_V3_MCQ = {
  question: 'File "a\\r\\nb\\r\\n" cho lines là gì?',
  options: [
    { text: '["a", "b"]', detail: 'rstrip bỏ cả \\r lẫn \\n.', correct: true },
    { text: '["a\\r", "b\\r"]', detail: 'CR cũng bị bỏ.', correct: false },
    {
      text: '["a", "", "b", ""]',
      detail: 'Mỗi dòng đọc một lần.',
      correct: false,
    },
  ],
  correct: 0,
  explanation: 'rstrip("\\r\\n") bỏ cả \\r lẫn \\n ở cuối.',
};

type SavedQuestion = {
  question: string;
  options: string[];
  correct: number | string;
  explanation?: string | null;
  lessonId?: number;
  courseId?: string;
};

type QuizCreateArg = {
  data: {
    userId: number;
    courseId: string;
    status: string;
    kind?: string;
    questionsJson: SavedQuestion[];
  };
};

type LessonFindManyArg = {
  where: { id: { in: number[] } };
};

type LessonProgressFindManyArg = {
  where: {
    userId?: number;
    courseId?: string;
    status?: string;
    completedAt?: { gte?: Date; lte?: Date };
  };
};

type AsyncMock<A extends unknown[] = unknown[]> = jest.Mock<
  Promise<unknown>,
  A
>;

const asyncMock = <A extends unknown[] = unknown[]>(): AsyncMock<A> =>
  jest.fn<Promise<unknown>, A>();

type PrismaMock = {
  lessonProgress: { findMany: AsyncMock<[LessonProgressFindManyArg]> };
  lesson: { findMany: AsyncMock<[LessonFindManyArg]> };
  quiz: {
    create: AsyncMock<[QuizCreateArg]>;
    findFirst: AsyncMock;
    findUnique: AsyncMock;
    update: AsyncMock;
    updateMany: AsyncMock;
  };
  reviewQuizResult: {
    findFirst: AsyncMock;
    findMany: AsyncMock;
    create: AsyncMock;
  };
  $transaction: AsyncMock<[(tx: PrismaMock) => Promise<unknown>]>;
};

describe('QuizzesService', () => {
  let service: QuizzesService;
  let prisma: PrismaMock;
  let soNgayTreCauHinh: unknown;

  beforeEach(async () => {
    soNgayTreCauHinh = 7;
    prisma = {
      lessonProgress: { findMany: asyncMock<[LessonProgressFindManyArg]>() },
      lesson: { findMany: asyncMock<[LessonFindManyArg]>() },
      quiz: {
        create: asyncMock<[QuizCreateArg]>(),
        findFirst: asyncMock().mockResolvedValue(null),
        findUnique: asyncMock(),
        update: asyncMock(),
        updateMany: asyncMock().mockResolvedValue({ count: 1 }),
      },
      reviewQuizResult: {
        findFirst: asyncMock(),
        findMany: asyncMock(),
        create: asyncMock(),
      },
      $transaction: jest.fn<
        Promise<unknown>,
        [(tx: PrismaMock) => Promise<unknown>]
      >((cb) => cb(prisma)),
    };

    const mod = await Test.createTestingModule({
      providers: [
        QuizzesService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string): unknown =>
              key === KHOA_SO_NGAY_TRE ? soNgayTreCauHinh : 'khoa-khac',
          },
        },
      ],
    }).compile();
    service = mod.get(QuizzesService);
  });

  describe('KHÔNG BAO GIỜ lộ đáp án ở mọi nhánh', () => {
    it('generateQuiz: response không chứa correct/explanation, nhưng DB có', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          contentJson: {
            step_2: { mcq: [...SNAPSHOT, ...SNAPSHOT, ...SNAPSHOT] },
          },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 9 });

      const res = await service.generateQuiz(1, 'c1');

      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('explanation');
      const saved = JSON.stringify(
        prisma.quiz.create.mock.calls[0][0].data.questionsJson,
      );
      expect(saved).toContain('correct');
    });

    it('câu hỏi PE v3 (correct ở cấp câu hỏi + cờ trong từng lựa chọn) không lộ gì', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'python',
          contentJson: {
            step_2: {
              mcq: [PE_V3_MCQ, PE_V3_MCQ, PE_V3_MCQ, PE_V3_MCQ, PE_V3_MCQ],
            },
          },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 9 });

      const res = await service.generateQuiz(1, 'python');

      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('detail');
      expect(serialized).not.toContain('explanation');
      expect(res.questions[0].options).toEqual([
        '["a", "b"]',
        '["a\\r", "b\\r"]',
        '["a", "", "b", ""]',
      ]);
      const saved = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(saved[0].correct).toBe(0);
    });

    it('getQuiz khi CHƯA nộp: vẫn giấu đáp án', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 1,
        status: 'generated',
        questionsJson: SNAPSHOT,
      });

      const res = await service.getQuiz(1, 9);
      expect(JSON.stringify(res)).not.toContain('correct');
      expect(res).toMatchObject({ ok: true, quiz_id: 9, status: 'generated' });
      const cauHoi = res.questions;
      if (!cauHoi) throw new Error('đề chưa nộp phải trả questions');
      expect(cauHoi[0]).toEqual({
        index: 0,
        question: SNAPSHOT[0].question,
        options: SNAPSHOT[0].options,
      });
    });

    it('getQuiz khi ĐÃ nộp: trả status + điểm, KHÔNG trả câu hỏi', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 1,
        status: 'submitted',
        questionsJson: SNAPSHOT,
      });
      prisma.reviewQuizResult.findFirst.mockResolvedValue({
        score: 1,
        total: SNAPSHOT.length,
        answersJson: [],
      });

      const res = await service.getQuiz(1, 9);
      expect(res).toMatchObject({
        status: 'submitted',
        score: 1,
        total: SNAPSHOT.length,
      });
      expect('questions' in res).toBe(false);
    });
  });

  describe('submitQuiz', () => {
    it('chấm theo SNAPSHOT trong DB, bỏ qua điểm client gửi', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 1,
        status: 'generated',
        questionsJson: SNAPSHOT,
      });

      const res = await service.submitQuiz(1, 9, [0, 0]);

      expect(res.score).toBe(1);
      expect(res.total).toBe(2);
      expect(prisma.reviewQuizResult.create).toHaveBeenCalled();
    });

    it('quiz của người khác -> 403', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 999,
        status: 'generated',
        questionsJson: SNAPSHOT,
      });
      await expect(service.submitQuiz(1, 9, [])).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('hai request song song cùng nộp -> request thua CAS nhận 409, không ghi kết quả', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 1,
        status: 'generated',
        questionsJson: SNAPSHOT,
      });
      prisma.quiz.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.submitQuiz(1, 9, [0, 1])).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.reviewQuizResult.create).not.toHaveBeenCalled();
    });

    it('đã nộp rồi -> 409, không ghi kết quả lần 2', async () => {
      prisma.quiz.findUnique.mockResolvedValue({
        id: 9,
        userId: 1,
        status: 'submitted',
        questionsJson: SNAPSHOT,
      });
      await expect(service.submitQuiz(1, 9, [])).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.reviewQuizResult.create).not.toHaveBeenCalled();
    });
  });

  describe('generateReviewQuiz (đề ôn tập có trọng số)', () => {
    const q = (n: string) => ({
      question: n,
      options: ['a', 'b'],
      correct: 0,
      explanation: 'vì a',
    });
    const mockPool = () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1 },
        { lessonId: 2 },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          contentJson: {
            step_2: {
              mcq: [q('L1a'), q('L1b'), q('L1c'), q('L1d'), q('L1e'), q('L1f')],
            },
          },
        },
        {
          id: 2,
          contentJson: {
            step_2: {
              mcq: [q('L2a'), q('L2b'), q('L2c'), q('L2d'), q('L2e'), q('L2f')],
            },
          },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 21 });
    };

    it('không lộ đáp án, cũng không lộ lessonId; snapshot DB vẫn đủ dữ liệu', async () => {
      mockPool();
      prisma.reviewQuizResult.findMany.mockResolvedValue([
        {
          answersJson: [
            { lesson_id: 1, is_correct: false },
            { lesson_id: 1, is_correct: false },
            { lesson_id: 2, is_correct: true },
            { lesson_id: 2, is_correct: true },
          ],
        },
      ]);

      const res = await service.generateReviewQuiz(1, 'c1');

      expect(res.ok).toBe(true);
      expect(res.quiz_id).toBe(21);
      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('explanation');
      expect(serialized).not.toContain('lessonId');
      expect(res.questions[0]).toEqual({
        index: 0,
        question: expect.any(String) as string,
        options: ['a', 'b'],
      });

      const saved = JSON.stringify(
        prisma.quiz.create.mock.calls[0][0].data.questionsJson,
      );
      expect(saved).toContain('correct');
      expect(saved).toContain('lessonId');
    });

    it('chưa có lịch sử làm bài -> không chia cho 0, vẫn ra đề bình thường', async () => {
      mockPool();
      prisma.reviewQuizResult.findMany.mockResolvedValue([]);

      const res = await service.generateReviewQuiz(1, 'c1');

      expect(res.ok).toBe(true);
      expect(res.questions).toHaveLength(10);
      expect(res.questions.every((x) => Number.isFinite(x.index))).toBe(true);
    });

    it('bỏ qua bản ghi cũ thiếu lesson_id thay vì tính nhầm', async () => {
      mockPool();
      prisma.reviewQuizResult.findMany.mockResolvedValue([
        { answersJson: [{ is_correct: false }, { is_correct: false }] },
        { answersJson: 'không phải mảng' },
        { answersJson: [{ lesson_id: 1, is_correct: false }] },
      ]);

      const res = await service.generateReviewQuiz(1, 'c1');
      expect(res.ok).toBe(true);
      expect(res.questions).toHaveLength(10);
    });

    it('nghiêng về bài hay sai (đo trên nhiều lần chạy)', async () => {
      let fromL1 = 0;
      let fromL2 = 0;
      for (let i = 0; i < 200; i++) {
        mockPool();
        prisma.reviewQuizResult.findMany.mockResolvedValue([
          {
            answersJson: [
              { lesson_id: 1, is_correct: false },
              { lesson_id: 2, is_correct: true },
            ],
          },
        ]);
        await service.generateReviewQuiz(1, 'c1');
        const saved =
          prisma.quiz.create.mock.calls.at(-1)![0].data.questionsJson;
        fromL1 += saved.filter((x) => x.lessonId === 1).length;
        fromL2 += saved.filter((x) => x.lessonId === 2).length;
      }
      expect(fromL1).toBeGreaterThan(fromL2);
    });
  });

  describe('generateDailyReviewQuiz (đề ôn hằng ngày, gộp mọi khoá)', () => {
    const q = (n: string) => ({
      question: n,
      options: ['a', 'b'],
      correct: 0,
      explanation: 'vì a',
    });
    const mockPool = () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1 },
        { lessonId: 2 },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'python',
          contentJson: {
            step_2: {
              mcq: [
                q('P1'),
                q('P2'),
                q('P3'),
                q('P4'),
                q('P5'),
                q('P6'),
                q('P7'),
                q('P8'),
              ],
            },
          },
        },
        {
          id: 2,
          courseId: 'cpp',
          contentJson: {
            step_2: { mcq: [q('C1'), q('C2'), q('C3'), q('C4')] },
          },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 31 });
    };

    it('chưa ôn hôm nay -> ra đề, trộn câu từ NHIỀU khoá', async () => {
      mockPool();
      prisma.reviewQuizResult.findFirst.mockResolvedValue({
        submittedAt: new Date(Date.now() - 2 * 86_400_000),
      });
      prisma.reviewQuizResult.findMany.mockResolvedValue([]);

      const res = await service.generateDailyReviewQuiz(1);

      expect(res.ok).toBe(true);
      expect(res.quiz_id).toBe(31);
      expect(res.questions).toHaveLength(10);

      const saved = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      const courses = new Set(saved.map((x) => x.courseId));
      expect(courses.size).toBeGreaterThan(1);

      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('courseId');
      expect(serialized).not.toContain('lessonId');
    });

    it('đề trộn khoá vẫn ghi vào khoá đóng góp nhiều câu nhất', async () => {
      mockPool();
      prisma.reviewQuizResult.findFirst.mockResolvedValue(null);
      prisma.reviewQuizResult.findMany.mockResolvedValue([]);

      await service.generateDailyReviewQuiz(1);

      expect(prisma.quiz.create.mock.calls[0][0].data.courseId).toBe('python');
    });

    it('đã nộp trong ngày hôm nay -> chặn, không tạo đề mới', async () => {
      mockPool();
      prisma.reviewQuizResult.findFirst.mockResolvedValue({
        submittedAt: new Date(),
      });

      await expect(service.generateDailyReviewQuiz(1)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('chưa từng ôn lần nào -> vẫn ra đề bình thường', async () => {
      mockPool();
      prisma.reviewQuizResult.findFirst.mockResolvedValue(null);
      prisma.reviewQuizResult.findMany.mockResolvedValue([]);

      const res = await service.generateDailyReviewQuiz(1);
      expect(res.ok).toBe(true);
      expect(res.questions).toHaveLength(10);
    });
  });

  describe('Bộ đếm + đề "bài học hôm nay"', () => {
    const q = (n: string) => ({
      question: n,
      options: ['a', 'b'],
      correct: 0,
      explanation: 'vì a',
    });
    const HOM_NAY = new Date();
    const HOM_KIA = new Date(Date.now() - 2 * 86_400_000);

    const mockToday = () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1, completedAt: HOM_NAY },
        { lessonId: 2, completedAt: HOM_NAY },
        { lessonId: 9, completedAt: HOM_KIA },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'python',
          title: 'Vòng lặp for',
          module: 'M1',
          course: { title: 'Python' },
          contentJson: { step_2: { mcq: [q('A1'), q('A2'), q('A3')] } },
        },
        {
          id: 2,
          courseId: 'cpp',
          title: 'Con trỏ',
          module: 'M1',
          course: { title: 'C/C++' },
          contentJson: { step_2: { mcq: [q('B1'), q('B2'), q('B3')] } },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 41 });
    };

    it('chỉ đếm bài hoàn thành HÔM NAY, bỏ bài hôm kia', async () => {
      mockToday();
      const res = await service.getTodayLessons(1);

      const ids = prisma.lesson.findMany.mock.calls[0][0].where.id.in;
      expect(ids.sort()).toEqual([1, 2]);

      expect(res.count).toBe(2);
      expect(res.questions_available).toBe(6);
      expect(res.can_quiz).toBe(true);
      expect(res.lessons.map((l) => l.title).sort()).toEqual([
        'Con trỏ',
        'Vòng lặp for',
      ]);
      expect(res.lessons[0].course_title).toBeTruthy();
      expect(res.lessons[0].question_count).toBe(3);
    });

    it('chưa học bài nào hôm nay -> đếm 0, không gọi tới bảng lessons', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 9, completedAt: HOM_KIA },
      ]);

      const res = await service.getTodayLessons(1);
      expect(res.count).toBe(0);
      expect(res.can_quiz).toBe(false);
      expect(prisma.lesson.findMany).not.toHaveBeenCalled();
    });

    it('sinh đề chỉ từ bài hôm nay, không lộ đáp án', async () => {
      mockToday();
      const res = await service.generateTodayQuiz(1);

      expect(res.ok).toBe(true);
      expect(res.quiz_id).toBe(41);
      expect(res.questions).toHaveLength(6);

      const saved = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(saved.every((x) => x.lessonId === 1 || x.lessonId === 2)).toBe(
        true,
      );

      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('lessonId');
    });

    it('hôm nay chưa học bài nào -> 400 với lời nhắc riêng', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([]);
      await expect(service.generateTodayQuiz(1)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('bài hôm nay có nhưng chưa đủ câu -> 400, không tạo đề', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1, completedAt: HOM_NAY },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'python',
          contentJson: { step_2: { mcq: [q('A1'), q('A2')] } },
        },
      ]);

      await expect(service.generateTodayQuiz(1)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });
  });

  describe('Đọc được câu hỏi dạng "correct nằm ở từng lựa chọn"', () => {
    const qOptLevel = (n: string, dungO: number) => ({
      question: n,
      options: ['A', 'B', 'C', 'D'].map((t, i) => ({
        id: t.toLowerCase(),
        text: t + ' — ' + n,
        correct: i === dungO,
        explanation: i === dungO ? 'vì đây đúng' : 'sai vì...',
      })),
    });

    it('quy đổi sang dạng chuẩn: options thành chuỗi, correct thành vị trí', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'db_design',
          contentJson: {
            step_2: {
              mcq: [
                qOptLevel('C1', 1),
                qOptLevel('C2', 0),
                qOptLevel('C3', 3),
                qOptLevel('C4', 2),
                qOptLevel('C5', 1),
              ],
            },
          },
        },
      ]);
      prisma.quiz.create.mockResolvedValue({ id: 55 });

      const res = await service.generateQuiz(1, 'db_design');
      expect(res.questions).toHaveLength(5);

      expect(res.questions[0].options.every((o) => typeof o === 'string')).toBe(
        true,
      );

      const saved = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      for (const q of saved) {
        expect(typeof q.correct).toBe('number');
        expect(q.options[q.correct]).toContain(q.question);
      }
      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain('correct');
      expect(serialized).not.toContain('explanation');
    });

    it('chấm điểm khớp: gửi vị trí lựa chọn đúng -> tính điểm', async () => {
      const snapshot = [
        { question: 'C1', options: ['A', 'B'], correct: 1, lessonId: 1 },
        { question: 'C2', options: ['A', 'B'], correct: 0, lessonId: 1 },
      ];
      prisma.quiz.findUnique.mockResolvedValue({
        id: 7,
        userId: 1,
        status: 'generated',
        questionsJson: snapshot,
      });

      const res = await service.submitQuiz(1, 7, [1, 1]);
      expect(res.score).toBe(1);
      expect(res.total).toBe(2);
    });

    it('câu không có lựa chọn nào đánh dấu đúng -> bỏ qua, không nhận bừa', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        {
          id: 1,
          courseId: 'db_design',
          contentJson: {
            step_2: {
              mcq: [
                { question: 'Hỏng', options: [{ text: 'A' }, { text: 'B' }] },
              ],
            },
          },
        },
      ]);

      await expect(service.generateQuiz(1, 'db_design')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('kho quiz đọc được câu trắc nghiệm của khoá 172 bài', () => {
    function dungPool(codes: string[]) {
      prisma.lessonProgress.findMany.mockResolvedValue(
        codes.map((_, i) => ({ lessonId: i + 1 })),
      );
      prisma.lesson.findMany.mockResolvedValue(
        codes.map((c, i) => ({
          id: i + 1,
          courseId: 'python_advanced',
          contentJson: peDa(c),
        })),
      );
    }

    it('bản dựng có đúng 3 câu mỗi bài và mỗi câu đúng MỘT đáp án', () => {
      const coMcq = PE_DA.lessons.filter(
        (l) => (l.content_json.step_2?.mcq ?? []).length,
      );
      expect(coMcq.length).toBe(PE_DA.lessons.length);
      for (const l of coMcq) {
        const mcq = l.content_json.step_2!.mcq as Array<{
          question?: string;
          options?: Array<{ text?: string; correct?: boolean }>;
        }>;
        expect(mcq.length).toBe(3);
        for (const q of mcq) {
          expect(typeof q.question).toBe('string');
          expect(q.question!.length).toBeGreaterThan(0);
          expect((q.options ?? []).length).toBeGreaterThanOrEqual(2);
          expect(
            (q.options ?? []).filter((o) => o.correct === true).length,
          ).toBe(1);
        }
      }
    });

    it('MỘT bài đã xong là đủ 3 câu, nhưng chưa đủ MIN_POOL=5', async () => {
      dungPool(['PY01']);
      await expect(service.generateQuiz(1, 'python_advanced')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('HAI bài đã xong -> ra đề, và đáp án KHÔNG đi ra client', async () => {
      dungPool(['PY01', 'PY02']);
      prisma.quiz.create.mockResolvedValue({ id: 7 });
      const res = (await service.generateQuiz(1, 'python_advanced')) as {
        questions: Array<Record<string, unknown>>;
      };

      expect(res.questions.length).toBeGreaterThanOrEqual(5);
      for (const q of res.questions) {
        expect(q).not.toHaveProperty('correct');
        expect(q).not.toHaveProperty('explanation');
        for (const o of q.options as unknown[]) expect(typeof o).toBe('string');
      }

      const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(luu.length).toBe(res.questions.length);
      for (const q of luu) {
        expect(typeof q.correct).not.toBe('undefined');
        expect(typeof q.question).toBe('string');
      }
    });

    it('`correct` trong snapshot là VỊ TRÍ, trỏ đúng lựa chọn mang cờ', async () => {
      dungPool(['PY01', 'PY02']);
      prisma.quiz.create.mockResolvedValue({ id: 7 });
      await service.generateQuiz(1, 'python_advanced');

      const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      const nguon = [
        ...(peDa('PY01') as { step_2: { mcq: unknown[] } }).step_2.mcq,
        ...(peDa('PY02') as { step_2: { mcq: unknown[] } }).step_2.mcq,
      ] as Array<{
        question: string;
        options: Array<{ text: string; correct?: boolean }>;
      }>;

      for (const q of luu) {
        const goc = nguon.find((n) => n.question === q.question);
        expect(goc).toBeDefined();
        const viTri = goc!.options.findIndex((o) => o.correct === true);
        expect(q.correct).toBe(viTri);
        expect(q.options[q.correct as number]).toBe(goc!.options[viTri].text);
      }
    });

    it('đề KHÔNG lấy hai câu cùng một bài khi còn bài khác — ca bắt lỗi', async () => {
      const codes = [
        'PY01',
        'PY02',
        'PY03',
        'PY04',
        'PY05',
        'PY06',
        'PY07',
        'PY08',
        'PY09',
        'PY10',
        'PY11',
        'PY12',
      ];
      dungPool(codes);
      prisma.quiz.create.mockResolvedValue({ id: 7 });

      for (let lan = 0; lan < 40; lan += 1) {
        prisma.quiz.create.mockClear();
        await service.generateQuiz(1, 'python_advanced');
        const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
        const bai = luu.map((q) => q.lessonId);
        expect(new Set(bai).size).toBe(bai.length);
      }
    });

    it('nhưng vẫn RA ĐỀ khi số bài ÍT HƠN số câu mỗi đề', async () => {
      dungPool(['PY01', 'PY02']);
      prisma.quiz.create.mockResolvedValue({ id: 7 });
      await service.generateQuiz(1, 'python_advanced');
      const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(luu.length).toBeGreaterThanOrEqual(5);
      expect(new Set(luu.map((q) => q.lessonId)).size).toBe(2);
    });
  });

  describe('getCourseQuizStatus (cổng của đề ôn)', () => {
    it('chưa học bài nào -> trả 200 kèm số 0, KHÔNG ném', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([]);
      const res = await service.getCourseQuizStatus(1, 'python_advanced');
      expect(res).toEqual({
        ok: true,
        lessons_completed: 0,
        lessons_counted: 0,
        questions_available: 0,
        min_questions: 5,
        can_quiz: false,
      });
      expect(prisma.lesson.findMany).not.toHaveBeenCalled();
    });

    it('MỘT bài pe-da -> 3 câu / 1 bài, chưa mở (đây là ca "5 câu = 2 bài")', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
      ]);
      const res = await service.getCourseQuizStatus(1, 'python_advanced');
      expect(res).toMatchObject({
        lessons_completed: 1,
        lessons_counted: 1,
        questions_available: 3,
        min_questions: 5,
        can_quiz: false,
      });
      await expect(service.generateQuiz(1, 'python_advanced')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('HAI bài pe-da -> 6 câu / 2 bài, can_quiz = true và đề ra được thật', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1 },
        { lessonId: 2 },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
        { id: 2, courseId: 'python_advanced', contentJson: peDa('PY02') },
      ]);
      const res = await service.getCourseQuizStatus(1, 'python_advanced');
      expect(res).toMatchObject({
        lessons_counted: 2,
        questions_available: 6,
        can_quiz: true,
      });

      prisma.quiz.create.mockResolvedValue({ id: 7 });
      await expect(
        service.generateQuiz(1, 'python_advanced'),
      ).resolves.toMatchObject({ ok: true });
    });

    it('lessons_counted đếm bài THỰC SỰ góp câu, không phải bài đã xong', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1 },
        { lessonId: 2 },
      ]);
      prisma.lesson.findMany.mockResolvedValue([
        { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
        { id: 2, courseId: 'python_advanced', contentJson: { step_1: {} } },
      ]);
      const res = await service.getCourseQuizStatus(1, 'python_advanced');
      expect(res).toMatchObject({
        lessons_completed: 2,
        lessons_counted: 1,
        questions_available: 3,
      });
    });

    it('chỉ hỏi bài ĐÃ HOÀN THÀNH, trong ĐÚNG khoá này', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
      ]);
      await service.getCourseQuizStatus(42, 'python_advanced');
      expect(
        prisma.lessonProgress.findMany.mock.calls[0][0].where,
      ).toMatchObject({
        userId: 42,
        courseId: 'python_advanced',
        status: 'completed',
      });
    });

    it('KHÔNG lộ một câu hỏi nào — route này chỉ trả SỐ', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue([{ lessonId: 1 }]);
      prisma.lesson.findMany.mockResolvedValue([
        { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
      ]);
      const res = await service.getCourseQuizStatus(1, 'python_advanced');
      const chu = JSON.stringify(res);
      expect(res).not.toHaveProperty('questions');
      expect(chu).not.toContain('correct');
      expect(chu).not.toContain(mcqTrongBai('PY01')[0].question);
    });
  });

  describe('Bài hậu kiểm CÓ TRỄ', () => {
    const NGAY = 86_400_000;

    function dungTienDo(bai: Array<{ code: string; ngayTruoc: number }>) {
      const hang = bai.map((b, i) => ({
        id: i + 1,
        courseId: 'python_advanced',
        lessonCode: b.code,
      }));
      prisma.lessonProgress.findMany.mockResolvedValue(
        bai.map((b, i) => ({
          lessonId: i + 1,
          completedAt: new Date(Date.now() - b.ngayTruoc * NGAY),
        })),
      );
      prisma.lesson.findMany.mockImplementation((args) => {
        const duoc = new Set(args.where.id.in);
        return Promise.resolve(hang.filter((h) => duoc.has(h.id)));
      });
      prisma.quiz.create.mockResolvedValue({ id: 77 });
      return hang;
    }

    const DU_TRE = ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
      code,
      ngayTruoc: 10,
    }));

    it('516 câu hậu kiểm, và KHÔNG câu nào trùng câu đang phát trong bài', () => {
      expect(HAU_KIEM.course_id).toBe('python_advanced');
      expect(HAU_KIEM.lessons.length).toBe(172);
      const tongCau = HAU_KIEM.lessons.reduce(
        (n, m) => n + m.questions.length,
        0,
      );
      expect(tongCau).toBe(516);

      let soSanh = 0;
      for (const muc of HAU_KIEM.lessons) {
        const trongBai = mcqTrongBai(muc.lesson_code);
        expect(trongBai.length).toBe(3);
        const daThay = new Set(trongBai.map((q) => q.question));
        for (const q of muc.questions) {
          expect(daThay.has(q.question)).toBe(false);
          soSanh += 1;
        }
      }
      expect(soSanh).toBe(516);
    });

    it('mỗi câu hậu kiểm đúng MỘT đáp án, và đề bài TỰ ĐỦ (có code khi cần)', () => {
      const noiToiCode = /[Dd]oạn code|lệnh print cuối|code dưới đây|dưới đây/;
      let coCode = 0;
      for (const muc of HAU_KIEM.lessons) {
        expect(muc.questions.length).toBeGreaterThan(0);
        for (const q of muc.questions) {
          expect(q.options.filter((o) => o.correct === true).length).toBe(1);
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          if (noiToiCode.test(q.question)) {
            expect(q.question).toContain('\n');
            coCode += 1;
          }
        }
      }
      expect(coCode).toBeGreaterThan(200);
    });

    it('bài học HÔM QUA chưa được hỏi -> 400, không tạo đề', async () => {
      dungTienDo(
        ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
          code,
          ngayTruoc: 1,
        })),
      );
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('đúng mốc 7 ngày là ranh giới: 6 ngày chặn, 8 ngày cho qua', async () => {
      dungTienDo(
        ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
          code,
          ngayTruoc: 6,
        })),
      );
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(BadRequestException);

      dungTienDo(
        ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
          code,
          ngayTruoc: 8,
        })),
      );
      const res = await service.generatePostTest(1, 'python_advanced');
      expect(res.questions.length).toBeGreaterThanOrEqual(5);
    });

    it('CHỈ bài đã đủ trễ được hỏi, bài vừa học xong thì không', async () => {
      dungTienDo([
        { code: 'PY01', ngayTruoc: 30 },
        { code: 'PY02', ngayTruoc: 30 },
        { code: 'PY03', ngayTruoc: 30 },
        { code: 'PY04', ngayTruoc: 0 },
        { code: 'PY05', ngayTruoc: 0 },
        { code: 'PY06', ngayTruoc: 0 },
      ]);
      await service.generatePostTest(1, 'python_advanced');
      const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(new Set(luu.map((q) => q.lessonId))).toEqual(new Set([1, 2, 3]));
    });

    it('biến môi trường rác KHÔNG làm cổng trễ về 0 ngày', async () => {
      soNgayTreCauHinh = 'bảy';
      dungTienDo(
        ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
          code,
          ngayTruoc: 2,
        })),
      );
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('POSTTEST_DELAY_DAYS=0 tắt được cổng (phải GÕ RA mới có)', async () => {
      soNgayTreCauHinh = 0;
      dungTienDo(
        ['PY01', 'PY02', 'PY03', 'PY04', 'PY05'].map((code) => ({
          code,
          ngayTruoc: 0,
        })),
      );
      const res = await service.generatePostTest(1, 'python_advanced');
      expect(res.questions.length).toBeGreaterThanOrEqual(5);
    });

    it('CHỈ hỏi bài ĐÃ HOÀN THÀNH, và chỉ trong khoá này', async () => {
      dungTienDo(DU_TRE);
      await service.generatePostTest(1, 'python_advanced');
      const where = prisma.lessonProgress.findMany.mock.calls[0][0].where;
      expect(where.status).toBe('completed');
      expect(where.courseId).toBe('python_advanced');
      expect(where.userId).toBe(1);
    });

    it('chưa hoàn thành bài nào -> 400 với lời nhắc riêng', async () => {
      dungTienDo([]);
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(/hoàn thành ít nhất một bài học/);
    });

    it('response KHÔNG chứa đáp án, snapshot DB thì CÒN để chấm ở server', async () => {
      dungTienDo(DU_TRE);
      const res = await service.generatePostTest(1, 'python_advanced');

      const raNgoai = JSON.stringify(res);
      expect(raNgoai).not.toContain('correct');
      expect(raNgoai).not.toContain('explanation');
      expect(raNgoai).not.toContain('detail');
      expect(raNgoai).not.toContain('practice-1-v');

      const luu = prisma.quiz.create.mock.calls[0][0].data.questionsJson;
      expect(typeof luu[0].correct).toBe('number');
      expect(JSON.stringify(luu)).toContain('correct');
    });

    it('getPostTestStatus không trả một đề bài nào', async () => {
      dungTienDo(DU_TRE);
      const res = await service.getPostTestStatus(1, 'python_advanced');
      expect(res.state).toBe('ready');
      const raNgoai = JSON.stringify(res);
      for (const q of HAU_KIEM.lessons[0].questions) {
        expect(raNgoai).not.toContain(q.question.slice(0, 20));
      }
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('đã phát đề rồi -> 409, không phát đề thứ hai', async () => {
      dungTienDo(DU_TRE);
      prisma.quiz.findFirst.mockResolvedValue({ id: 5, status: 'generated' });
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(ConflictException);
      expect(prisma.quiz.create).not.toHaveBeenCalled();
    });

    it('bấm đúp: P2002 từ unique index một-phần -> 409 chứ không phải 500', async () => {
      dungTienDo(DU_TRE);
      prisma.quiz.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('trùng', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      await expect(
        service.generatePostTest(1, 'python_advanced'),
      ).rejects.toThrow(ConflictException);
    });

    it('đã phát nhưng CHƯA nộp -> status "issued", không phải "ready"', async () => {
      dungTienDo(DU_TRE);
      prisma.quiz.findFirst.mockResolvedValue({ id: 5, status: 'generated' });
      const res = await service.getPostTestStatus(1, 'python_advanced');
      expect(res.state).toBe('issued');
      expect(res.quiz_id).toBe(5);
    });

    it('đã nộp -> status "done" kèm điểm, không mời làm lại', async () => {
      dungTienDo(DU_TRE);
      prisma.quiz.findFirst.mockResolvedValue({ id: 5, status: 'submitted' });
      prisma.reviewQuizResult.findFirst.mockResolvedValue({
        score: 7,
        total: 10,
        submittedAt: new Date('2026-11-05T00:00:00Z'),
      });
      const res = await service.getPostTestStatus(1, 'python_advanced');
      expect(res.state).toBe('done');
      expect(res.score).toBe(7);
      expect(res.total).toBe(10);
    });

    it('ghi kind="post_test"; đề ôn tập thường vẫn để kind NULL', async () => {
      dungTienDo(DU_TRE);
      await service.generatePostTest(1, 'python_advanced');
      expect(prisma.quiz.create.mock.calls[0][0].data.kind).toBe(
        POST_TEST_KIND,
      );

      prisma.quiz.create.mockClear();
      prisma.lessonProgress.findMany.mockResolvedValue([
        { lessonId: 1 },
        { lessonId: 2 },
      ]);
      prisma.lesson.findMany.mockImplementation(() =>
        Promise.resolve([
          { id: 1, courseId: 'python_advanced', contentJson: peDa('PY01') },
          { id: 2, courseId: 'python_advanced', contentJson: peDa('PY02') },
        ]),
      );
      await service.generateQuiz(1, 'python_advanced');
      expect(prisma.quiz.create.mock.calls[0][0].data.kind).toBeUndefined();
    });

    it('không lấy hai câu cùng một bài khi còn bài khác', async () => {
      const ma = [
        'PY01',
        'PY02',
        'PY03',
        'PY04',
        'PY05',
        'PY06',
        'PY07',
        'PY08',
        'PY09',
        'PY10',
        'PY11',
        'PY12',
      ];
      dungTienDo(ma.map((code) => ({ code, ngayTruoc: 10 })));
      for (let lan = 0; lan < 30; lan += 1) {
        prisma.quiz.create.mockClear();
        await service.generatePostTest(1, 'python_advanced');
        const bai = prisma.quiz.create.mock.calls[0][0].data.questionsJson.map(
          (q) => q.lessonId,
        );
        expect(new Set(bai).size).toBe(bai.length);
      }
    });

    it('bài tự tạo lúc hoàn thành (lesson_code NULL) không làm vỡ pool', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue(
        [1, 2, 3, 4].map((id) => ({
          lessonId: id,
          completedAt: new Date(Date.now() - 10 * NGAY),
        })),
      );
      prisma.lesson.findMany.mockImplementation(() =>
        Promise.resolve([
          { id: 1, courseId: 'python_advanced', lessonCode: 'PY01' },
          { id: 2, courseId: 'python_advanced', lessonCode: null },
          { id: 3, courseId: 'python_advanced', lessonCode: 'PY02' },
          { id: 4, courseId: 'python_advanced', lessonCode: 'PY03' },
        ]),
      );
      prisma.quiz.create.mockResolvedValue({ id: 77 });
      const res = await service.generatePostTest(1, 'python_advanced');
      expect(res.questions.length).toBeGreaterThanOrEqual(5);
    });

    it('khoá KHÁC không có kho hậu kiểm -> 400, không phải 500', async () => {
      prisma.lessonProgress.findMany.mockResolvedValue(
        [1, 2].map((id) => ({
          lessonId: id,
          completedAt: new Date(Date.now() - 10 * NGAY),
        })),
      );
      prisma.lesson.findMany.mockImplementation(() =>
        Promise.resolve([
          { id: 1, courseId: 'python', lessonCode: 'PY01' },
          { id: 2, courseId: 'python', lessonCode: 'PY02' },
        ]),
      );
      await expect(service.generatePostTest(1, 'python')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('nộp đề hậu kiểm chấm ở server và lần nộp thứ hai nhận 409', async () => {
      dungTienDo(DU_TRE);
      await service.generatePostTest(1, 'python_advanced');
      const snapshot = prisma.quiz.create.mock.calls[0][0].data.questionsJson;

      prisma.quiz.findUnique.mockResolvedValue({
        id: 77,
        userId: 1,
        status: 'generated',
        questionsJson: snapshot,
      });
      const dung = snapshot.map((q) => q.correct);
      const kq = await service.submitQuiz(1, 77, dung);
      expect(kq.score).toBe(snapshot.length);

      prisma.quiz.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.submitQuiz(1, 77, dung)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  it('getQuiz của người khác -> 404 (không tiết lộ quiz tồn tại)', async () => {
    prisma.quiz.findUnique.mockResolvedValue({
      id: 9,
      userId: 999,
      status: 'generated',
      questionsJson: SNAPSHOT,
    });
    await expect(service.getQuiz(1, 9)).rejects.toThrow(NotFoundException);
  });
});
