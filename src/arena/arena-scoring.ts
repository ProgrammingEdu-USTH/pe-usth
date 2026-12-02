/**
 * Luật thắng/thua và điểm Elo của Arena — HÀM THUẦN, không đụng DB/đồng hồ.
 * Đây là NƠI DUY NHẤT quyết định kết quả trận (xem contracts/features.md §2-3).
 */

export const ELO_K = 32;
export const DEFAULT_RATING = 1000;
export const XP_WIN = 50;
export const XP_LOSS = 10;
export const XP_DRAW = 20;

export type EndReason = 'solved' | 'timeout' | 'forfeit' | 'judged';

/** Bài tốt nhất của một người chơi (null nếu chưa có lần nộp graded hợp lệ). */
export interface BestSubmission {
  passed: number;
  createdAt: Date;
  id: number;
  /** Big O do máy đo (complexity.ts) — có khi bài không sai đáp án và đã đo xong. */
  complexity?: {
    time?: { label: string; rank: number } | null;
    space?: { label: string; rank: number } | null;
    points?: Array<{ n: number; ms?: number; bytes?: number; error?: string }>;
  } | null;
  /** Số đo trên chính bộ test. testCount/total có từ khi đo cả bài chưa đúng hết; thiếu = bản cũ (đủ bộ). */
  metrics?: {
    totalRunMs: number;
    peakPythonBytes: number;
    testCount?: number;
    total?: number;
  } | null;
}

/** Tiêu chí đã phân định thắng thua (theo thứ tự xét). */
export type JudgeCriterion =
  | 'tests'
  | 'bigO-time'
  | 'bigO-space'
  | 'runtime'
  | 'memory'
  | 'earlier'
  | 'draw';

export interface JudgeFacts {
  passed: number;
  time: string | null;
  space: string | null;
  /** Thời gian / bộ nhớ ở cỡ n so sánh (hoặc trên bộ test nếu không có cỡ chung). */
  ms: number | null;
  bytes: number | null;
}

export interface Judgement {
  /** >0: host hơn; <0: guest hơn; 0: hoà. */
  cmp: number;
  decidedBy: JudgeCriterion;
  /** Cỡ n dùng để so thời gian/bộ nhớ (null: dùng số đo trên bộ test). */
  n: number | null;
  host: JudgeFacts;
  guest: JudgeFacts;
}

/** Chênh dưới ngưỡng này coi như bằng nhau (nhiễu đo). */
export const RUNTIME_MARGIN = 1.1;
export const MEMORY_MARGIN = 1.1;
const MEMORY_MIN_DIFF = 1024;

/** Cỡ n lớn nhất mà cả hai bài đều chạy được (có thời gian, không lỗi). */
function commonPoint(a?: BestSubmission | null, b?: BestSubmission | null) {
  const pa = (a?.complexity?.points ?? []).filter(
    (p) => !p.error && typeof p.ms === 'number',
  );
  const pb = new Map(
    (b?.complexity?.points ?? [])
      .filter((p) => !p.error && typeof p.ms === 'number')
      .map((p) => [p.n, p] as const),
  );
  let best: {
    n: number;
    a: (typeof pa)[number];
    b: (typeof pa)[number];
  } | null = null;
  for (const p of pa) {
    const q = pb.get(p.n);
    if (q && (!best || p.n > best.n)) best = { n: p.n, a: p, b: q };
  }
  return best;
}

/** So hai số "nhỏ hơn là tốt hơn" với ngưỡng nhiễu: >0 nếu a tốt hơn. */
function lowerWins(
  a: number | null | undefined,
  b: number | null | undefined,
  ratio: number,
  minDiff = 0,
): number {
  if (typeof a !== 'number' || typeof b !== 'number' || a < 0 || b < 0)
    return 0;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi - lo <= minDiff) return 0;
  if (lo === 0 ? hi === 0 : hi / lo < ratio) return 0;
  return a < b ? 1 : -1;
}

/**
 * Phân định khi CẢ HAI đã chốt bài (hoặc hết giờ): bài tốt nhất của mỗi bên, xét lần lượt
 *  1) đúng nhiều test hơn  2) Big O thời gian tốt hơn  3) Big O bộ nhớ tốt hơn
 *  4) chạy nhanh hơn ở cùng cỡ n lớn nhất hai bên cùng chạy được (chênh ≥ 10 %)
 *  5) tốn ít bộ nhớ hơn ở cỡ đó (chênh ≥ 10 % và ≥ 1 KB)  6) đạt kết quả đó sớm hơn.
 * Bài sai mà nhanh không bao giờ thắng bài đúng hơn (tiêu chí 1 xét trước). Không có số đo thì bỏ qua tiêu chí đó.
 */
/** Số đo trên bộ test chỉ đem so khi đo đủ mọi test (bài có test hết giờ thì tổng thời gian thiếu phần đó). */
function fullMetrics(x: BestSubmission | null): BestSubmission['metrics'] {
  const m = x?.metrics;
  if (!m) return null;
  return m.testCount === undefined ||
    m.total === undefined ||
    m.testCount === m.total
    ? m
    : null;
}

export function judgeBest(
  a: BestSubmission | null,
  b: BestSubmission | null,
): Judgement {
  const pt = commonPoint(a, b);
  const facts = (
    x: BestSubmission | null,
    p: { ms?: number; bytes?: number } | undefined,
  ): JudgeFacts => ({
    passed: x?.passed ?? 0,
    time: x?.complexity?.time?.label ?? null,
    space: x?.complexity?.space?.label ?? null,
    ms: p?.ms ?? fullMetrics(x)?.totalRunMs ?? null,
    bytes: p?.bytes ?? fullMetrics(x)?.peakPythonBytes ?? null,
  });
  const out = (cmp: number, decidedBy: JudgeCriterion): Judgement => ({
    cmp,
    decidedBy,
    n: pt?.n ?? null,
    host: facts(a, pt?.a),
    guest: facts(b, pt?.b),
  });

  const pa = a?.passed ?? 0;
  const pb = b?.passed ?? 0;
  if (pa !== pb) return out(pa > pb ? 1 : -1, 'tests');
  if (pa === 0 || !a || !b) return out(0, 'draw');

  const ta = a.complexity?.time?.rank;
  const tb = b.complexity?.time?.rank;
  if (typeof ta === 'number' && typeof tb === 'number' && ta !== tb)
    return out(ta < tb ? 1 : -1, 'bigO-time');
  const sa = a.complexity?.space?.rank;
  const sb = b.complexity?.space?.rank;
  if (typeof sa === 'number' && typeof sb === 'number' && sa !== sb)
    return out(sa < sb ? 1 : -1, 'bigO-space');

  // Thời gian / bộ nhớ: ở cùng cỡ n lớn nhất (đo khi chốt bài); không có thì dùng số đo trên bộ test.
  const run = pt
    ? lowerWins(pt.a.ms, pt.b.ms, RUNTIME_MARGIN)
    : lowerWins(
        fullMetrics(a)?.totalRunMs,
        fullMetrics(b)?.totalRunMs,
        RUNTIME_MARGIN * 1.15,
      );
  if (run !== 0) return out(run, 'runtime');
  const mem = pt
    ? lowerWins(pt.a.bytes, pt.b.bytes, MEMORY_MARGIN, MEMORY_MIN_DIFF)
    : lowerWins(
        fullMetrics(a)?.peakPythonBytes,
        fullMetrics(b)?.peakPythonBytes,
        MEMORY_MARGIN,
        MEMORY_MIN_DIFF,
      );
  if (mem !== 0) return out(mem, 'memory');

  const ca = a.createdAt.getTime();
  const cb = b.createdAt.getTime();
  if (ca !== cb) return out(ca < cb ? 1 : -1, 'earlier');
  return out(0, 'draw');
}

export interface OutcomeInput {
  reason: EndReason;
  hostId: number;
  guestId: number;
  hostBest: BestSubmission | null;
  guestBest: BestSubmission | null;
  /** reason = 'solved': người vừa đạt 100%. */
  solverId?: number;
  /** reason = 'forfeit': người đầu hàng. */
  forfeiterId?: number;
  /** reason = 'forfeit': thời điểm bắt đầu trận và hiện tại (chống cày điểm). */
  startedAt?: Date | null;
  now?: Date;
}

export interface Outcome {
  winnerId: number | null;
  isDraw: boolean;
  /** true: trận vẫn kết thúc có người thắng nhưng không tính Elo/thống kê/XP. */
  unscored?: boolean;
  /** Chi tiết phân định (reason 'judged' / 'timeout'). */
  judge?: Judgement;
}

/** Đầu hàng chỉ được tính điểm khi trận đủ dài và người thắng đã có bài đạt ≥ 1 test. */
export const FORFEIT_MIN_MS = 60_000;

export function computeOutcome(input: OutcomeInput): Outcome {
  const { hostId, guestId } = input;
  if (input.reason === 'solved') {
    const w = input.solverId;
    if (w !== hostId && w !== guestId) throw new Error('solverId không hợp lệ');
    return { winnerId: w, isDraw: false };
  }
  if (input.reason === 'forfeit') {
    const f = input.forfeiterId;
    if (f !== hostId && f !== guestId) {
      throw new Error('forfeiterId không hợp lệ');
    }
    const winnerId = f === hostId ? guestId : hostId;
    const best = winnerId === hostId ? input.hostBest : input.guestBest;
    const elapsed =
      input.startedAt && input.now
        ? input.now.getTime() - input.startedAt.getTime()
        : 0;
    const scored = (best?.passed ?? 0) >= 1 && elapsed >= FORFEIT_MIN_MS;
    return { winnerId, isDraw: false, unscored: !scored };
  }
  // 'judged' (cả hai đã chốt) và 'timeout': phân định đầy đủ — test → Big O → thời gian → bộ nhớ → sớm hơn.
  const judge = judgeBest(input.hostBest, input.guestBest);
  if (judge.cmp === 0) return { winnerId: null, isDraw: true, judge };
  return { winnerId: judge.cmp > 0 ? hostId : guestId, isDraw: false, judge };
}

/** Điểm kỳ vọng của bên A khi đấu với B. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/** delta Elo của bên A; S = 1 thắng / 0.5 hoà / 0 thua. Bên B nhận -delta. */
export function eloDelta(ratingA: number, ratingB: number, s: number): number {
  const d = Math.round(ELO_K * (s - expectedScore(ratingA, ratingB)));
  return d === 0 ? 0 : d; // tránh -0
}

export type SideResult = 'win' | 'loss' | 'draw' | 'none';

export interface SettleInput extends Outcome {
  hostId: number;
  hostRating: number;
  guestRating: number;
  hostPassed: number;
  guestPassed: number;
}

export interface Settlement {
  hostDelta: number;
  guestDelta: number;
  hostNewRating: number;
  guestNewRating: number;
  hostXp: number;
  guestXp: number;
  hostResult: SideResult;
  guestResult: SideResult;
}

function xpFor(result: SideResult, passed: number): number {
  if (result === 'win') return XP_WIN;
  if (passed < 1) return 0;
  if (result === 'loss') return XP_LOSS;
  if (result === 'draw') return XP_DRAW;
  return 0;
}

/**
 * Từ kết quả (thắng/hoà) tính delta thực tế (đã chặn sàn 0 từng bên), XP và
 * loại thống kê. Hoà mà cả hai 0 test: không đổi rating/thống kê/XP.
 */
export function settleMatch(i: SettleInput): Settlement {
  if (i.unscored || (i.isDraw && i.hostPassed < 1 && i.guestPassed < 1)) {
    return {
      hostDelta: 0,
      guestDelta: 0,
      hostNewRating: i.hostRating,
      guestNewRating: i.guestRating,
      hostXp: 0,
      guestXp: 0,
      hostResult: 'none',
      guestResult: 'none',
    };
  }
  let hostResult: SideResult;
  let guestResult: SideResult;
  let s: number;
  if (i.isDraw) {
    hostResult = guestResult = 'draw';
    s = 0.5;
  } else if (i.winnerId === i.hostId) {
    hostResult = 'win';
    guestResult = 'loss';
    s = 1;
  } else {
    hostResult = 'loss';
    guestResult = 'win';
    s = 0;
  }
  const raw = eloDelta(i.hostRating, i.guestRating, s);
  const hostNewRating = Math.max(0, i.hostRating + raw);
  const guestNewRating = Math.max(0, i.guestRating - raw);
  return {
    hostDelta: hostNewRating - i.hostRating,
    guestDelta: guestNewRating - i.guestRating,
    hostNewRating,
    guestNewRating,
    hostXp: xpFor(hostResult, i.hostPassed),
    guestXp: xpFor(guestResult, i.guestPassed),
    hostResult,
    guestResult,
  };
}
