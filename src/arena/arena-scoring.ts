export const ELO_K = 32;
export const DEFAULT_RATING = 1000;
export const XP_WIN = 50;
export const XP_LOSS = 10;
export const XP_DRAW = 20;

export type EndReason = 'solved' | 'timeout' | 'forfeit' | 'judged';

export interface BestSubmission {
  passed: number;
  createdAt: Date;
  id: number;
  complexity?: {
    time?: { label: string; rank: number } | null;
    space?: { label: string; rank: number } | null;
    points?: Array<{ n: number; ms?: number; bytes?: number; error?: string }>;
  } | null;
  metrics?: {
    totalRunMs: number;
    peakPythonBytes: number;
    testCount?: number;
    total?: number;
  } | null;
}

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
  ms: number | null;
  bytes: number | null;
}

export interface Judgement {
  cmp: number;
  decidedBy: JudgeCriterion;
  n: number | null;
  host: JudgeFacts;
  guest: JudgeFacts;
}

export const RUNTIME_MARGIN = 1.1;
export const MEMORY_MARGIN = 1.1;
const MEMORY_MIN_DIFF = 1024;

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
  solverId?: number;
  forfeiterId?: number;
  startedAt?: Date | null;
  now?: Date;
}

export interface Outcome {
  winnerId: number | null;
  isDraw: boolean;
  unscored?: boolean;
  judge?: Judgement;
}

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
  const judge = judgeBest(input.hostBest, input.guestBest);
  if (judge.cmp === 0) return { winnerId: null, isDraw: true, judge };
  return { winnerId: judge.cmp > 0 ? hostId : guestId, isDraw: false, judge };
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function eloDelta(ratingA: number, ratingB: number, s: number): number {
  const d = Math.round(ELO_K * (s - expectedScore(ratingA, ratingB)));
  return d === 0 ? 0 : d;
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
