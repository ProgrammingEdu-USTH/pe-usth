import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  buildDockerArgs,
  harnessFor,
  killContainer,
  type ArenaJob,
  type ArenaSandboxOptions,
  type SandboxExit,
  type SandboxHandle,
  type SandboxHandlers,
} from './docker-sandbox';

const MAX_STDOUT_BYTES = 32 * 1024 * 1024;
const JOB_WATCHDOG_MS = 60_000;
const WAIT_FOR_IDLE_MS = 1_000;
const STDERR_TAIL = 2048;

interface Job {
  nonce: string;
  handlers: SandboxHandlers;
  ended: boolean;
}

interface PooledContainer {
  name: string;
  proc: ChildProcess;
  jobs: number;
  alive: boolean;
  current: Job | null;
}

export interface SandboxPoolOptions extends ArenaSandboxOptions {
  size: number;
  maxJobs?: number;
}

export class SandboxPool {
  private readonly idle: PooledContainer[] = [];
  private readonly all = new Set<PooledContainer>();
  private closed = false;
  private created = 0;
  private recycled = 0;
  private killed = 0;
  private readonly waiting: Array<(c: PooledContainer | null) => void> = [];

  constructor(private readonly opts: SandboxPoolOptions) {}

  stats() {
    return {
      size: this.opts.size,
      alive: this.all.size,
      idle: this.idle.length,
      waiting: this.waiting.length,
      created: this.created,
      recycled: this.recycled,
      killed: this.killed,
    };
  }

  warm(): void {
    while (!this.closed && this.all.size < this.opts.size)
      this.offer(this.spawn());
  }

  close(): void {
    this.closed = true;
    for (const w of this.waiting.splice(0)) w(null);
    for (const c of [...this.all]) this.kill(c);
  }

  private offer(c: PooledContainer): void {
    const w = this.waiting.shift();
    if (w) w(c);
    else this.idle.push(c);
  }

  start(
    job: ArenaJob,
    handlers: SandboxHandlers,
    harness: string = harnessFor(job),
  ): SandboxHandle {
    let c = this.idle.pop();
    while (c && !c.alive) c = this.idle.pop();
    if (c || this.all.size < this.opts.size || this.closed)
      return this.run(c ?? this.spawn(), job, handlers, harness);

    let inner: SandboxHandle | null = null;
    let cancelled = false;
    const go = (got: PooledContainer | null) => {
      clearTimeout(timer);
      const i = this.waiting.indexOf(go);
      if (i >= 0) this.waiting.splice(i, 1);
      if (cancelled) {
        if (got?.alive) this.offer(got);
        return;
      }
      inner = this.run(got?.alive ? got : this.spawn(), job, handlers, harness);
    };
    const timer = setTimeout(() => go(null), WAIT_FOR_IDLE_MS);
    this.waiting.push(go);
    return {
      stop: () => {
        if (inner) inner.stop();
        else cancelled = true;
      },
      done: () => inner?.done?.(),
    };
  }

  private run(
    c: PooledContainer,
    job: ArenaJob,
    handlers: SandboxHandlers,
    harness: string,
  ): SandboxHandle {
    const cur: Job = {
      nonce: `@${randomBytes(12).toString('hex')}@`,
      handlers,
      ended: false,
    };
    c.current = cur;
    c.jobs++;
    c.proc.stdin?.write(
      JSON.stringify({
        nonce: cur.nonce,
        harness,
        code: job.code,
        calls: job.calls,
        probe: job.probe,
      }) + '\n',
    );
    const box = c;
    const watchdog = setTimeout(() => {
      if (!cur.ended) {
        this.killed++;
        this.kill(box);
      }
    }, JOB_WATCHDOG_MS);
    watchdog.unref?.();
    const prevExit = handlers.onExit;
    cur.handlers = {
      ...handlers,
      onExit: (e) => {
        clearTimeout(watchdog);
        prevExit(e);
      },
    };
    return {
      stop: () => {
        if (cur.ended) return;
        this.killed++;
        this.kill(box);
      },
      done: () => undefined,
    };
  }

  private spawn(): PooledContainer {
    const name = `arena-${randomUUID()}`;
    const proc = spawn('docker', buildDockerArgs(name, this.opts, true), {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const c: PooledContainer = {
      name,
      proc,
      jobs: 0,
      alive: true,
      current: null,
    };
    this.all.add(c);
    this.created++;
    let stderrTail = '';
    let buf = '';
    let bytes = 0;

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk: string) => {
      bytes += chunk.length;
      if (bytes > MAX_STDOUT_BYTES) {
        this.kill(c);
        return;
      }
      buf += chunk;
      let i: number;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        const cur = c.current;
        if (!cur || cur.ended || !line.startsWith(cur.nonce)) continue;
        let m: unknown;
        try {
          m = JSON.parse(line.slice(cur.nonce.length));
        } catch {
          continue;
        }
        if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
        if ((m as { type?: unknown }).type === '_end') {
          cur.ended = true;
          c.current = null;
          bytes = 0;
          this.release(c);
          cur.handlers.onExit({ code: 0, stderrTail: '' });
        } else {
          cur.handlers.onMessage(m as Record<string, unknown>);
        }
      }
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (chunk: string) => {
      stderrTail = (stderrTail + chunk).slice(-STDERR_TAIL);
    });
    proc.stdin.on('error', () => undefined);

    const died = (code: number | null, error?: SandboxExit['error']) => {
      const wasAlive = c.alive;
      c.alive = false;
      this.all.delete(c);
      const i = this.idle.indexOf(c);
      if (i >= 0) this.idle.splice(i, 1);
      const cur = c.current;
      c.current = null;
      if (cur && !cur.ended) {
        cur.ended = true;
        cur.handlers.onExit({ code, stderrTail, ...(error ? { error } : {}) });
      }
      if (wasAlive && !this.closed && error !== 'DOCKER_MISSING') {
        setTimeout(() => this.warm(), 50).unref?.();
      }
    };
    proc.on('error', (e: NodeJS.ErrnoException) =>
      died(null, e.code === 'ENOENT' ? 'DOCKER_MISSING' : undefined),
    );
    proc.on('close', (code) => died(code));
    return c;
  }

  private release(c: PooledContainer): void {
    if (
      this.closed ||
      c.jobs >= (this.opts.maxJobs ?? 50) ||
      this.all.size > this.opts.size
    ) {
      this.recycled++;
      c.alive = false;
      this.all.delete(c);
      c.proc.stdin?.end();
      this.warm();
      return;
    }
    this.offer(c);
  }

  private kill(c: PooledContainer): void {
    if (!c.alive) return;
    void killContainer(c.name, () => c.proc.exitCode !== null);
    c.proc.kill('SIGKILL');
  }
}
