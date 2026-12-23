/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/require-await -- Prisma giả trong test */
/** Ghép trận Đoán kết quả theo bài cả hai đã học. Prisma giả chỉ biết các truy vấn mà `queue` và `getMatch` dùng. */
import { ArenaQuizService } from './arena-quiz.service';
import { baiCuaCau, getQuizItem, QUIZ_BANK } from './quiz-logic';

type Row = Record<string, any>;

function dung() {
  const tran: Row[] = [];
  const hoc = new Map<number, Set<string>>();
  const day = (r: Row) => ({
    ...r,
    host: { id: r.hostId, name: `U${r.hostId}` },
    guest: r.guestId ? { id: r.guestId, name: `U${r.guestId}` } : null,
    answers: [],
  });
  const song = (r: Row, u: number) =>
    ['waiting', 'active'].includes(r.status) &&
    (r.hostId === u || r.guestId === u);
  const db: Row = {
    $executeRaw: async () => 1,
    $transaction: async (fn: (tx: Row) => unknown) => fn(db),
    arenaQuizRating: { findMany: async () => [], findUnique: async () => null },
    lessonProgress: {
      findMany: async ({ where }: Row) =>
        where.userId.in.flatMap((userId: number) =>
          [...(hoc.get(userId) ?? [])].map((lessonCode) => ({
            userId,
            lesson: { lessonCode },
          })),
        ),
    },
    arenaQuizMatch: {
      findFirst: async ({ where }: Row) => {
        const r = tran.find((x) => song(x, where.OR[0].hostId));
        return r ? day(r) : null;
      },
      findMany: async ({ where }: Row) =>
        tran.filter(
          (r) => r.status === 'waiting' && r.hostId !== where.hostId.not,
        ),
      findUnique: async ({ where }: Row) =>
        day(tran.find((r) => r.id === where.id)!),
      updateMany: async ({ where, data }: Row) => {
        const r = tran.filter(
          (x) => x.id === where.id && x.status === where.status,
        );
        r.forEach((x) => Object.assign(x, data));
        return { count: r.length };
      },
      create: async ({ data }: Row) => {
        const r: Row = {
          id: tran.length + 1,
          status: 'waiting',
          guestId: null,
          createdAt: new Date(),
          startedAt: null,
          finishedAt: null,
          ...data,
        };
        tran.push(r);
        return r;
      },
    },
  };
  return { tran, hoc, svc: new ArenaQuizService(db as any) };
}

const BAI = [...new Set(QUIZ_BANK.map(baiCuaCau))];

describe('ghép trận Đoán kết quả theo bài cả hai đã học', () => {
  it('200 cặp giả lập: mọi câu thuộc bài cả hai đã học, không đủ thì trận đếm đúng số câu ngoài bài', async () => {
    let trong = 0;
    for (let k = 0; k < 200; k++) {
      const { hoc, svc, tran } = dung();
      const a = new Set(BAI.slice(0, 1 + (k % BAI.length)));
      const b = new Set(BAI.slice(0, 1 + ((k * 5) % BAI.length)));
      hoc.set(1, a).set(2, b);
      await svc.queue(1);
      const { match, queueStatus } = await svc.queue(2);
      expect(queueStatus).toBe('matched');
      const ngoai = (tran[0].questions as { qid: string }[]).filter((q) => {
        const ma = baiCuaCau(getQuizItem(q.qid)!);
        return !(a.has(ma) && b.has(ma));
      }).length;
      expect(match.outsideCount).toBe(ngoai);
      if (!ngoai) trong++;
    }
    expect(trong).toBeGreaterThan(50);
    expect(trong).toBeLessThan(200);
  });

  it('chọn người có nhiều câu chung hơn, dù người kia chờ lâu hơn; chưa ghép thì chưa nói số câu ngoài bài', async () => {
    const { hoc, svc, tran } = dung();
    hoc.set(1, new Set(BAI.slice(0, 1)));
    hoc.set(2, new Set(BAI)).set(3, new Set(BAI));
    expect((await svc.queue(1)).match.outsideCount).toBeNull();
    // Người 1 rời hàng đợi một lát để người 3 mở phòng riêng của mình
    tran[0].status = 'nghi';
    await svc.queue(3);
    tran[0].status = 'waiting';
    const { match } = await svc.queue(2);
    expect(match.opponent?.name).toBe('U3');
    expect(match.outsideCount).toBe(0);
  });

  it('getMe đếm câu vừa với bài đã học', async () => {
    const { hoc, svc } = dung();
    expect((await svc.getMe(1)).questionsReady).toBe(0);
    hoc.set(1, new Set(BAI));
    expect((await svc.getMe(1)).questionsReady).toBe(QUIZ_BANK.length);
  });
});
