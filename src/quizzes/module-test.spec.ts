import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  SO_CAU_DE,
  SO_CAU_TOI_THIEU,
  cacPhanCua,
  diemDat,
  laDat,
  nhanKiemTraPhan,
  phanCua,
  phanTuNhan,
} from './module-test';
import { khoCupCua, khoHauKiemCua, khoKiemTraPhanCua } from './post-test';
import { QuizzesService } from './quizzes.service';

/**
 * BÀI KIỂM TRA CUỐI PHẦN — ca test.
 *
 * Hai điều quyết định giá trị của nó, và cả hai đều có ca "xoá cơ chế là đỏ":
 *  1. "Đã vững" CHỈ đến từ lượt nộp đã chấm ở máy chủ, đúng ngưỡng 4/5 — không có đường nào ghi trực tiếp.
 *  2. Câu của bài kiểm tra KHÔNG BAO GIỜ nằm trong pool hậu kiểm có trễ (hậu kiểm là phép đo; câu đã hiện đáp án
 *     sau mỗi lần làm lại thì không còn là câu "chưa từng thấy").
 */
const KHO = JSON.parse(
  readFileSync(join(__dirname, 'post-test-bank.json'), 'utf8'),
) as {
  lessons: Array<{
    lesson_code: string;
    questions: Array<{ question: string }>;
  }>;
};
const UNITS = JSON.parse(
  readFileSync(join(__dirname, 'module-test-units.json'), 'utf8'),
) as {
  units: Array<{ id: string; codes: string[] }>;
};

type Luu = {
  kind: string;
  courseId: string;
  questionsJson: Array<{
    lessonId: number;
    correct: unknown;
    question: string;
  }>;
};
const taoMock = () =>
  jest
    .fn<Promise<{ id: number }>, [{ data: Luu }]>()
    .mockResolvedValue({ id: 321 });

type Rows = Array<{
  kind: string;
  createdAt?: Date;
  reviewQuizResults: Array<{
    score: number;
    total: number;
    submittedAt?: Date;
  }>;
}>;

const LUC = new Date('2026-12-01T08:00:00+07:00');
/** DB thật luôn có hai mốc giờ; ca nào không nói về ngày thì dùng chung một mốc. */
const coGio = (rows: Rows) =>
  rows.map((r) => ({
    ...r,
    createdAt: r.createdAt ?? LUC,
    reviewQuizResults: r.reviewQuizResults.map((k) => ({
      ...k,
      submittedAt: k.submittedAt ?? LUC,
    })),
  }));

function dung(rows: Rows = []) {
  const prisma = {
    quiz: {
      findMany: jest
        .fn<Promise<Rows>, [Record<string, unknown>]>()
        .mockResolvedValue(coGio(rows)),
      create: taoMock(),
    },
    lesson: {
      findMany: jest
        .fn()
        .mockImplementation((a: { where: { lessonCode: { in: string[] } } }) =>
          Promise.resolve(
            a.where.lessonCode.in.map((code, i) => ({
              id: 1000 + i,
              courseId: 'python_advanced',
              lessonCode: code,
            })),
          ),
        ),
    },
  };
  const service = new QuizzesService(
    prisma as unknown as PrismaService,
    { get: () => 7 } as unknown as ConfigService,
  );
  return { prisma, service };
}

describe('luật đạt', () => {
  it('10 câu đạt từ 8; đề ngắn tính theo 4/5, và đề dưới ngưỡng tối thiểu không bao giờ đạt', () => {
    expect(diemDat(10)).toBe(8);
    expect(laDat(8, 10)).toBe(true);
    expect(laDat(7, 10)).toBe(false);
    expect(diemDat(7)).toBe(6);
    expect(diemDat(5)).toBe(4);
    expect(laDat(4, 5)).toBe(true);
    expect(laDat(3, 5)).toBe(false);
    // 0/0 và 4/4 chỉ có 4 câu: một đề bị cắt cụt không được cho "đã vững"
    expect(laDat(0, 0)).toBe(false);
    expect(laDat(4, 4)).toBe(false);
  });

  it('nhãn kind và id phần quay vòng đúng, kind lạ không phải đề kiểm tra phần', () => {
    expect(phanTuNhan(nhanKiemTraPhan('py-numpy'))).toBe('py-numpy');
    expect(phanTuNhan('post_test')).toBeNull();
    expect(phanTuNhan(null)).toBeNull();
    expect(phanTuNhan(undefined)).toBeNull();
  });
});

describe('danh sách phần', () => {
  it('chỉ khoá Python có phần; khoá khác trả rỗng, không ném', () => {
    expect(cacPhanCua('python_advanced').length).toBe(UNITS.units.length);
    expect(cacPhanCua('database')).toEqual([]);
    expect(phanCua('python_advanced', 'py-nen')?.codes[0]).toBe('PY01');
    expect(phanCua('python_advanced', 'khong-co')).toBeNull();
    expect(phanCua('database', 'py-nen')).toBeNull();
  });

  it('kho chia đúng: kiểm tra phần 1 câu, hậu kiểm 2 câu mỗi bài, và cả khoá KHÔNG có câu nào chung giữa ba việc', () => {
    const [phan, cup, hau] = [khoKiemTraPhanCua, khoCupCua, khoHauKiemCua].map(
      (f) => f('python_advanced'),
    );
    // Tkinter chưa có câu nhiều bản nên đề lên vàng mượn một câu của hậu kiểm.
    const muon = new Set(phanCua('python_advanced', 'py-tkinter')!.codes);
    const thay = new Set<string>();
    let tong = 0;
    for (const m of KHO.lessons) {
      const ma = m.lesson_code;
      expect(phan.get(ma)).toHaveLength(1);
      expect(hau.get(ma)).toHaveLength(muon.has(ma) ? 1 : 2);
      for (const kho of [phan, cup, hau]) {
        for (const q of (kho.get(ma) ?? []) as Array<{ question: string }>) {
          thay.add(q.question);
          tong += 1;
        }
      }
    }
    // So trên CẢ KHOÁ, không chỉ trong một bài: hai bài khác nhau cũng không được hỏi cùng một câu.
    expect(thay.size).toBe(tong);
    expect(khoKiemTraPhanCua('database').size).toBe(0);
    expect(khoCupCua('database').size).toBe(0);
  });
});

describe('getModuleTests', () => {
  it('khoá không có kho: units rỗng và KHÔNG chạm DB', async () => {
    const { prisma, service } = dung();
    expect(await service.getModuleTests(1, 'database')).toEqual({
      ok: true,
      units: [],
    });
    expect(prisma.quiz.findMany).not.toHaveBeenCalled();
  });

  it('chưa nộp đề nào: chưa vững, 0 lượt; phần không có câu thì can_take = false', async () => {
    const { service } = dung();
    const r = await service.getModuleTests(1, 'python_advanced');
    const nen = r.units.find(
      (u) => (u as { unit: string }).unit === 'py-nen',
    ) as Record<string, unknown>;
    expect(nen).toMatchObject({
      mastered: false,
      attempts: 0,
      best_score: null,
      can_take: true,
      question_count: SO_CAU_DE,
      pass_mark: 8,
    });
    const th = r.units.find(
      (u) => (u as { unit: string }).unit === 'py-thuc-hanh',
    ) as Record<string, unknown>;
    expect(th).toMatchObject({ can_take: false, question_count: 0 });
  });

  it('"đã vững" đọc từ lượt nộp: 7/10 chưa, 8/10 rồi; lần sau trượt không làm mất; đề của phần khác không lẫn', async () => {
    const { prisma, service } = dung([
      {
        kind: nhanKiemTraPhan('py-nen'),
        reviewQuizResults: [{ score: 7, total: 10 }],
      },
      {
        kind: nhanKiemTraPhan('py-numpy'),
        reviewQuizResults: [{ score: 8, total: 10 }],
      },
      {
        kind: nhanKiemTraPhan('py-numpy'),
        reviewQuizResults: [{ score: 3, total: 10 }],
      },
      { kind: 'post_test', reviewQuizResults: [{ score: 10, total: 10 }] },
    ]);
    const r = await service.getModuleTests(1, 'python_advanced');
    const u = (id: string) =>
      r.units.find((x) => (x as { unit: string }).unit === id) as Record<
        string,
        unknown
      >;
    expect(u('py-nen')).toMatchObject({
      mastered: false,
      attempts: 1,
      best_score: 7,
      best_total: 10,
    });
    expect(u('py-numpy')).toMatchObject({
      mastered: true,
      attempts: 2,
      best_score: 8,
      best_total: 10,
    });
    expect(u('py-pandas')).toMatchObject({ mastered: false, attempts: 0 });
    // chỉ đề ĐÃ NỘP và đúng tiền tố mới được xét: bộ lọc nằm ở truy vấn
    expect(prisma.quiz.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        userId: 1,
        courseId: 'python_advanced',
        status: 'submitted',
        OR: [
          { kind: { startsWith: 'module_test:' } },
          { kind: { startsWith: 'cup_check:' } },
        ],
      },
    });
  });
});

describe('generateModuleTest', () => {
  it('phần không có -> 404; khoá khác -> 404', async () => {
    const { service } = dung();
    await expect(
      service.generateModuleTest(1, 'python_advanced', 'khong-co'),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.generateModuleTest(1, 'database', 'py-nen'),
    ).rejects.toThrow(NotFoundException);
  });

  it('phần không có câu (M11) -> 400, không phát đề rỗng', async () => {
    const { prisma, service } = dung();
    await expect(
      service.generateModuleTest(1, 'python_advanced', 'py-thuc-hanh'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.quiz.create).not.toHaveBeenCalled();
  });

  it('phát 10 câu, mỗi bài một câu, không lộ đáp án, ghi kind đúng — KHÔNG đòi đã học bài nào', async () => {
    const { prisma, service } = dung();
    const r = await service.generateModuleTest(1, 'python_advanced', 'py-nen');
    expect(r.unit).toBe('py-nen');
    expect(r.pass_mark).toBe(8);
    expect(r.questions).toHaveLength(SO_CAU_DE);
    for (const q of r.questions)
      expect(Object.keys(q).sort()).toEqual(['index', 'options', 'question']);
    const luu = prisma.quiz.create.mock.calls[0][0].data;
    expect(luu.kind).toBe(nhanKiemTraPhan('py-nen'));
    expect(luu.courseId).toBe('python_advanced');
    // snapshot giữ đáp án để chấm ở máy chủ, và mỗi bài góp tối đa một câu
    expect(luu.questionsJson.every((q) => q.correct !== undefined)).toBe(true);
    expect(new Set(luu.questionsJson.map((q) => q.lessonId)).size).toBe(
      SO_CAU_DE,
    );
    // không có truy vấn nào về tiến độ học: người chưa học cũng làm được (bài kiểm tra đầu vào)
    expect(Object.keys(prisma)).toEqual(['quiz', 'lesson']);
  });

  it('câu trong đề chỉ lấy từ phần của nó và chỉ từ câu DÀNH CHO kiểm tra phần (không phải câu hậu kiểm)', async () => {
    const { prisma, service } = dung();
    await service.generateModuleTest(1, 'python_advanced', 'py-numpy');
    const dungCho = new Set(
      (phanCua('python_advanced', 'py-numpy')?.codes ?? []).flatMap((c) =>
        (khoKiemTraPhanCua('python_advanced').get(c) ?? []).map(
          (q) => (q as { question: string }).question,
        ),
      ),
    );
    const hau = new Set(
      [...khoHauKiemCua('python_advanced').values()]
        .flat()
        .map((q) => (q as { question: string }).question),
    );
    const luu = prisma.quiz.create.mock.calls[0][0].data;
    for (const q of luu.questionsJson) {
      expect(dungCho.has(q.question)).toBe(true);
      expect(hau.has(q.question)).toBe(false);
    }
  });

  it('phần nhỏ hơn 10 bài thì đề ngắn hơn nhưng vẫn ≥ ngưỡng, và ngưỡng đạt tính theo cỡ đề thật', async () => {
    const { service } = dung();
    // dựng một DB thiếu bài: chỉ 6 trong số các bài của py-nen có hàng trong `lessons`
    const prisma = {
      quiz: {
        findMany: jest.fn(),
        create: taoMock(),
      },
      lesson: {
        findMany: jest.fn().mockResolvedValue(
          (phanCua('python_advanced', 'py-nen')?.codes ?? [])
            .slice(0, 6)
            .map((code, i) => ({
              id: i + 1,
              courseId: 'python_advanced',
              lessonCode: code,
            })),
        ),
      },
    };
    const s2 = new QuizzesService(
      prisma as unknown as PrismaService,
      { get: () => 7 } as unknown as ConfigService,
    );
    const r = await s2.generateModuleTest(1, 'python_advanced', 'py-nen');
    expect(r.questions).toHaveLength(6);
    expect(r.pass_mark).toBe(5);
    void service;
  });

  it('DB chỉ có 4 bài của phần -> 400 (dưới SO_CAU_TOI_THIEU)', async () => {
    const prisma = {
      quiz: { findMany: jest.fn(), create: taoMock() },
      lesson: {
        findMany: jest.fn().mockResolvedValue(
          (phanCua('python_advanced', 'py-nen')?.codes ?? [])
            .slice(0, SO_CAU_TOI_THIEU - 1)
            .map((code, i) => ({
              id: i + 1,
              courseId: 'python_advanced',
              lessonCode: code,
            })),
        ),
      },
    };
    const s = new QuizzesService(
      prisma as unknown as PrismaService,
      { get: () => 7 } as unknown as ConfigService,
    );
    await expect(
      s.generateModuleTest(1, 'python_advanced', 'py-nen'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.quiz.create).not.toHaveBeenCalled();
  });
});
