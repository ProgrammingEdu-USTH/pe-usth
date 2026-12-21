import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { KHOA_HOC_THU, SO_BAI_HOC_THU } from 'src/common/hoc-thu';
import { HocThuController } from './hoc-thu.controller';
import { LessonsService } from './lessons.service';

// Học thử CÔNG KHAI cho khách (21/12/2026): đọc bài 1..SO_BAI_HOC_THU của KHOA_HOC_THU, không ghi gì, không biết ai
// gọi. Ca then chốt là "không chạm DB ngoài MỘT truy vấn đọc lesson" — Prisma giả ở đây ném nếu có bất cứ phép nào
// khác (enrollment, lessonProgress, learningEvent, user) hoặc bất cứ phép GHI nào.

const bai = (n: number, contentJson: unknown = { step_1: { n } }) => ({
  id: 100 + n,
  title: `Bài ${n}`,
  subtitle: null,
  module: 'M1',
  sortOrder: n,
  xpReward: 10,
  contentJson,
});

function dung(
  rows: Array<ReturnType<typeof bai>> = [bai(1), bai(2), bai(3), bai(4)],
) {
  const findFirst = jest.fn(
    ({ where }: { where: { courseId: string; sortOrder: number } }) =>
      Promise.resolve(
        rows.find(
          (r) =>
            where.courseId === KHOA_HOC_THU && r.sortOrder === where.sortOrder,
        ) ?? null,
      ),
  );
  const ghi = jest.fn(() => {
    throw new Error('khách không được ghi DB');
  });
  const prisma = new Proxy(
    {
      lesson: {
        findFirst,
        create: ghi,
        update: ghi,
        upsert: ghi,
        delete: ghi,
        createMany: ghi,
        updateMany: ghi,
        deleteMany: ghi,
      },
      $transaction: ghi,
      $executeRaw: ghi,
      $queryRaw: ghi,
    },
    {
      get(t, prop) {
        if (!(prop in t)) throw new Error(`chạm vào prisma.${String(prop)}`);
        return t[prop as keyof typeof t];
      },
    },
  );
  const service = new LessonsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, controller: new HocThuController(service), findFirst, ghi };
}

describe('học thử cho khách — GET /api/hoc-thu/lessons/:n/content', () => {
  it('hằng số: khoá python_advanced, 3 bài đầu', () => {
    expect(KHOA_HOC_THU).toBe('python_advanced');
    expect(SO_BAI_HOC_THU).toBe(3);
  });

  it('bài 1 và bài 3 trả đúng khuôn của route nội dung: { ok, lesson, completed:false }', async () => {
    const { controller } = dung();
    for (const n of [1, SO_BAI_HOC_THU]) {
      const kq = await controller.content(n);
      expect(kq).toEqual({ ok: true, lesson: bai(n), completed: false });
      // Khuôn phải khớp với getLessonContent: không có khoá `lessonProgress` lọt vào lesson.
      expect(Object.keys(kq.lesson).sort()).toEqual(
        [
          'contentJson',
          'id',
          'module',
          'sortOrder',
          'subtitle',
          'title',
          'xpReward',
        ].sort(),
      );
    }
  });

  it('chỉ tra ĐÚNG khoá python_advanced theo sort_order, một truy vấn, không ghi gì', async () => {
    const { controller, findFirst, ghi } = dung();
    await controller.content(2);
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      courseId: 'python_advanced',
      sortOrder: 2,
    });
    expect(ghi).not.toHaveBeenCalled();
  });

  it('bài 0, 4, âm, số lẻ → 403 LOGIN_REQUIRED, KHÔNG chạm DB', async () => {
    const { controller, findFirst } = dung();
    for (const n of [0, SO_BAI_HOC_THU + 1, 179, -1, 1.5, Number.NaN]) {
      const loi: unknown = await controller.content(n).catch((e: unknown) => e);
      expect(loi).toBeInstanceOf(ForbiddenException);
      expect((loi as ForbiddenException).getResponse()).toMatchObject({
        code: 'LOGIN_REQUIRED',
      });
    }
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('bài trong khoảng mà DB chưa có → 404, không phải 403', async () => {
    const { controller } = dung([bai(1)]);
    await expect(controller.content(3)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('bài cửa tự kiểm tra vẫn bị giữ lời giải mẫu (khách không bao giờ "đã xong")', async () => {
    const gate = bai(1, {
      step_4: { gate: true, solutionCode: 'print(42)', hint: 'x' },
    });
    const { controller } = dung([gate]);
    const kq = await controller.content(1);
    const step4 = (kq.lesson.contentJson as { step_4: Record<string, unknown> })
      .step_4;
    expect(step4.solutionCode).toBeUndefined();
    expect(step4.solutionWithheld).toBe(true);
    expect(step4.hint).toBe('x');
  });

  it('route công khai: @Public trên class, đường dẫn đúng hợp đồng /hoc-thu/lessons/:lessonNo/content, chỉ có GET', () => {
    // Cờ công khai nằm ở metadata của class; mất cờ thì JwtAuthGuard toàn cục đòi token và khách nhận 401.
    expect(Reflect.getMetadata('isPublic', HocThuController)).toBe(true);
    // Frontend gọi theo đường dẫn này: đổi tên là khách mất học thử mà không test nào khác biết.
    expect(Reflect.getMetadata('path', HocThuController)).toBe('hoc-thu');
    const proto = HocThuController.prototype as unknown as Record<
      string,
      unknown
    >;
    const route = Object.getOwnPropertyNames(HocThuController.prototype).filter(
      (k) => k !== 'constructor',
    );
    expect(route).toEqual(['content']);
    expect(Reflect.getMetadata('path', proto.content as object)).toBe(
      'lessons/:lessonNo/content',
    );
    // RequestMethod.GET === 0 trong Nest.
    expect(Reflect.getMetadata('method', proto.content as object)).toBe(0);
  });
});
