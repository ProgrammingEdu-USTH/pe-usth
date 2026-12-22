import { ValidationPipe } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { CachedUserService } from 'src/auth/cached-user.service';
import { SurveyDto } from './dto/user.dto';
import { hasSurveyed } from './has-surveyed';
import { UserService } from './user.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const validate = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: SurveyDto });

const rows = (...data: unknown[]) =>
  ({
    survey: {
      findMany: jest.fn().mockResolvedValue(data.map((d) => ({ dataJson: d }))),
    },
  }) as unknown as PrismaService;

describe('khảo sát định hướng (#108)', () => {
  it('nhận bộ trả lời hợp lệ và "Để sau"', async () => {
    await expect(
      validate({
        career_target: 'nhieu-mang',
        areas: ['ai', 'du-lieu'],
        skill_detail: ['pandas-loc'],
        interest: 'cafe',
      }),
    ).resolves.toBeDefined();
    await expect(validate({ skipped: true })).resolves.toBeDefined();
  });

  it.each([
    ['career_target', { career_target: 'gia-tri-la' }],
    ['career_target', {}],
    ['areas', { career_target: 'nhieu-mang', areas: ['gia-tri-la'] }],
    ['areas', { career_target: 'ai', areas: ['ai'] }],
    ['areas', { career_target: 'nhieu-mang', areas: ['ai', 'ai'] }],
    ['areas', { career_target: 'nhieu-mang', areas: ['mon-hoc'] }],
    ['skill_detail', { career_target: 'ai', skill_detail: ['a', 'a'] }],
    ['interest', { career_target: 'ai', interest: 'gia-tri-la' }],
    ['time', { career_target: 'ai', time: 'x'.repeat(41) }],
  ])('400 nêu đúng trường %s, không lặp lại giá trị', async (field, body) => {
    const error: unknown = await validate(body).catch(
      (e: { getResponse(): unknown }) => e,
    );
    const text = JSON.stringify(
      (error as { getResponse(): unknown }).getResponse(),
    );
    expect(text).toContain(field);
    expect(text).not.toContain('gia-tri-la');
  });

  it('chỉ "Để sau" hoặc chưa có hàng (khách vừa nâng cấp) thì chưa khảo sát', async () => {
    await expect(hasSurveyed(rows(), 1)).resolves.toBe(false);
    await expect(hasSurveyed(rows({ skipped: true }), 1)).resolves.toBe(false);
    // Hàng cũ không có khoá skipped vẫn được tính.
    await expect(hasSurveyed(rows({ job: 'x' }), 1)).resolves.toBe(true);
  });

  it('GET chỉ đọc hàng của chính người gọi', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new UserService(
      { survey: { findFirst } } as unknown as PrismaService,
      {} as CachedUserService,
    );
    await expect(service.getSurvey(7)).resolves.toEqual({
      ok: true,
      survey: null,
      created_at: null,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 } }),
    );
  });
});
