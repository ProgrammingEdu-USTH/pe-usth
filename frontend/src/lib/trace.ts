export type TraceValue =
  | { t: 'prim'; r: string }
  | { t: 'str'; r: string; trunc?: true; n?: number }
  | { t: 'bytes'; r: string; n: number }
  | {
      t: 'list' | 'tuple' | 'set' | 'frozenset';
      items: TraceValue[];
      n: number;
      more?: true;
    }
  | { t: 'dict'; items: [TraceValue, TraceValue][]; n: number; more?: true }
  | { t: 'obj'; cls: string; attrs: [string, TraceValue][]; n: number; more?: true }
  | { t: 'fn'; name: string; cls: string }
  | { t: 'cls'; name: string }
  | { t: 'cycle' }
  | { t: 'depth' }
  | { t: 'opaque'; cls: string; r: string };

export type TraceFrame = {
  name: string;
  line: number;
  locals: [string, TraceValue][];
};

export type TraceStep = {
  i: number;
  line: number;
  event: 'line' | 'call' | 'return' | 'exception';
  frames: TraceFrame[];
  framesElided?: number;
  out: number;
  err: number;
  ret?: TraceValue;
  exc?: { type: string; message: string };
};

export type TraceStopReason =
  | 'done'
  | 'error'
  | 'step-limit'
  | 'byte-limit'
  | 'time-limit'
  | 'tracer-error';

export type TraceDocument = {
  v: 1;
  steps: TraceStep[];
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  stopReason: TraceStopReason;
  error: {
    type: string;
    message: string;
    line: number | null;
    traceback: string;
  } | null;
  stats: {
    steps: number;
    events: number;
    elapsedMs: number;
    valuesTruncated: number;
  };
  limits: {
    maxSteps: number;
    maxStringChars: number;
    maxItems: number;
    maxOutputChars: number;
    timeBudgetMs: number;
  };
};

export type TraceRunInfo = {
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  queuedMs: number;
};

export type TraceResponse = { trace: TraceDocument; run: TraceRunInfo };

export const TRACE_COST_NOTE =
  'Máy chạy chương trình một lần, ghi lại từng dòng rồi cho bạn tua lại: dòng nào đang chạy, biến nào vừa đổi. '
  + 'Vì phải ghi nên nó chậm hơn bấm Chạy, chỉ ghi được một số bước đầu, và không dùng được input() hay mạng.';

export const EVENT_LABELS: Record<TraceStep['event'], string> = {
  call: 'vào hàm',
  line: 'dòng',
  return: 'trả về',
  exception: 'ngoại lệ',
};

export function stopNotice(
  doc: TraceDocument,
): { kind: 'info' | 'warn' | 'error'; text: string } | null {
  const max = doc.limits.maxSteps;
  switch (doc.stopReason) {
    case 'done':
      return null;
    case 'error':
      return {
        kind: 'error',
        text: doc.error
          ? `Chương trình dừng vì ${doc.error.type}`
            + (doc.error.line ? ` ở dòng ${doc.error.line}` : '')
            + `: ${doc.error.message}`
          : 'Chương trình dừng vì một ngoại lệ chưa được bắt.',
      };
    case 'step-limit':
      return {
        kind: 'warn',
        text: `Vết dừng ở ${max} bước đầu tiên (chương trình chạy nhiều bước hơn thế). `
          + 'Chương trình VẪN chạy tới hết nên đầu ra bên dưới là đầy đủ — chỉ phần '
          + 'bước từng dòng là dừng sớm. Muốn xem hết thì giảm số vòng lặp.',
      };
    case 'byte-limit':
      return {
        kind: 'warn',
        text: 'Vết đã quá lớn để gửi về (dữ liệu trong các biến quá nặng) nên dừng '
          + 'sớm. Thử lại với dữ liệu nhỏ hơn.',
      };
    case 'time-limit':
      return {
        kind: 'warn',
        text: `Hết thời gian dành cho một lượt ghi vết (${Math.round(
          doc.limits.timeBudgetMs / 1000,
        )} giây). Ghi vết chậm hơn chạy thường; chương trình có thể còn đang lặp.`,
      };
    case 'tracer-error':
      return {
        kind: 'error',
        text: 'Không dựng được vết cho lần chạy này. Nút “Chạy” vẫn dùng được bình thường.',
      };
  }
}

export function outputAt(
  doc: TraceDocument,
  index: number,
): { stdout: string; stderr: string } {
  const step = doc.steps[index];
  if (!step) return { stdout: doc.stdout, stderr: doc.stderr };
  return {
    stdout: doc.stdout.slice(0, step.out),
    stderr: doc.stderr.slice(0, step.err),
  };
}

export function changedNames(prev: TraceStep | undefined, next: TraceStep): Set<string> {
  const changed = new Set<string>();
  const top = next.frames[next.frames.length - 1];
  if (!top) return changed;
  const before =
    prev && prev.frames.length === next.frames.length
      ? prev.frames[prev.frames.length - 1]
      : undefined;
  if (!before) return changed;
  const old = new Map(before.locals.map(([k, v]) => [k, JSON.stringify(v)]));
  for (const [name, value] of top.locals) {
    if (old.get(name) !== JSON.stringify(value)) changed.add(name);
  }
  return changed;
}

export function outputDelta(
  doc: TraceDocument,
  index: number,
): { seen: string; fresh: string } {
  const { stdout } = outputAt(doc, index);
  if (index <= 0) return { seen: stdout, fresh: '' };
  const before = outputAt(doc, index - 1).stdout;
  if (!stdout.startsWith(before)) return { seen: stdout, fresh: '' };
  return { seen: before, fresh: stdout.slice(before.length) };
}

function depthOf(step: TraceStep): number {
  return step.frames.length + (step.framesElided ?? 0);
}

export function stackDelta(
  prev: TraceStep | undefined,
  next: TraceStep,
): { pushed: TraceFrame[]; popped: TraceFrame[] } {
  if (!prev) return { pushed: [], popped: [] };
  const before = depthOf(prev);
  const after = depthOf(next);
  if (after > before) {
    const n = Math.min(after - before, next.frames.length);
    return { pushed: next.frames.slice(next.frames.length - n), popped: [] };
  }
  if (after < before) {
    const n = Math.min(before - after, prev.frames.length);
    return { pushed: [], popped: prev.frames.slice(prev.frames.length - n) };
  }
  return { pushed: [], popped: [] };
}

export const AUTOPLAY_INTERVAL_MS = 460;

const MOTION_MIN_MS = 60;
const MOTION_MAX_MS = 220;

export type StepMotionKind =
  | 'none'
  | 'hold'
  | 'step'
  | 'back'
  | 'jump'
  | 'call'
  | 'return';

export type StepMotion = {
  kind: StepMotionKind;
  lines: number;
  durationMs: number;
  easing: string;
  travel: boolean;
};

export function stepMotion(
  prev: TraceStep | undefined,
  next: TraceStep,
  opts: { reduced?: boolean; paceMs?: number } = {},
): StepMotion {
  const lines = prev ? Math.abs(next.line - prev.line) : 0;
  const kind = motionKind(prev, next);
  const travel = kind === 'call' || kind === 'return' || lines >= 2;

  let durationMs = 0;
  if (kind !== 'none' && kind !== 'hold') {
    durationMs = 110 + 14 * Math.min(lines, 8);
    if (kind === 'call' || kind === 'return') durationMs = Math.max(durationMs, 170);
    durationMs = Math.min(MOTION_MAX_MS, Math.max(MOTION_MIN_MS, durationMs));
    const pace = opts.paceMs;
    if (pace !== undefined && Number.isFinite(pace) && pace > 0) {
      durationMs = Math.min(durationMs, Math.max(MOTION_MIN_MS, Math.round(pace * 0.6)));
    }
  }
  if (opts.reduced) durationMs = 0;

  return {
    kind,
    lines,
    durationMs,
    easing: travel ? 'cubic-bezier(.65, 0, .35, 1)' : 'cubic-bezier(.33, 1, .68, 1)',
    travel,
  };
}

function motionKind(prev: TraceStep | undefined, next: TraceStep): StepMotionKind {
  if (!prev) return 'none';
  const before = depthOf(prev);
  const after = depthOf(next);
  if (after > before) return 'call';
  if (after < before) return 'return';
  if (next.line === prev.line) return 'hold';
  if (next.line === prev.line + 1) return 'step';
  if (next.line < prev.line) return 'back';
  return 'jump';
}

const INLINE_CAP = 120;

export function formatValue(v: TraceValue, depth = 0): string {
  switch (v.t) {
    case 'prim':
      return v.r;
    case 'str': {
      const body = JSON.stringify(v.r).slice(1, -1);
      return v.trunc ? `'${body}…' (${v.n} ký tự)` : `'${body}'`;
    }
    case 'bytes':
      return v.r;
    case 'cycle':
      return '… (tự tham chiếu)';
    case 'depth':
      return '…';
    case 'fn':
      return `<hàm ${v.name}>`;
    case 'cls':
      return `<lớp ${v.name}>`;
    case 'opaque':
      return v.r;
    case 'list':
    case 'tuple':
    case 'set':
    case 'frozenset': {
      const [open, close] =
        v.t === 'list' ? ['[', ']'] : v.t === 'tuple' ? ['(', ')'] : ['{', '}'];
      const parts = v.items.map((x) => formatValue(x, depth + 1));
      if (v.more) parts.push(`… ${v.n} phần tử`);
      if (v.t === 'set' && v.items.length === 0 && !v.more) return 'set()';
      return clipInline(`${open}${parts.join(', ')}${close}`);
    }
    case 'dict': {
      const parts = v.items.map(
        ([k, val]) => `${formatValue(k, depth + 1)}: ${formatValue(val, depth + 1)}`,
      );
      if (v.more) parts.push(`… ${v.n} cặp`);
      return clipInline(`{${parts.join(', ')}}`);
    }
    case 'obj': {
      const parts = v.attrs.map(([k, val]) => `${k}=${formatValue(val, depth + 1)}`);
      if (v.more) parts.push(`… ${v.n} thuộc tính`);
      return clipInline(`${v.cls}(${parts.join(', ')})`);
    }
  }
}

function clipInline(s: string): string {
  return s.length > INLINE_CAP ? `${s.slice(0, INLINE_CAP)}…` : s;
}

export function nextIndex(
  current: number,
  total: number,
  move: 'first' | 'prev' | 'next' | 'last',
): number {
  if (total === 0) return 0;
  switch (move) {
    case 'first':
      return 0;
    case 'last':
      return total - 1;
    case 'prev':
      return Math.max(0, current - 1);
    case 'next':
      return Math.min(total - 1, current + 1);
  }
}
