export interface ProbePoint {
  n: number;
  ms?: number;
  bytes?: number;
  error?: string;
}

export interface ComplexityGuess {
  label: string;
  rank: number;
  exponent: number;
  confidence: 'cao' | 'vừa' | 'thấp';
}

export interface ComplexityEstimate {
  sizeLabel: string;
  time: ComplexityGuess | null;
  space: ComplexityGuess | null;
  points: ProbePoint[];
  stoppedEarly: boolean;
}

interface Model {
  label: string;
  rank: number;
  logf: (n: number) => number;
}

export const SUBLINEAR = 'O(1) / O(log n)';
export const LINEARITHMIC = 'O(n) / O(n log n)';
const MODELS: Model[] = [
  { label: 'O(1)', rank: 0, logf: () => 0 },
  {
    label: 'O(log n)',
    rank: 1,
    logf: (n) => Math.log(Math.log2(Math.max(2, n))),
  },
  { label: 'O(√n)', rank: 2, logf: (n) => 0.5 * Math.log(n) },
  { label: 'O(n)', rank: 3, logf: (n) => Math.log(n) },
  {
    label: 'O(n log n)',
    rank: 4,
    logf: (n) => Math.log(n) + Math.log(Math.log2(Math.max(2, n))),
  },
  { label: 'O(n²)', rank: 5, logf: (n) => 2 * Math.log(n) },
  { label: 'O(n³)', rank: 6, logf: (n) => 3 * Math.log(n) },
  { label: 'O(2ⁿ) hoặc tệ hơn', rank: 7, logf: () => 0 },
];
export const COMPLEXITY_RANK: Readonly<Record<string, number>> = {
  ...Object.fromEntries(MODELS.map((m) => [m.label, m.rank])),
  [SUBLINEAR]: 0,
  [LINEARITHMIC]: 3.5,
};

function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den > 0 ? num / den : 0;
}

function fitError(ns: number[], logy: number[], m: Model): number {
  const r = logy.map((y, i) => y - m.logf(ns[i]));
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  return Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / r.length);
}

export function classify(
  ns: number[],
  values: number[],
  opts: { floor: number; maxRank?: number; stoppedEarly?: boolean },
): ComplexityGuess | null {
  if (ns.length < 2) return null;
  const pts = ns.map((n, i) => ({ n, v: values[i] })).filter((p) => p.v > 0);
  let above = pts.filter((p) => p.v >= opts.floor);

  if (above.length >= 2) {
    const tail = above.slice(-2);
    const tailSlope =
      Math.log(tail[1].v / tail[0].v) / Math.log(tail[1].n / tail[0].n);
    if (
      tailSlope > 4.5 ||
      (opts.stoppedEarly && tailSlope > 3.5 && above.length <= 3)
    ) {
      return {
        label: MODELS[7].label,
        rank: 7,
        exponent: Math.round(tailSlope * 100) / 100,
        confidence: tailSlope > 6 ? 'cao' : 'vừa',
      };
    }
  }

  const seg = (a: { n: number; v: number }, b: { n: number; v: number }) =>
    Math.log(b.v / a.v) / Math.log(b.n / a.n);
  while (
    above.length > 3 &&
    Math.abs(seg(above[0], above[1]) - seg(above[1], above[2])) > 0.5
  )
    above = above.slice(1);
  above = above.slice(-4);
  const exponent =
    above.length >= 2
      ? slope(
          above.map((p) => Math.log(p.n)),
          above.map((p) => Math.log(p.v)),
        )
      : 0;

  if (above.length === 2) {
    const k = exponent;
    const m =
      k < 0.4
        ? MODELS[0]
        : k < 1.5
          ? MODELS[3]
          : k < 2.5
            ? MODELS[5]
            : MODELS[6];
    return {
      label: m.label,
      rank: m.rank,
      exponent: Math.round(k * 100) / 100,
      confidence: 'thấp',
    };
  }

  if (above.length < 3) {
    return {
      label: SUBLINEAR,
      rank: 0,
      exponent: Math.round(exponent * 100) / 100,
      confidence: pts.length >= 4 ? 'vừa' : 'thấp',
    };
  }

  const xs = above.map((p) => p.n);
  const ly = above.map((p) => Math.log(p.v));
  const candidates = MODELS.slice(0, 7).filter(
    (m) => m.rank <= (opts.maxRank ?? 6),
  );
  const scored = candidates.map((m) => ({ m, err: fitError(xs, ly, m) }));
  const best = scored.reduce((a, b) => (b.err < a.err ? b : a));
  const pick =
    scored
      .filter((s) => s.m.rank < best.m.rank && s.err <= best.err * 1.15 + 0.02)
      .sort((a, b) => a.m.rank - b.m.rank)[0] ?? best;
  const err = pick.err;
  if (
    (pick.m.rank === 3 || pick.m.rank === 4) &&
    exponent >= 1.05 &&
    exponent < 1.16
  ) {
    return {
      label: LINEARITHMIC,
      rank: 3.5,
      exponent: Math.round(exponent * 100) / 100,
      confidence: err < 0.12 ? 'vừa' : 'thấp',
    };
  }
  return {
    label: pick.m.label,
    rank: pick.m.rank,
    exponent: Math.round(exponent * 100) / 100,
    confidence:
      err < 0.12 && above.length >= 4 ? 'cao' : err < 0.3 ? 'vừa' : 'thấp',
  };
}

const TIME_FLOOR_MS = 0.02;
const SPACE_FLOOR_BYTES = 2048;

export function estimateComplexity(
  points: ProbePoint[],
  sizeLabel: string,
  plannedSizes: number[],
): ComplexityEstimate | null {
  const ok = points.filter(
    (p) => !p.error && typeof p.ms === 'number' && Number.isFinite(p.ms),
  );
  if (ok.length < 2) return null;
  const lastPlanned = plannedSizes[plannedSizes.length - 1];
  const stoppedEarly = ok[ok.length - 1].n < lastPlanned;
  const ns = ok.map((p) => p.n);
  return {
    sizeLabel,
    time: classify(
      ns,
      ok.map((p) => p.ms as number),
      { floor: TIME_FLOOR_MS, stoppedEarly },
    ),
    space: classify(
      ns,
      ok.map((p) => (typeof p.bytes === 'number' ? p.bytes : 0)),
      { floor: SPACE_FLOOR_BYTES, maxRank: 5 },
    ),
    points: points.map((p) => ({
      n: p.n,
      ...(p.error
        ? { error: p.error }
        : { ms: Math.round((p.ms ?? 0) * 1000) / 1000, bytes: p.bytes ?? 0 }),
    })),
    stoppedEarly,
  };
}
