/**
 * Nơi THỰC SỰ chạy mã Python khi chấm Arena. Chọn bằng ARENA_GRADER_SANDBOX:
 *   - pyodide (mặc định): Pyodide trong worker_threads của chính backend — không cần Docker,
 *     dùng khi `npm run start:dev` trên máy dev.
 *   - docker: backend gọi thẳng `docker run` (máy chạy backend phải có Docker).
 *   - remote: gọi arena-runner (src/arena/runner/main.ts) qua HTTP; runner giữ docker.sock để
 *     backend không có quyền điều khiển Docker. Cách chạy trong docker-compose.yml.
 *
 * Cả ba phát cùng một luồng thông điệp (ready → defined|rejected → result… → done | fatal) nên
 * ArenaGraderService giữ nguyên máy trạng thái, giờ chặn và việc dựng lại khi một test treo.
 */
import * as path from 'path';
import { Worker } from 'worker_threads';
import {
  startArenaContainer,
  type ArenaJob,
  type ArenaSandboxOptions,
  type SandboxHandle,
  type SandboxHandlers,
} from './docker-sandbox';
import { HARNESS_PY } from './harness.py';
import { SandboxPool } from './sandbox-pool';
import { WORKER_SOURCE } from './worker-source';

export type SandboxKind = 'pyodide' | 'docker' | 'remote';

export interface GraderTransport {
  readonly kind: SandboxKind;
  /** null khi dùng được; ngược lại là lý do (để trả "Hệ thống chấm chưa sẵn sàng"). */
  unavailableReason(): string | null;
  start(job: ArenaJob, handlers: SandboxHandlers): SandboxHandle;
}

const RESOURCE_LIMITS = {
  maxOldGenerationSizeMb: 256,
  maxYoungGenerationSizeMb: 32,
  stackSizeMb: 4,
} as const;

export class PyodideTransport implements GraderTransport {
  readonly kind = 'pyodide' as const;
  private pyodidePath: string | null | undefined;

  private resolvePath(): string | null {
    if (this.pyodidePath === undefined) {
      try {
        this.pyodidePath = path.dirname(require.resolve('pyodide'));
      } catch {
        this.pyodidePath = null;
      }
    }
    return this.pyodidePath;
  }

  unavailableReason(): string | null {
    return this.resolvePath() ? null : 'Không tìm thấy pyodide';
  }

  start(job: ArenaJob, h: SandboxHandlers): SandboxHandle {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      env: {}, // không lộ DATABASE_URL/secret
      resourceLimits: { ...RESOURCE_LIMITS },
      stdout: true,
      stderr: true,
      workerData: {
        pyodidePath: this.resolvePath(),
        code: job.code,
        calls: job.calls,
        harness: HARNESS_PY,
      },
    });
    // Xả đầu ra worker (không in ra tiến trình chính, không tích luỹ).
    worker.stdout.on('data', () => undefined);
    worker.stderr.on('data', () => undefined);
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      h.onExit({ code: null, stderrTail: '' });
    };
    worker.on('message', (m: unknown) => {
      if (m && typeof m === 'object') h.onMessage(m as Record<string, unknown>);
    });
    worker.on('error', end);
    worker.on('exit', end);
    const stop = () => void worker.terminate().catch(() => undefined);
    return { stop, done: stop };
  }
}

export class DockerTransport implements GraderTransport {
  readonly kind = 'docker' as const;
  private pool: SandboxPool | null = null;
  /**
   * reuse: dùng container ấm (sandbox-pool.ts) thay vì tạo container mới mỗi bài; poolSize: số container
   * ấm (nên bằng số bài chấm song song).
   */
  constructor(
    private readonly opts: ArenaSandboxOptions & {
      reuse?: boolean;
      poolSize?: number;
      maxJobs?: number;
    } = {},
  ) {}
  unavailableReason(): string | null {
    return null; // thiếu Docker/image thì container báo lỗi ngay → loadFailed
  }
  start(job: ArenaJob, h: SandboxHandlers): SandboxHandle {
    if (!this.opts.reuse) return startArenaContainer(job, h, this.opts);
    if (!this.pool) {
      this.pool = new SandboxPool({
        ...this.opts,
        size: this.opts.poolSize ?? 4,
        maxJobs: this.opts.maxJobs,
      });
      this.pool.warm();
    }
    return this.pool.start(job, h);
  }
  close(): void {
    this.pool?.close();
  }
  stats() {
    return this.pool?.stats() ?? null;
  }
}

/** ARENA_SANDBOX_REUSE: '0' = mỗi bài một container mới (cách ly tối đa); còn lại = container ấm. */
export const sandboxReuse = (env: NodeJS.ProcessEnv = process.env) =>
  (env.ARENA_SANDBOX_REUSE ?? '1') !== '0';

/** Chờ arena-runner trả header tối đa ngần này (gồm cả thời gian xếp hàng ở runner ≤ 10 s). */
const CONNECT_TIMEOUT_MS = 15_000;

/** Gọi arena-runner: POST /grade, nhận NDJSON đúng các thông điệp trên. */
export class RemoteTransport implements GraderTransport {
  readonly kind = 'remote' as const;
  constructor(
    private readonly url: string,
    private readonly secret: string,
  ) {}

  unavailableReason(): string | null {
    return this.url && this.secret
      ? null
      : 'Thiếu ARENA_RUNNER_URL/ARENA_RUNNER_SECRET';
  }

  start(job: ArenaJob, h: SandboxHandlers): SandboxHandle {
    const ctrl = new AbortController();
    let ended = false;
    const end = (stderrTail: string, error?: 'BUSY' | 'UNREACHABLE') => {
      if (ended) return;
      ended = true;
      h.onExit({ code: null, stderrTail, ...(error ? { error } : {}) });
    };
    void (async () => {
      try {
        const res = await fetch(`${this.url.replace(/\/+$/, '')}/grade`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${this.secret}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(job),
          // Kết nối tới máy chấm ở xa (vd máy nhà qua đường hầm): không nối được trong 10 s thì coi như tắt.
          signal: AbortSignal.any([
            ctrl.signal,
            AbortSignal.timeout(CONNECT_TIMEOUT_MS),
          ]),
        });
        if (!res.ok || !res.body) {
          // 503 = runner bận (hàng đợi đầy). 502/504/521/522/523/530… = đường hầm / proxy không tới được runner.
          end(
            `arena-runner HTTP ${res.status}`,
            res.status === 503
              ? 'BUSY'
              : res.status >= 500
                ? 'UNREACHABLE'
                : undefined,
          );
          return;
        }
        const reader = res.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let i: number;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i);
            buf = buf.slice(i + 1);
            if (!line || ended) continue;
            try {
              const m: unknown = JSON.parse(line);
              if (m && typeof m === 'object')
                h.onMessage(m as Record<string, unknown>);
            } catch {
              /* bỏ qua */
            }
          }
        }
        end('');
      } catch (e) {
        // fetch ném lỗi: không kết nối được (DNS, từ chối, hết giờ) — trừ khi chính ta huỷ (stop()).
        if (ctrl.signal.aborted) end('aborted');
        else end(String((e as Error)?.message ?? e), 'UNREACHABLE');
      }
    })();
    return {
      stop: () => {
        ended = true;
        ctrl.abort(); // runner thấy kết nối đóng → giết container
      },
      // Đủ kết quả: đọc nốt luồng tới khi runner tự đóng (sau khi container ấm dọn xong), không cắt ngang.
      done: () => undefined,
    };
  }
}

/** Đọc ARENA_GRADER_SANDBOX (+ biến kèm theo) và dựng transport tương ứng. */
export function transportFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GraderTransport {
  const kind = (env.ARENA_GRADER_SANDBOX ?? 'pyodide').toLowerCase();
  if (kind === 'docker') {
    return new DockerTransport({
      image: env.ARENA_SANDBOX_IMAGE || undefined,
      memory: env.ARENA_SANDBOX_MEMORY || undefined,
      cpuset: env.ARENA_SANDBOX_CPUSET || undefined,
      reuse: sandboxReuse(env),
      poolSize: Math.min(
        64,
        Math.max(1, Number(env.ARENA_GRADER_CONCURRENCY) || 1),
      ),
    });
  }
  if (kind === 'remote') {
    return new RemoteTransport(
      env.ARENA_RUNNER_URL ?? '',
      env.ARENA_RUNNER_SECRET ?? '',
    );
  }
  return new PyodideTransport();
}
