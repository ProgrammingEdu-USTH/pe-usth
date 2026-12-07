import {
  computeOutcome,
  judgeBest,
  eloDelta,
  expectedScore,
  settleMatch,
  type BestSubmission,
} from './arena-scoring';

const t = (sec: number) => new Date(Date.UTC(2026, 9, 17, 0, 0, sec));
const best = (passed: number, sec: number, id = 1): BestSubmission => ({
  passed,
  createdAt: t(sec),
  id,
});
const H = 1;
const G = 2;
const base = { hostId: H, guestId: G };

describe('computeOutcome', () => {
  it('hết giờ: nhiều test đạt hơn thắng', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: best(3, 10),
        guestBest: best(5, 50),
      }),
    ).toMatchObject({ winnerId: G, isDraw: false });
  });

  it('bằng số test (>0): nộp sớm hơn thắng', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: best(4, 90),
        guestBest: best(4, 20),
      }),
    ).toMatchObject({ winnerId: G, isDraw: false });
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: best(4, 20),
        guestBest: best(4, 90),
      }),
    ).toMatchObject({ winnerId: H, isDraw: false });
  });

  it('bằng nhau tuyệt đối (cùng passed và createdAt) -> hoà', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: best(4, 20, 1),
        guestBest: best(4, 20, 2),
      }),
    ).toMatchObject({ winnerId: null, isDraw: true });
  });

  it('cả hai 0 test (hoặc chưa nộp) -> hoà', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: null,
        guestBest: null,
      }),
    ).toMatchObject({ winnerId: null, isDraw: true });
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: best(0, 5),
        guestBest: best(0, 1),
      }),
    ).toMatchObject({ winnerId: null, isDraw: true });
  });

  it('một bên 0 một bên >0: bên >0 thắng', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'timeout',
        hostBest: null,
        guestBest: best(1, 10),
      }),
    ).toMatchObject({ winnerId: G, isDraw: false });
  });

  it('solved: người giải xong thắng ngay', () => {
    expect(
      computeOutcome({
        ...base,
        reason: 'solved',
        solverId: H,
        hostBest: best(10, 5),
        guestBest: best(9, 1),
      }),
    ).toMatchObject({ winnerId: H, isDraw: false });
  });

  describe('forfeit (chống cày điểm)', () => {
    const started = new Date('2026-01-01T00:00:00Z');
    const at = (sec: number) => new Date(started.getTime() + sec * 1000);
    const forfeit = (over: object) =>
      computeOutcome({
        ...base,
        reason: 'forfeit',
        forfeiterId: G,
        startedAt: started,
        now: at(120),
        hostBest: best(1, 1),
        guestBest: null,
        ...over,
      });

    it('người thắng có passed >= 1 và trận >= 60 s -> tính điểm', () => {
      expect(forfeit({})).toEqual({
        winnerId: H,
        isDraw: false,
        unscored: false,
      });
      expect(forfeit({ now: at(60) }).unscored).toBe(false);
      expect(
        forfeit({
          forfeiterId: H,
          hostBest: null,
          guestBest: best(3, 1),
        }),
      ).toMatchObject({ winnerId: G, isDraw: false, unscored: false });
    });

    it('trận < 60 s -> vẫn có người thắng nhưng không tính điểm', () => {
      expect(forfeit({ now: at(59) })).toEqual({
        winnerId: H,
        isDraw: false,
        unscored: true,
      });
    });

    it('người thắng chưa có bài passed >= 1 -> không tính điểm', () => {
      expect(forfeit({ hostBest: null }).unscored).toBe(true);
      expect(forfeit({ hostBest: best(0, 1) }).unscored).toBe(true);
    });

    it('thiếu startedAt/now -> không tính điểm', () => {
      expect(forfeit({ startedAt: null }).unscored).toBe(true);
    });

    it('settleMatch: unscored -> delta 0, XP 0, không thống kê', () => {
      const s = settleMatch({
        winnerId: H,
        isDraw: false,
        unscored: true,
        hostId: H,
        hostRating: 1200,
        guestRating: 1000,
        hostPassed: 5,
        guestPassed: 0,
      });
      expect(s).toMatchObject({
        hostDelta: 0,
        guestDelta: 0,
        hostXp: 0,
        guestXp: 0,
        hostResult: 'none',
        guestResult: 'none',
        hostNewRating: 1200,
        guestNewRating: 1000,
      });
    });
  });

  it('id không hợp lệ -> ném lỗi', () => {
    expect(() =>
      computeOutcome({
        ...base,
        reason: 'solved',
        solverId: 99,
        hostBest: null,
        guestBest: null,
      }),
    ).toThrow();
    expect(() =>
      computeOutcome({
        ...base,
        reason: 'forfeit',
        hostBest: null,
        guestBest: null,
      }),
    ).toThrow();
  });
});

describe('Elo', () => {
  it('ngang rating: thắng +16, thua -16, hoà 0', () => {
    expect(eloDelta(1000, 1000, 1)).toBe(16);
    expect(eloDelta(1000, 1000, 0)).toBe(-16);
    expect(eloDelta(1000, 1000, 0.5)).toBe(0);
  });

  it('kỳ vọng đối xứng cộng lại bằng 1', () => {
    expect(expectedScore(1200, 1000) + expectedScore(1000, 1200)).toBeCloseTo(
      1,
    );
  });

  it('thắng người mạnh hơn nhận nhiều hơn', () => {
    expect(eloDelta(1000, 1400, 1)).toBeGreaterThan(eloDelta(1000, 1000, 1));
    expect(eloDelta(1400, 1000, 1)).toBeLessThan(16);
  });
});

describe('settleMatch', () => {
  const s = (over: Partial<Parameters<typeof settleMatch>[0]>) =>
    settleMatch({
      hostId: H,
      winnerId: H,
      isDraw: false,
      hostRating: 1000,
      guestRating: 1000,
      hostPassed: 10,
      guestPassed: 2,
      ...over,
    });

  it('thắng: delta đối xứng, XP 50 / 10', () => {
    const r = s({});
    expect(r.hostDelta).toBe(16);
    expect(r.guestDelta).toBe(-16);
    expect(r.hostDelta + r.guestDelta).toBe(0);
    expect(r.hostXp).toBe(50);
    expect(r.guestXp).toBe(10);
    expect(r.hostResult).toBe('win');
    expect(r.guestResult).toBe('loss');
  });

  it('thua không có test nào đạt: XP 0', () => {
    const r = s({ winnerId: H, guestPassed: 0 });
    expect(r.guestXp).toBe(0);
  });

  it('delta đối xứng với nhiều cặp rating', () => {
    for (const [a, b] of [
      [1000, 1000],
      [1500, 900],
      [800, 1600],
      [1234, 1237],
    ]) {
      for (const winnerId of [H, G]) {
        const r = s({ hostRating: a, guestRating: b, winnerId });
        expect(r.hostDelta + r.guestDelta).toBe(0);
      }
    }
  });

  it('hoà có test: S=0.5, XP 20 mỗi bên; rating cao hơn mất điểm', () => {
    const r = s({
      winnerId: null,
      isDraw: true,
      hostRating: 1200,
      guestRating: 1000,
      hostPassed: 3,
      guestPassed: 3,
    });
    expect(r.hostDelta).toBeLessThan(0);
    expect(r.guestDelta).toBe(-r.hostDelta);
    expect(r.hostXp).toBe(20);
    expect(r.guestXp).toBe(20);
    expect(r.hostResult).toBe('draw');
  });

  it('hoà 0-0: không đổi rating, không thống kê, không XP', () => {
    const r = s({
      winnerId: null,
      isDraw: true,
      hostRating: 1300,
      guestRating: 900,
      hostPassed: 0,
      guestPassed: 0,
    });
    expect(r).toMatchObject({
      hostDelta: 0,
      guestDelta: 0,
      hostNewRating: 1300,
      guestNewRating: 900,
      hostXp: 0,
      guestXp: 0,
      hostResult: 'none',
      guestResult: 'none',
    });
  });

  it('sàn rating 0: delta lưu là delta thực tế sau khi chặn sàn', () => {
    const r = s({ hostRating: 10, guestRating: 10, winnerId: H });
    expect(r.guestNewRating).toBe(0);
    expect(r.guestDelta).toBe(-10);
    expect(r.hostDelta).toBeGreaterThan(0);
    const z = s({ hostRating: 1000, guestRating: 0, winnerId: H });
    expect(z.guestNewRating).toBe(0);
    expect(z.guestDelta).toBe(0);
  });

  it('forfeit coi như thua: khách thắng, XP thua theo test đạt', () => {
    const r = s({ winnerId: G, hostPassed: 0, guestPassed: 0 });
    expect(r.hostResult).toBe('loss');
    expect(r.guestXp).toBe(50);
    expect(r.hostXp).toBe(0);
  });
});

describe('judgeBest: phân định khi cả hai đã chốt bài', () => {
  const sub = (
    passed: number,
    sec: number,
    extra: Partial<BestSubmission> = {},
  ): BestSubmission => ({ ...best(passed, sec), ...extra });
  const cx = (
    time: [string, number],
    space: [string, number],
    points: Array<[number, number, number]>,
  ) => ({
    complexity: {
      time: { label: time[0], rank: time[1] },
      space: { label: space[0], rank: space[1] },
      points: points.map(([n, ms, bytes]) => ({ n, ms, bytes })),
    },
  });
  const O_N: [string, number] = ['O(n)', 3];
  const O_N2: [string, number] = ['O(n²)', 5];
  const O_1: [string, number] = ['O(1) / O(log n)', 0];

  it('1) đúng nhiều test hơn thắng — kể cả khi bài kia có Big O tốt hơn', () => {
    const j = judgeBest(
      sub(9, 50, cx(O_N2, O_1, [])),
      sub(8, 1, cx(O_N, O_1, [])),
    );
    expect(j).toMatchObject({ cmp: 1, decidedBy: 'tests' });
  });

  it('2) cùng số test: Big O thời gian tốt hơn thắng, dù nộp muộn hơn', () => {
    const j = judgeBest(
      sub(9, 50, cx(O_N, O_1, [[1000, 1, 100]])),
      sub(9, 1, cx(O_N2, O_1, [[1000, 40, 100]])),
    );
    expect(j).toMatchObject({
      cmp: 1,
      decidedBy: 'bigO-time',
      host: { time: 'O(n)' },
      guest: { time: 'O(n²)' },
    });
  });

  it('3) cùng Big O thời gian: Big O bộ nhớ tốt hơn thắng', () => {
    const j = judgeBest(
      sub(9, 1, cx(O_N, ['O(n)', 3], [[1000, 1, 9000]])),
      sub(9, 2, cx(O_N, O_1, [[1000, 1, 200]])),
    );
    expect(j).toMatchObject({ cmp: -1, decidedBy: 'bigO-space' });
  });

  it('4) cùng Big O: chạy nhanh hơn ở cỡ n lớn nhất hai bên cùng có (chênh ≥ 10 %)', () => {
    const j = judgeBest(
      sub(
        9,
        1,
        cx(O_N, O_1, [
          [16000, 8, 300],
          [32000, 16, 300],
        ]),
      ),
      sub(
        9,
        2,
        cx(O_N, O_1, [
          [16000, 4, 300],
          [32000, 9, 300],
        ]),
      ),
    );
    expect(j).toMatchObject({
      cmp: -1,
      decidedBy: 'runtime',
      n: 32000,
      host: { ms: 16 },
      guest: { ms: 9 },
    });
  });

  it('chênh thời gian < 10 % coi như bằng → xét bộ nhớ (chênh ≥ 10 % và ≥ 1 KB)', () => {
    const j = judgeBest(
      sub(9, 1, cx(O_N, ['O(n)', 3], [[32000, 10, 500_000]])),
      sub(9, 2, cx(O_N, ['O(n)', 3], [[32000, 10.5, 260_000]])),
    );
    expect(j).toMatchObject({ cmp: -1, decidedBy: 'memory' });
  });

  it('mọi thứ ngang nhau → ai đạt sớm hơn thắng; hoàn toàn bằng → hoà', () => {
    expect(
      judgeBest(
        sub(9, 5, cx(O_N, O_1, [[32000, 10, 300]])),
        sub(9, 3, cx(O_N, O_1, [[32000, 10.2, 310]])),
      ),
    ).toMatchObject({ cmp: -1, decidedBy: 'earlier' });
    expect(judgeBest(sub(9, 3), sub(9, 3))).toMatchObject({
      cmp: 0,
      decidedBy: 'draw',
    });
  });

  it('không có số đo Big O (vd bài sai một phần) thì bỏ qua tiêu chí đó', () => {
    expect(judgeBest(sub(5, 9), sub(5, 2))).toMatchObject({
      cmp: -1,
      decidedBy: 'earlier',
    });
  });

  it('số đo trên bộ test: chỉ so khi cả hai đo đủ bộ (bài có test hết giờ không được tính nhanh hơn)', () => {
    const m = (totalRunMs: number, testCount: number, total = 9) => ({
      metrics: { totalRunMs, peakPythonBytes: 4096, testCount, total },
    });
    // cùng 8/9 test, cùng Big O, không có điểm đo chung: bài đo đủ 9 test chậm hơn hẳn → vẫn so được
    expect(
      judgeBest(
        sub(8, 1, { ...cx(O_N, O_1, []), ...m(5, 9) }),
        sub(8, 2, { ...cx(O_N, O_1, []), ...m(50, 9) }),
      ),
    ).toMatchObject({ cmp: 1, decidedBy: 'runtime' });
    // bài B hết giờ 1 test nên tổng thời gian thiếu phần đó → không đem so, xét tiếp tiêu chí sau
    expect(
      judgeBest(
        sub(8, 1, { ...cx(O_N, O_1, []), ...m(50, 9) }),
        sub(8, 2, { ...cx(O_N, O_1, []), ...m(5, 8) }),
      ).decidedBy,
    ).not.toBe('runtime');
  });

  it('computeOutcome("judged") dùng đúng luật này và trả kèm chi tiết', () => {
    const o = computeOutcome({
      hostId: H,
      guestId: G,
      reason: 'judged',
      hostBest: sub(9, 50, cx(O_N, O_1, [])),
      guestBest: sub(9, 1, cx(O_N2, O_1, [])),
    });
    expect(o).toMatchObject({
      winnerId: H,
      isDraw: false,
      judge: { decidedBy: 'bigO-time' },
    });
  });
});
