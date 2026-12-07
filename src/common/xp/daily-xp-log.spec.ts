import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { addDailyXp } from './daily-xp-log';

/**
 * Canh hình dạng câu upsert. Prisma chỉ dịch upsert thành MỘT câu
 * `INSERT … ON CONFLICT DO UPDATE` khi `where` chỉ có đúng một unique và giá
 * trị của nó khớp với `create`; lệch một trong hai là Prisma lặng lẽ quay về
 * "SELECT rồi INSERT/UPDATE" — đúng hai vòng và đúng cuộc đua mà BE3 bỏ đi.
 */
describe('addDailyXp (BE3)', () => {
  it('upsert theo unique userId_logDate, create mang ĐÚNG cặp khoá của where', async () => {
    const upsert = jest.fn<Promise<unknown>, [unknown]>().mockResolvedValue({});
    const logDate = new Date(Date.UTC(2026, 10, 11));

    await addDailyXp(
      { userDailyXpLog: { upsert } } as unknown as Parameters<
        typeof addDailyXp
      >[0],
      3,
      logDate,
      40,
    );

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][0]).toEqual({
      where: { userId_logDate: { userId: 3, logDate } },
      update: { xpEarned: { increment: 40 } },
      create: { userId: 3, logDate, xpEarned: 40 },
    });
  });

  // Commit gốc chỉ sửa 2 trong 4 chỗ ghi: Đấu trường vào main SAU khi nó được viết.
  // Chỗ ghi sót không sinh hàng trùng nữa mà ném P2002 và huỷ cả giao dịch.
  it('không tệp nào khác trong src tự ghi bảng nhật ký XP', () => {
    const goc = join(__dirname, '..', '..');
    const sot = (readdirSync(goc, { recursive: true }) as string[])
      .filter(
        (t) =>
          t.endsWith('.ts') &&
          !t.endsWith('.spec.ts') &&
          !t.startsWith('generated') &&
          !t.endsWith('daily-xp-log.ts'),
      )
      .filter((t) =>
        /userDailyXpLog\s*\.\s*(create|update|upsert)/.test(
          readFileSync(join(goc, t), 'utf8'),
        ),
      );
    expect(sot).toEqual([]);
  });
});
