import { readFileSync } from 'fs';
import { join } from 'path';
import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { validationExceptionFactory } from 'src/common/filters/validation-exception.factory';
import { SurveyDto } from './dto/survey.dto';
import { SurveyService } from './survey.service';
import {
  MANG,
  MUC_TIEU,
  VIEC_DA_LAM,
  daKhaoSat,
  laKhaoSatThat,
} from './survey';

// #108: khảo sát chỉ nhận giá trị cho phép, đọc lại được, và "đã khảo sát" tính theo bảng surveys.

type Row = { id: number; userId: number; dataJson: unknown; createdAt: Date };

function setup(rows: Row[] = []) {
  let next = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const userUpdate = jest.fn(() => Promise.resolve({}));
  const prisma = {
    survey: {
      findMany: jest.fn(({ where }: { where: { userId: number } }) =>
        Promise.resolve(
          rows
            .filter((r) => r.userId === where.userId)
            .sort(
              (a, b) =>
                b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
            ),
        ),
      ),
      create: jest.fn(
        ({ data }: { data: { userId: number; dataJson: unknown } }) => {
          const r = {
            id: next++,
            userId: data.userId,
            dataJson: data.dataJson,
            createdAt: new Date(Date.UTC(2026, 11, 21, 0, 0, next)),
          };
          rows.push(r);
          return Promise.resolve(r);
        },
      ),
    },
    user: { update: userUpdate },
    // Không có `roadMap`: bản trước upsert một lộ trình rỗng; gọi tới nó là ném lỗi ở đây.
  };
  const tx = jest.fn((fn: (t: typeof prisma) => unknown) => fn(prisma));
  const cache = { invalidate: jest.fn() };
  const svc = new SurveyService(
    { ...prisma, $transaction: tx } as never,
    cache as never,
  );
  return { svc, prisma, rows, userUpdate, cache };
}

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: validationExceptionFactory,
});
const META: ArgumentMetadata = { type: 'body', metatype: SurveyDto };
async function loi(
  body: object,
): Promise<{ message: string[]; fields: Record<string, string> }> {
  try {
    await pipe.transform(body, META);
  } catch (e) {
    expect(e).toBeInstanceOf(BadRequestException);
    return (e as BadRequestException).getResponse() as never;
  }
  throw new Error(`body hợp lệ ngoài dự kiến: ${JSON.stringify(body)}`);
}

describe('SurveyDto — chỉ nhận giá trị cho phép', () => {
  it('câu trả lời đủ sáu câu đi qua; năm học gửi số thì quy về chuỗi', async () => {
    const dto = (await pipe.transform(
      {
        career_target: 'nhieu-mang',
        areas: ['ai', 'du-lieu'],
        skill_detail: ['numpy'],
        time: '2-4h',
        interest: 'game',
        year: 2,
      },
      META,
    )) as SurveyDto;
    expect(dto.year).toBe('2');
    expect(dto.areas).toEqual(['ai', 'du-lieu']);
  });

  it('giá trị ngoài danh sách → 400 nói ĐÚNG trường sai và KHÔNG lặp lại giá trị đã gửi', async () => {
    const doc = '<script>alert(1)</script>';
    const cases: Array<[object, string]> = [
      [{ career_target: doc }, 'career_target'],
      [{ career_target: 'nhieu-mang', areas: ['ai', doc] }, 'areas'],
      [{ career_target: 'du-lieu', skill_detail: [doc] }, 'skill_detail'],
      [{ career_target: 'du-lieu', time: doc }, 'time'],
      [{ career_target: 'du-lieu', interest: doc }, 'interest'],
      [{ career_target: 'du-lieu', year: doc }, 'year'],
      [{ career_target: 'du-lieu', year: 7 }, 'year'],
      [{ career_target: 'du-lieu', skipped: doc }, 'skipped'],
    ];
    for (const [body, truong] of cases) {
      const r = await loi(body);
      expect(Object.keys(r.fields)).toEqual([truong]);
      expect(JSON.stringify(r)).not.toContain(doc);
      expect(JSON.stringify(r)).not.toContain('"7"');
    }
  });

  it('danh sách trùng hay quá dài, trường lạ, và thiếu mục tiêu khi không bấm "Để sau" đều là 400', async () => {
    expect(
      (
        await loi({
          career_target: 'du-lieu',
          skill_detail: ['numpy', 'numpy'],
        })
      ).fields,
    ).toHaveProperty('skill_detail');
    expect(
      (await loi({ career_target: 'nhieu-mang', areas: 'ai' })).fields,
    ).toHaveProperty('areas');
    expect(
      (await loi({ career_target: 'du-lieu', job: 'sinh viên' })).fields,
    ).toHaveProperty('job');
    expect((await loi({ time: '2-4h' })).fields).toHaveProperty(
      'career_target',
    );
    expect((await loi({ skipped: false })).fields).toHaveProperty(
      'career_target',
    );
  });

  it('bấm "Để sau" không cần trả lời gì', async () => {
    await expect(pipe.transform({ skipped: true }, META)).resolves.toEqual(
      expect.objectContaining({ skipped: true }),
    );
  });
});

describe('SurveyService', () => {
  it('chọn mảng quan tâm mà mục tiêu không phải "nhiều mảng" → 400 ở trường areas, không ghi gì', async () => {
    const { svc, rows } = setup();
    const p = svc.submit(1, { career_target: 'du-lieu', areas: ['ai'] });
    await expect(p).rejects.toBeInstanceOf(BadRequestException);
    await p.catch((e: BadRequestException) =>
      expect(
        Object.keys((e.getResponse() as { fields: object }).fields),
      ).toEqual(['areas']),
    );
    expect(rows).toHaveLength(0);
  });

  it('khảo sát thật: lưu một hàng, KHÔNG sinh lộ trình, đọc lại được, tính là đã khảo sát', async () => {
    const { svc, rows, userUpdate, cache } = setup();
    const r = await svc.submit(5, {
      career_target: 'du-lieu',
      skill_detail: ['pandas'],
      time: '4-6h',
    });
    expect(r.completed).toBe(true);
    expect(rows).toHaveLength(1);
    expect(rows[0].dataJson).toEqual({
      career_target: 'du-lieu',
      skill_detail: ['pandas'],
      time: '4-6h',
      skipped: false,
    });
    expect(userUpdate).toHaveBeenCalledTimes(1);
    expect(cache.invalidate).toHaveBeenCalledWith(5);
    const doc = await svc.getMine(5);
    expect(doc.survey?.data).toEqual(rows[0].dataJson);
    expect(doc.completed).toBe(true);
  });

  it('"Để sau" vẫn lưu một hàng nhưng KHÔNG tính là đã khảo sát và không bật cờ cũ', async () => {
    const { svc, rows, userUpdate } = setup();
    const r = await svc.submit(5, { skipped: true });
    expect(rows).toHaveLength(1);
    expect(r.completed).toBe(false);
    expect(userUpdate).not.toHaveBeenCalled();
    expect((await svc.getMine(5)).completed).toBe(false);
  });

  it('chưa khảo sát thì đọc lại ra survey: null, không lỗi', async () => {
    const { svc } = setup();
    await expect(svc.getMine(3)).resolves.toEqual({
      ok: true,
      survey: null,
      completed: false,
    });
  });

  it('đọc lại chỉ ra khảo sát MỚI NHẤT của CHÍNH người gọi, không bao giờ của người khác', async () => {
    const t = (s: number) => new Date(Date.UTC(2026, 11, 20, 0, 0, s));
    const { svc, prisma } = setup([
      {
        id: 1,
        userId: 5,
        dataJson: { career_target: 'ai', skipped: false },
        createdAt: t(1),
      },
      {
        id: 2,
        userId: 9,
        dataJson: { career_target: 'database', skipped: false },
        createdAt: t(9),
      },
      { id: 3, userId: 5, dataJson: { skipped: true }, createdAt: t(5) },
    ]);
    const r = await svc.getMine(5);
    expect(r.survey?.id).toBe(3);
    expect(r.completed).toBe(true); // hàng 1 là khảo sát thật, dù hàng mới nhất là "Để sau"
    for (const c of prisma.survey.findMany.mock.calls)
      expect(c[0].where).toEqual({ userId: 5 });
    expect((await svc.getMine(7)).survey).toBeNull();
  });
});

describe('daKhaoSat — theo bảng surveys, không theo questionnaire_completed', () => {
  it('hàng "Để sau" không tính; hàng mẫu cũ (không có khoá skipped) có tính; dữ liệu lạ không tính', async () => {
    expect(laKhaoSatThat({ skipped: true })).toBe(false);
    expect(laKhaoSatThat({ job: 'sinh viên', career_target: 'data' })).toBe(
      true,
    );
    for (const x of [null, 'x', 3, [1]])
      expect(laKhaoSatThat(x as never)).toBe(false);
    const { prisma } = setup([
      { id: 1, userId: 2, dataJson: { skipped: true }, createdAt: new Date() },
    ]);
    await expect(daKhaoSat(prisma as never, 2)).resolves.toBe(false);
    await expect(daKhaoSat(prisma as never, 99)).resolves.toBe(false);
  });
});

describe('mã giá trị trùng với bộ luật ghép lộ trình ở frontend', () => {
  it('MUC_TIEU, MANG, VIEC_DA_LAM giống hệt frontend/src/lib/lo-trinh/ghep.ts', () => {
    const src = readFileSync(
      join(__dirname, '../../frontend/src/lib/lo-trinh/ghep.ts'),
      'utf8',
    );
    const mang = (ten: string) => {
      const m = new RegExp(
        `export const ${ten} = \\[([^\\]]*)\\] as const;`,
      ).exec(src);
      if (!m) throw new Error(`không thấy ${ten} trong ghep.ts`);
      return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    };
    expect(mang('MUC_TIEU')).toEqual([...MUC_TIEU]);
    expect(mang('MANG')).toEqual([...MANG]);
    expect(mang('VIEC_DA_LAM')).toEqual([...VIEC_DA_LAM]);
  });
});
