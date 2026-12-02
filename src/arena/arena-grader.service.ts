import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { ArenaHttpError } from './arena.errors';
import { transportFromEnv, type GraderTransport } from './grader/transports';
import type { ArenaProblem } from './problems';
import { getProbe, type ProblemProbe } from './problems/probes';
import {
  estimateComplexity,
  type ComplexityEstimate,
  type ProbePoint,
} from './complexity';

/** Đo Big O: mỗi cỡ n tối đa PROBE_STEP_MS, cả lượt đo tối đa PROBE_TOTAL_MS (rồi dùng các điểm đã có). */
export const PROBE_STEP_MS = 3_000;
export const PROBE_TOTAL_MS = 8_000;

/** Token tuỳ chọn để test/module tự đưa transport; không có thì đọc ARENA_GRADER_SANDBOX. */
export const GRADER_TRANSPORT = Symbol('GRADER_TRANSPORT');

export const LOAD_TIMEOUT_MS = 15_000;
export const DEFINE_TIMEOUT_MS = 2_000;
export const TOTAL_TIMEOUT_MS = 30_000;
export const MAX_REBUILDS = 3;
export const MAX_QUEUE = 6;
export const MAX_TEXT = 200;

export interface PublicResult {
  index: number;
  passed: boolean;
  got?: string;
  error?: string;
}

export interface GradeResult {
  status: 'graded' | 'rejected' | 'error';
  message: string | null;
  passed: number;
  total: number;
  publicResults: PublicResult[];
  hiddenPassed: number;
  hiddenTotal: number;
  /** Số đo trên các test chạy xong (đúng hay sai đều tính). testCount < total: có test hết giờ/lỗi. */
  metrics?: {
    totalRunMs: number;
    peakPythonBytes: number;
    testCount: number;
    total: number;
  };
  /** Big O do máy đo (chỉ khi không có đáp án sai và chấm bằng sandbox Docker). */
  complexity?: ComplexityEstimate;
  /** Mọi test không đạt đều do quá giờ (không có đáp án sai). Chỉ dùng nội bộ, không lưu. */
  onlyTimeouts?: boolean;
  /** Nên đo Big O bài này (ArenaService gọi measure() ở nền). */
  probeEligible?: boolean;
}

interface CallResult {
  ok: boolean;
  json?: string;
  repr?: string;
  error?: string;
  elapsedMs?: number;
  peakPythonBytes?: number;
}

function isMeasurement(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

type WorkerEnd =
  | { kind: 'done' }
  | { kind: 'rejected'; message: string }
  | { kind: 'defineError'; message: string }
  | { kind: 'defineTimeout' }
  | { kind: 'loadFailed' }
  | { kind: 'busy' }
  | { kind: 'offline' }
  | { kind: 'callTimeout' }
  | { kind: 'totalTimeout' }
  | { kind: 'crash' };

/** So sánh sâu nghiêm ngặt giữa hai giá trị JSON (kiểu phải khớp: true ≠ 1). */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === null || b === null) return a === b;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((x, i) => jsonEqual(x, b[i]));
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b as object);
    if (ka.length !== kb.length) return false;
    return ka.every(
      (k) =>
        Object.prototype.hasOwnProperty.call(b, k) &&
        jsonEqual(
          (a as Record<string, unknown>)[k],
          (b as Record<string, unknown>)[k],
        ),
    );
  }
  return a === b;
}

function cut(s: string | undefined): string | undefined {
  return s === undefined ? undefined : s.slice(0, MAX_TEXT);
}

/**
 * Chấm bài trong worker_threads + Pyodide. Mỗi lần chấm một worker mới; parent
 * đếm giờ và terminate(). `expected` KHÔNG BAO GIỜ được đưa vào worker.
 * Bán đồng thời: tối đa ARENA_GRADER_CONCURRENCY (mặc định 1), hàng đợi ≤ 6.
 */
@Injectable()
export class ArenaGraderService {
  private active = 0;
  private readonly waiters: Array<() => void> = [];
  private readonly log = new Logger(ArenaGraderService.name);
  readonly transport: GraderTransport;

  constructor(
    @Optional() @Inject(GRADER_TRANSPORT) transport?: GraderTransport,
  ) {
    this.transport = transport ?? transportFromEnv();
  }

  isEnabled(): boolean {
    return (
      (process.env.ARENA_GRADER_ENABLED ?? 'true').toLowerCase() !== 'false'
    );
  }

  /** Số bài chấm cùng lúc (1–64). Chế độ remote: số request đang mở tới arena-runner. */
  private concurrency(): number {
    const n = Number(process.env.ARENA_GRADER_CONCURRENCY ?? 1);
    return Number.isInteger(n) && n >= 1 && n <= 64 ? n : 1;
  }

  /**
   * Số bài được xếp hàng (mặc định MAX_QUEUE = 6, tối đa 1000; ARENA_GRADER_QUEUE). Dù hàng dài bao
   * nhiêu, mỗi bài chỉ chờ tối đa MAX_QUEUE × TOTAL_TIMEOUT_MS rồi nhận GRADER_BUSY — nên
   * PENDING_GRACE_MS (tính theo MAX_QUEUE) vẫn là trần thời gian một bài nằm ở trạng thái đang chấm.
   */
  private queueMax(): number {
    const n = Number(process.env.ARENA_GRADER_QUEUE ?? MAX_QUEUE);
    return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : MAX_QUEUE;
  }

  private busy(): ArenaHttpError {
    return new ArenaHttpError(
      HttpStatus.SERVICE_UNAVAILABLE,
      'GRADER_BUSY',
      'Hệ thống chấm đang bận, thử lại sau',
    );
  }

  /**
   * Bộ chấm có nhận bài được không (bật + transport dùng được). Khác assertAvailable: không tính chuyện
   * hàng đợi đầy, vì "đang bận" là tạm thời còn "chưa cấu hình" thì không. Giao diện dùng để khoá đúng
   * các nút đấu code online thay vì để người chơi ghép xong mới nhận 503.
   */
  isReady(): boolean {
    return this.isEnabled() && !this.transport.unavailableReason();
  }

  /** Kiểm tra nhanh trước khi nhận bài (không giữ chỗ). */
  assertAvailable(): void {
    if (!this.isEnabled()) {
      throw new ArenaHttpError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'GRADER_DISABLED',
        'Hệ thống chấm bài đang tạm tắt',
      );
    }
    // Bộ chấm chưa dùng được (vd mặc định pyodide mà máy không có gói pyodide, hoặc thiếu URL/secret runner):
    // từ chối TRƯỚC khi ghi bài nộp. Nếu để run() trả status 'error' thì bài vẫn bị tính một lượt và khởi
    // động giãn cách 10 giây — người chơi bấm lại vài lần là mất hết 10 lượt dù chưa bài nào được chấm.
    const why = this.transport.unavailableReason();
    if (why) {
      throw new ArenaHttpError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'GRADER_OFFLINE',
        'Hệ thống chấm chưa sẵn sàng',
      );
    }
    if (
      this.active >= this.concurrency() &&
      this.waiters.length >= this.queueMax()
    ) {
      throw this.busy();
    }
  }

  private async acquire(): Promise<void> {
    this.assertAvailable();
    if (this.active < this.concurrency()) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const i = this.waiters.indexOf(wake);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(this.busy());
      }, MAX_QUEUE * TOTAL_TIMEOUT_MS);
      timer.unref?.();
      const wake = () => {
        clearTimeout(timer);
        resolve();
      };
      this.waiters.push(wake);
    });
  }

  private release(): void {
    const next = this.waiters.shift();
    if (next)
      next(); // chuyển nguyên suất cho người chờ
    else this.active--;
  }

  async grade(code: string, problem: ArenaProblem): Promise<GradeResult> {
    await this.acquire();
    try {
      const result = await this.run(code, problem);
      // Đáng đo Big O khi bài ĐÚNG mọi test nó chạy kịp: đúng hết, hoặc chỉ trượt vì quá giờ (O(n²), đệ
      // quy thuần… — chính những bài này mới cần biết vì sao chậm). Việc đo do measure() làm khi trận kết
      // thúc (ArenaService.measureMatch), không giữ chỗ chấm.
      result.probeEligible =
        !!getProbe(problem.id) &&
        this.complexityEnabled() &&
        result.status === 'graded' &&
        result.total > 0 &&
        result.onlyTimeouts === true;
      return result;
    } finally {
      this.release();
    }
  }

  private probesInFlight = 0;
  private readonly probeWaiters: Array<() => void> = [];

  /**
   * Đo Big O một bài (ArenaService gọi khi TRẬN KẾT THÚC, cho bài tốt nhất của mỗi bên). Tối đa
   * ARENA_COMPLEXITY_CONCURRENCY lượt đo cùng lúc mỗi backend (mặc định 4); 'skipped' khi arena-runner hết
   * chỗ (người gọi thử lại sau).
   */
  async measure(
    code: string,
    problem: ArenaProblem,
  ): Promise<ComplexityEstimate | 'skipped' | null> {
    const probe = getProbe(problem.id);
    if (!probe || !this.complexityEnabled()) return null;
    const limit = Math.max(
      1,
      Math.min(16, Number(process.env.ARENA_COMPLEXITY_CONCURRENCY) || 4),
    );
    if (this.probesInFlight >= limit)
      await new Promise<void>((r) => this.probeWaiters.push(r));
    else this.probesInFlight++;
    try {
      const est = await this.measureComplexity(code, probe);
      return est === 'busy' ? 'skipped' : est;
    } catch {
      return null;
    } finally {
      const next = this.probeWaiters.shift();
      if (next)
        next(); // chuyển nguyên suất đo
      else this.probesInFlight--;
    }
  }

  /** Máy đo Big O: cần chấm bằng sandbox Docker (driver Python có vòng đo); tắt bằng ARENA_COMPLEXITY=0. */
  private complexityEnabled(): boolean {
    return (
      this.transport.kind !== 'pyodide' &&
      (process.env.ARENA_COMPLEXITY ?? '1') !== '0'
    );
  }

  /** Chạy solve() với đầu vào lớn dần trong sandbox (probes.ts), rồi ước lượng Big O thời gian/bộ nhớ. */
  private measureComplexity(
    code: string,
    probe: ProblemProbe,
  ): Promise<ComplexityEstimate | null | 'busy'> {
    return new Promise((resolve) => {
      const points: ProbePoint[] = [];
      let settled = false;
      let busy = false;
      let step: NodeJS.Timeout | undefined;
      // eslint-disable-next-line prefer-const -- `let` CỐ Ý: callback của transport có thể chạy NGAY trong lúc start() (vd lỗi kết nối tức thì); với `const` đó là ReferenceError (TDZ), với `let` thì là undefined và `?.` bỏ qua.
      let handle: { stop: () => void; done?: () => void } | undefined;
      const finish = (normal: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(step);
        clearTimeout(total);
        if (normal && handle?.done) handle.done();
        else handle?.stop(); // quá giờ giữa chừng: giết sandbox, dùng các điểm đã đo
        resolve(
          busy && !points.length
            ? 'busy'
            : estimateComplexity(points, probe.label, probe.sizes),
        );
      };
      const arm = (ms: number) => {
        clearTimeout(step);
        step = setTimeout(() => finish(false), ms);
      };
      const total = setTimeout(() => finish(false), PROBE_TOTAL_MS);
      arm(LOAD_TIMEOUT_MS);
      handle = this.transport.start(
        { code, calls: [], probe: { py: probe.py, sizes: probe.sizes } },
        {
          onMessage: (m) => {
            if (settled) return;
            if (m.type === 'probe' && typeof m.n === 'number') {
              points.push({
                n: m.n,
                ...(typeof m.error === 'string'
                  ? { error: m.error }
                  : {
                      ms: isMeasurement(m.ms) ? m.ms : undefined,
                      bytes: isMeasurement(m.bytes) ? m.bytes : undefined,
                    }),
              });
              arm(PROBE_STEP_MS);
            } else if (m.type === 'ready' || m.type === 'defined') {
              arm(PROBE_STEP_MS);
            } else if (m.type === 'done') {
              finish(true);
            } else if (m.type === 'rejected' || m.type === 'fatal') {
              finish(m.type === 'rejected');
            }
          },
          onExit: (e) => {
            if (e.error === 'BUSY') busy = true;
            finish(false);
          },
        },
      );
      if (settled) handle.stop();
    });
  }

  private async run(code: string, problem: ArenaProblem): Promise<GradeResult> {
    const tests = [...problem.publicTests, ...problem.hiddenTests];
    const publicCount = problem.publicTests.length;
    const total = tests.length;
    const base = (
      status: GradeResult['status'],
      message: string,
    ): GradeResult => ({
      status,
      message,
      passed: 0,
      total,
      publicResults: [],
      hiddenPassed: 0,
      hiddenTotal: total - publicCount,
    });

    const unavailable = this.transport.unavailableReason();
    if (unavailable) {
      this.log.error(
        `Bộ chấm (${this.transport.kind}) chưa sẵn sàng: ${unavailable}`,
      );
      return base('error', 'Hệ thống chấm chưa sẵn sàng');
    }

    const results: Array<CallResult | undefined> = Array.from({
      length: total,
    });
    const startedAt = Date.now();
    const totalDeadline = startedAt + TOTAL_TIMEOUT_MS;
    let next = 0;
    let rebuilds = 0;
    let firstRun = true;

    while (next < total) {
      const calls = tests
        .slice(next)
        .map((t, i) => ({ index: next + i, args: t.args })); // chỉ args
      const end = await this.runWorker({
        code,
        calls,
        perTestMs: problem.perTestMs,
        totalDeadline,
        onResult: (index, r) => {
          results[index] = r;
          next = Math.max(next, index + 1);
        },
      });

      if (end.kind === 'done') break;
      // arena-runner hết chỗ (đã chờ trong hàng của nó): không chấm, không tính lượt nộp.
      if (end.kind === 'busy') throw this.busy();
      // Không liên lạc được máy chấm (vd máy nhà chạy arena-runner đang tắt): không chấm, không tính lượt.
      if (end.kind === 'offline') {
        throw new ArenaHttpError(
          HttpStatus.SERVICE_UNAVAILABLE,
          'GRADER_OFFLINE',
          'Máy chấm bài đang tắt hoặc mất kết nối, thử lại sau',
        );
      }
      if (end.kind === 'rejected') return base('rejected', end.message);
      if (firstRun && next === 0) {
        // Chưa chấm được test nào: lỗi ở pha nạp/khai báo.
        if (end.kind === 'defineError') return base('error', end.message);
        if (end.kind === 'defineTimeout') {
          return base('error', 'Quá thời gian khi chạy mã khai báo');
        }
        if (end.kind === 'loadFailed') {
          return base('error', 'Hệ thống chấm gặp sự cố, hãy thử lại');
        }
      }
      firstRun = false;
      if (end.kind === 'defineError' || end.kind === 'defineTimeout') {
        // Dựng lại worker (lần sau) mà mã khai báo lỗi/quá giờ: các test còn lại sai.
        for (let i = next; i < total; i++)
          results[i] = { ok: false, error: 'TIMEOUT' };
        break;
      }
      if (end.kind === 'totalTimeout') {
        for (let i = next; i < total; i++)
          results[i] = { ok: false, error: 'TIMEOUT' };
        break;
      }
      if (end.kind === 'loadFailed') {
        for (let i = next; i < total; i++)
          results[i] = { ok: false, error: 'CRASH' };
        break;
      }
      // callTimeout | crash: test đang chạy hỏng, dựng worker mới cho phần còn lại.
      results[next] = {
        ok: false,
        error: end.kind === 'callTimeout' ? 'TIMEOUT' : 'CRASH',
      };
      next += 1;
      rebuilds += 1;
      if (rebuilds > MAX_REBUILDS) {
        for (let i = next; i < total; i++)
          results[i] = { ok: false, error: 'TIMEOUT' };
        break;
      }
    }

    let passed = 0;
    let hiddenPassed = 0;
    let wrong = 0;
    const publicResults: PublicResult[] = [];
    tests.forEach((t, i) => {
      const r = results[i] ?? { ok: false, error: 'TIMEOUT' };
      if (!(r.ok === false && r.error === 'TIMEOUT')) wrong++; // tạm đếm mọi kết quả không phải quá giờ
      let good = false;
      if (r.ok && typeof r.json === 'string') {
        try {
          good = jsonEqual(JSON.parse(r.json), t.expected);
        } catch {
          good = false;
        }
      }
      if (good) {
        passed++;
        wrong--;
      }
      if (i < publicCount) {
        const item: PublicResult = { index: i, passed: good };
        const got = cut(r.repr);
        const error = cut(r.error);
        if (got !== undefined) item.got = got;
        if (error !== undefined && !good) item.error = error;
        publicResults.push(item);
      } else if (good) {
        hiddenPassed++;
      }
    });

    // Số đo trên mọi test chạy xong — kể cả trả sai — để người chơi luôn thấy bài mình tốn bao nhiêu.
    // Test hết giờ / lỗi không có số đo → testCount < total; phân định thắng thua chỉ dùng số đo đủ bộ.
    const metrics = { totalRunMs: 0, peakPythonBytes: 0, testCount: 0, total };
    for (const r of results) {
      if (!isMeasurement(r?.elapsedMs) || !isMeasurement(r?.peakPythonBytes))
        continue;
      metrics.totalRunMs += r.elapsedMs;
      metrics.peakPythonBytes = Math.max(
        metrics.peakPythonBytes,
        r.peakPythonBytes,
      );
      metrics.testCount++;
    }

    return {
      status: 'graded',
      message: null,
      passed,
      total,
      publicResults,
      hiddenPassed,
      hiddenTotal: total - publicCount,
      onlyTimeouts: wrong === 0,
      ...(metrics.testCount > 0 ? { metrics } : {}),
    };
  }

  private runWorker(opts: {
    code: string;
    calls: Array<{ index: number; args: unknown[] }>;
    perTestMs: number;
    totalDeadline: number;
    onResult: (index: number, r: CallResult) => void;
  }): Promise<WorkerEnd> {
    return new Promise<WorkerEnd>((resolve) => {
      let settled = false;
      let timer: NodeJS.Timeout | undefined;
      let phase: 'load' | 'define' | 'call' = 'load';

      const finish = (end: WorkerEnd) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        // Kết thúc bình thường thì để sandbox tự hoàn tất (container ấm còn dọn dẹp); còn lại thì giết.
        const normal =
          end.kind === 'done' ||
          end.kind === 'rejected' ||
          end.kind === 'defineError';
        if (normal && handle?.done) handle.done();
        else handle?.stop();
        resolve(end);
      };

      const arm = (ms: number) => {
        if (timer) clearTimeout(timer);
        const remaining = opts.totalDeadline - Date.now();
        timer = setTimeout(
          () => {
            if (Date.now() >= opts.totalDeadline) {
              finish({ kind: 'totalTimeout' });
            } else if (phase === 'load') {
              finish({ kind: 'loadFailed' });
            } else if (phase === 'define') {
              finish({ kind: 'defineTimeout' });
            } else {
              finish({ kind: 'callTimeout' });
            }
          },
          Math.max(1, Math.min(ms, remaining)),
        );
      };

      arm(LOAD_TIMEOUT_MS);

      const onMessage = (m: Record<string, unknown>) => {
        if (settled || !m || typeof m !== 'object') return;
        switch (m.type) {
          case 'ready':
            phase = 'define';
            arm(DEFINE_TIMEOUT_MS);
            break;
          case 'rejected':
            finish({
              kind: 'rejected',
              message: String(m.message).slice(0, 300),
            });
            break;
          case 'defined':
            if (typeof m.error === 'string') {
              finish({ kind: 'defineError', message: m.error.slice(0, 300) });
            } else {
              phase = 'call';
              arm(opts.perTestMs);
            }
            break;
          case 'result': {
            const index = m.index;
            if (typeof index !== 'number') break;
            opts.onResult(index, {
              ok: m.ok === true,
              json: typeof m.json === 'string' ? m.json : undefined,
              repr: typeof m.repr === 'string' ? m.repr : undefined,
              error: typeof m.error === 'string' ? m.error : undefined,
              elapsedMs: isMeasurement(m.elapsedMs) ? m.elapsedMs : undefined,
              peakPythonBytes: isMeasurement(m.peakPythonBytes)
                ? m.peakPythonBytes
                : undefined,
            });
            arm(opts.perTestMs);
            break;
          }
          case 'done':
            finish({ kind: 'done' });
            break;
          case 'fatal':
            finish(
              phase === 'call' ? { kind: 'crash' } : { kind: 'loadFailed' },
            );
            break;
          default:
            break;
        }
      };
      // eslint-disable-next-line prefer-const -- `let` CỐ Ý: callback của transport có thể chạy NGAY trong lúc start() (vd lỗi kết nối tức thì); với `const` đó là ReferenceError (TDZ), với `let` thì là undefined và `?.` bỏ qua.
      let handle: { stop: () => void; done?: () => void } | undefined;
      handle = this.transport.start(
        { code: opts.code, calls: opts.calls },
        {
          onMessage,
          onExit: (e) => {
            if (!settled && phase === 'load' && e.error === 'BUSY') {
              finish({ kind: 'busy' });
              return;
            }
            if (!settled && phase === 'load' && e.error === 'UNREACHABLE') {
              finish({ kind: 'offline' });
              return;
            }
            if (!settled && phase === 'load' && e.stderrTail) {
              this.log.warn(
                `Sandbox ${this.transport.kind} dừng khi đang nạp: ${e.error ?? ''} ${e.stderrTail.slice(-300)}`,
              );
            }
            finish(
              phase === 'call' ? { kind: 'crash' } : { kind: 'loadFailed' },
            );
          },
        },
      );
      if (settled) handle.stop(); // transport báo lỗi đồng bộ ngay trong start()
    });
  }
}
