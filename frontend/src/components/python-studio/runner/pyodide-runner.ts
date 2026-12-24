import type { StudioPackage } from '@/lib/studio-lesson';
import { baoTai, mangYeu, tienTrinh } from '@/lib/tai-python';

import {
  DEFAULT_LIMITS,
  type RunLimits,
  type RunRequest,
  type RunResult,
  type Runner,
} from './types';

const WORKER_URL = '/static/js/studio-lesson.worker.js';

const TOO_SLOW_LOAD = 'Tải Python quá lâu. Kiểm tra kết nối mạng rồi thử lại.';
const TOO_SLOW_EXEC = 'Chương trình vượt giới hạn 5 giây. Kiểm tra vòng lặp vô hạn.';
const NO_RUNTIME = 'Không tải được bộ chạy Python. Kiểm tra kết nối rồi thử lại.';

function failed(error: string): RunResult {
  return { tests: [], output: '', error, duration: 0, version: '' };
}

export class PyodideRunner implements Runner {
  private worker: Worker | null = null;
  private phase: 'none' | 'warming' | 'idle' | 'running' = 'none';
  private kind: 'unknown' | 'reusable' | 'oneshot' = 'unknown';
  private prewarmed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private waitingForRuntime = false;
  private pending: {
    settle: (result: RunResult | null) => void;
    status?: (status: string) => void;
  } | null = null;
  private disposed = false;
  private daTai = 0;
  private daNho = new Set<StudioPackage>();
  private viec = 0;

  constructor(private readonly limits: RunLimits = DEFAULT_LIMITS) {}

  private packages: StudioPackage[] = [];

  prewarm(packages?: StudioPackage[]): void {
    if (packages) this.packages = packages;
    if (mangYeu()) return;
    if (this.worker && this.phase === 'idle' && this.kind === 'reusable' && packages?.length && !this.pending) {
      this.phase = 'warming';
      this.send({ code: '', tests: [], forbid: [], files: [], stdin: [], packages }, true);
      this.arm(this.limits.readyMs);
      return;
    }
    if (this.disposed || this.worker || this.pending) return;
    if (this.kind === 'oneshot' && this.prewarmed) return;
    this.prewarmed = true;
    this.spawn();
    this.phase = 'warming';
    this.send({ code: '', tests: [], forbid: [], files: [], stdin: [], packages: this.packages }, true);
    this.arm(this.limits.readyMs);
  }

  run(request: RunRequest, onStatus?: (status: string) => void): Promise<RunResult | null> {
    if (this.disposed) return Promise.resolve(null);
    if (request.packages) this.packages = request.packages;
    if (this.pending)
      return Promise.resolve(failed('Đang chạy một lượt khác — chờ xong rồi thử lại.'));

    const warm = this.worker !== null && this.phase === 'idle' && this.kind === 'reusable';
    const dangNapSan = this.worker !== null && this.phase === 'warming' && this.kind !== 'oneshot';
    if (dangNapSan) this.kind = 'reusable';
    if (!warm && !dangNapSan) {
      this.kill();
      this.spawn();
    }
    onStatus?.(warm ? 'Đang chạy và kiểm tra…' : 'Đang tải Python…');
    const promise = new Promise<RunResult | null>((resolve) => {
      this.pending = { settle: resolve, status: onStatus };
    });
    this.phase = 'running';
    this.send(request, false);
    this.arm(warm && !request.dataFiles?.length ? this.limits.execMs : this.limits.readyMs);
    if (!warm) baoTai(tienTrinh(this.daTai, this.packages));
    return promise;
  }

  cancel(): void {
    this.finish(null, '');
    this.kill();
    this.phase = 'none';
  }

  dispose(): void {
    this.disposed = true;
    this.finish(null);
    this.kill();
    this.phase = 'none';
  }

  private spawn() {
    const instance = new Worker(WORKER_URL, { type: 'module' });
    this.worker = instance;
    this.daTai = 0;
    this.daNho = new Set();
    instance.onmessage = ({ data }) => {
      if (this.worker !== instance) return;
      this.receive(data);
    };
    instance.onerror = () => {
      if (this.worker !== instance) return;
      if (this.pending) {
        this.finish(failed(NO_RUNTIME), '');
        this.kill();
        this.phase = 'none';
        return;
      }
      this.kill();
      this.phase = 'none';
    };
  }

  private send(request: RunRequest, warmup: boolean) {
    request.packages?.forEach((ten) => this.daNho.add(ten));
    this.worker?.postMessage({
      code: request.code,
      tests: request.tests,
      forbid: request.forbid,
      files: request.files,
      dataFiles: request.dataFiles ?? [],
      stdin: request.stdin ?? [],
      packages: request.packages ?? [],
      contract: request.contract ?? null,
      tienTrinh: true,
      viec: (this.viec += 1),
      ...(warmup ? { type: 'warmup' } : null),
    });
  }

  private receive(data: ({ type?: string; bytes?: number; boWorker?: boolean; viec?: number } & Partial<RunResult>) | null) {
    if (data?.viec !== undefined && data.viec !== this.viec) return;
    if (data?.type === 'progress') {
      const nhanThem = (data.bytes ?? 0) > this.daTai;
      this.daTai = data.bytes ?? 0;
      if (nhanThem && this.timer && this.waitingForRuntime) this.arm(this.limits.readyMs);
      if (this.pending && this.waitingForRuntime) baoTai(tienTrinh(this.daTai, this.packages));
      return;
    }
    if (data?.type === 'loading') {
      if (this.pending) {
        this.arm(this.limits.readyMs);
        this.pending.status?.('Đang tải thư viện (numpy/pandas…)…');
      }
      return;
    }
    if (data?.type === 'ready') {
      if (this.kind === 'unknown') this.kind = 'reusable';
      if (this.pending) {
        baoTai(null);
        this.arm(this.limits.execMs);
        this.pending.status?.('Đang chạy và kiểm tra…');
      }
      return;
    }
    if (data?.type === 'idle') {
      this.kind = 'reusable';
      if (!this.pending) {
        this.clearTimer();
        this.phase = 'idle';
        if (this.packages.some((ten) => !this.daNho.has(ten))) this.prewarm(this.packages);
      }
      return;
    }
    if (!this.pending) {
      if (!data?.error) this.kind = 'oneshot';
      this.clearTimer();
      this.kill();
      this.phase = 'none';
      return;
    }
    const result = (data ?? failed(NO_RUNTIME)) as RunResult;
    this.finish(result, result.version ? `CPython ${result.version}` : '');
    if (this.kind === 'reusable' && !data?.boWorker) {
      this.phase = 'idle';
    } else {
      this.kill();
      this.phase = 'none';
    }
  }

  private expire() {
    if (!this.pending) {
      this.kill();
      this.phase = 'none';
      return;
    }
    this.finish(failed(this.waitingForRuntime ? TOO_SLOW_LOAD : TOO_SLOW_EXEC), '');
    this.kill();
    this.phase = 'none';
    if (this.kind === 'reusable') this.prewarm();
  }

  private arm(ms: number) {
    this.clearTimer();
    this.waitingForRuntime = ms === this.limits.readyMs;
    this.timer = setTimeout(() => this.expire(), ms);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private finish(result: RunResult | null, status?: string) {
    this.clearTimer();
    const pending = this.pending;
    this.pending = null;
    if (!pending) return;
    baoTai(null);
    if (status !== undefined) pending.status?.(status);
    pending.settle(result);
  }

  private kill() {
    this.worker?.terminate();
    this.worker = null;
  }
}
