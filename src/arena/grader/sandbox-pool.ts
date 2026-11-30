/**
 * Pool container ấm cho chấm Arena (ARENA_SANDBOX_REUSE=1, mặc định).
 *
 * Vì sao: đo trên Docker Desktop, mỗi `docker run --rm` tốn ~0,41 giây-CPU (dockerd/containerd/runc,
 * docker CLI) trong khi chính tiến trình Python chấm bài chỉ ~0,09 giây. Với 1000 người (~13 bài/giây)
 * tạo container mỗi bài cần ~6–7 nhân chỉ để tạo/xoá container — vượt VM 4 vCPU của gói Azure Student.
 *
 * Cách làm: giữ sẵn `size` container. Trong mỗi container, tiến trình giám sát (docker-driver.py.ts)
 * chạy MỖI bài trong một tiến trình con mới bằng uid 1000; xong bài nó giết mọi tiến trình còn lại,
 * xoá /tmp, /dev/shm, IPC rồi mới báo `_end`. Bài bị dừng giữa chừng (quá giờ, crash, người gọi bỏ đi)
 * → giết CẢ container. Mỗi container thay mới sau `maxJobs` bài. Một container không bao giờ chạy hai bài
 * cùng lúc.
 *
 * Chỉ import module dựng sẵn của Node và file cùng thư mục (dùng chung với arena-runner).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  buildDockerArgs,
  killContainer,
  type ArenaJob,
  type ArenaSandboxOptions,
  type SandboxExit,
  type SandboxHandle,
  type SandboxHandlers,
} from './docker-sandbox';
import { HARNESS_PY } from './harness.py';

const MAX_STDOUT_BYTES = 32 * 1024 * 1024;
/** Trần thời gian một bài giữ container (bên chấm tự dừng ở 30 s; đây chỉ là lưới an toàn). */
const JOB_WATCHDOG_MS = 60_000;
/** Mọi container bận thì chờ tối đa ngần này để nhận container vừa dọn xong, rồi mới tạo thêm. */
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
  /** Số container ấm giữ sẵn (nên bằng số bài chạy song song tối đa). */
  size: number;
  /** Thay container sau ngần này bài (mặc định 50). */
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

  /** Tạo cho đủ `size` container (lúc khởi động và sau mỗi lần một container chết / được thay). */
  warm(): void {
    while (!this.closed && this.all.size < this.opts.size)
      this.offer(this.spawn());
  }

  close(): void {
    this.closed = true;
    for (const w of this.waiting.splice(0)) w(null);
    for (const c of [...this.all]) this.kill(c);
  }

  /** Container rảnh: giao ngay cho job đang chờ (nếu có), không thì cất vào pool. */
  private offer(c: PooledContainer): void {
    const w = this.waiting.shift();
    if (w) w(c);
    else this.idle.push(c);
  }

  /**
   * `harness` chỉ để test kiểm sự cách ly giữa các bài; runner không bao giờ nhận harness từ ngoài.
   * Mọi container đang bận (thường chỉ đang dọn dẹp ~20–50 ms sau bài trước, vd job đo Big O chạy ngay sau
   * job chấm) thì CHỜ tối đa WAIT_FOR_IDLE_MS để nhận container đó, thay vì tạo container mới (~0,4 giây-CPU).
   */
  start(
    job: ArenaJob,
    handlers: SandboxHandlers,
    harness: string = HARNESS_PY,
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
      // Hết giờ chờ (got = null): vượt size, vẫn một container riêng — không bao giờ cho hai bài dùng chung.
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
    // Lưới an toàn: bài không báo `_end` trong JOB_WATCHDOG_MS (kể cả sau khi người gọi đã nhận đủ kết
    // quả) thì giết container — không để một container kẹt mãi ở trạng thái bận.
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
        // Dừng giữa chừng: tiến trình con có thể còn chạy — không tin container này nữa.
        this.killed++;
        this.kill(box);
      },
      // Kết quả đã đủ: để giám sát viên dọn dẹp và báo `_end` rồi container quay về pool.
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
      // Bù container vừa mất (nền, không chặn) — trừ khi đang tắt hoặc không có docker.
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

  /** Bài xong bình thường: trả container về pool, hoặc thay mới khi đã chạy đủ maxJobs bài. */
  private release(c: PooledContainer): void {
    if (
      this.closed ||
      c.jobs >= (this.opts.maxJobs ?? 50) ||
      this.all.size > this.opts.size
    ) {
      this.recycled++;
      c.alive = false;
      this.all.delete(c);
      c.proc.stdin?.end(); // giám sát viên hết stdin → thoát → --rm xoá container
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
