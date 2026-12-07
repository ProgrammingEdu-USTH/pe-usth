/**
 * Chấm bài Arena trong container Docker dùng một lần (mỗi lượt chấm một container).
 *
 * Dùng ở hai nơi nên CHỈ được import module dựng sẵn của Node và file cùng thư mục:
 *   - ArenaGraderService, chế độ ARENA_GRADER_SANDBOX=docker (backend gọi thẳng docker CLI);
 *   - arena-runner (src/arena/runner/main.ts), chế độ remote: dịch vụ riêng giữ docker.sock để
 *     backend KHÔNG cần quyền điều khiển Docker của máy.
 *
 * Cách ly nằm ở cờ `docker run`: không mạng, FS chỉ đọc, 1 CPU, RAM có trần và không swap,
 * 64 tiến trình, bỏ mọi capability, cấm leo quyền, user 1000 của image. Mã người dùng đi qua
 * stdin (không nằm trên dòng lệnh, không mount thư mục). Trong container còn harness Python cũ
 * (import trắng, builtins trắng, kiểm AST) như một lớp nữa.
 */
import { execFile, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { DRIVER_PY } from './docker-driver.py';
import { HARNESS_PY } from './harness.py';
import { SCRIPT_HARNESS_PY } from './script-harness.py';

export const DEFAULT_SANDBOX_IMAGE = 'pe-3d-arena-sandbox';
/** Trần stdout mỗi container (giao thức gồm ≤ vài chục dòng, mỗi dòng ≤ ~1 MB JSON). */
const MAX_STDOUT_BYTES = 8 * 1024 * 1024;
const STDERR_TAIL = 2048;

export interface ArenaSandboxOptions {
  image?: string;
  /** --memory = --memory-swap (không swap). Mặc định 256m — ngang trần heap worker Pyodide cũ. */
  memory?: string;
  cpus?: string;
  /** --cpuset-cpus (vd "0-3"): ghim container chấm bài vào một số nhân — dùng khi giả lập VM nhỏ. */
  cpuset?: string;
  /** --cpu-shares (mặc định Docker 1024): container đo Big O dùng 64 để luôn nhường CPU cho việc chấm. */
  cpuShares?: number;
}

export interface ArenaJob {
  /**
   * 'script' = Bàn thí nghiệm (/ide): chạy CẢ chương trình, calls[0].args = [stdin], kết quả ở trường
   * `json` của thông điệp `result` (script-harness.py.ts). Bỏ trống = chấm bài Arena như trước.
   */
  kind?: 'script';
  code: string;
  calls: Array<{ index: number; args: unknown[] }>;
  /** Đo Big O sau phần test (src/arena/problems/probes.ts): biểu thức Python sinh tham số cho từng cỡ n. */
  probe?: { py: string; sizes: number[] };
}

/** Harness theo loại việc — runner/pool chọn ở đây, KHÔNG BAO GIỜ nhận harness từ ngoài. */
export const harnessFor = (job: ArenaJob): string =>
  job.kind === 'script' ? SCRIPT_HARNESS_PY : HARNESS_PY;

export interface SandboxExit {
  /** Mã thoát của `docker run` (null khi bị giết). */
  code: number | null;
  /** DOCKER_MISSING: không có docker CLI; OUTPUT_LIMIT: container in quá nhiều. */
  /** UNREACHABLE: không liên lạc được arena-runner (máy chấm tắt / mất mạng / đường hầm lỗi). */
  error?: 'DOCKER_MISSING' | 'OUTPUT_LIMIT' | 'BUSY' | 'UNREACHABLE';
  stderrTail: string;
}

export interface SandboxHandlers {
  onMessage: (m: Record<string, unknown>) => void;
  onExit: (e: SandboxExit) => void;
}

export interface SandboxHandle {
  /** Giết container (nếu còn) — gọi khi hết giờ hoặc người gọi bỏ đi. Gọi nhiều lần vô hại. */
  stop: () => void;
  /**
   * Người gọi đã có đủ kết quả (done / rejected / lỗi khai báo): để sandbox tự kết thúc bình thường
   * (container ấm còn phải dọn dẹp rồi báo `_end`). Không có thì coi như stop().
   */
  done?: () => void;
}

/**
 * Đối số `docker run` — tách riêng để test được mà không cần Docker.
 * `pooled`: container ấm dùng lại (sandbox-pool.ts): tiến trình giám sát chạy uid 0 nhưng CHỈ giữ
 * SETUID/SETGID (để hạ quyền tiến trình con xuống uid 1000) và KILL (để giết sạch tiến trình sót sau mỗi
 * bài); mã người dùng luôn chạy bằng uid 1000 như chế độ một lần.
 */
export function buildDockerArgs(
  name: string,
  opts: ArenaSandboxOptions = {},
  pooled = false,
): string[] {
  const memory = opts.memory ?? '256m';
  return [
    'run',
    '--rm',
    '-i',
    '--name',
    name,
    '--network=none',
    '--read-only',
    '--tmpfs',
    '/tmp:size=16m,mode=1777',
    '--shm-size=8m',
    `--cpus=${opts.cpus ?? '1'}`,
    `--memory=${memory}`,
    `--memory-swap=${memory}`,
    '--pids-limit=64',
    ...(opts.cpuset ? [`--cpuset-cpus=${opts.cpuset}`] : []),
    ...(opts.cpuShares ? [`--cpu-shares=${opts.cpuShares}`] : []),
    '--cap-drop',
    'ALL',
    ...(pooled
      ? ['--cap-add', 'SETUID', '--cap-add', 'SETGID', '--cap-add', 'KILL']
      : []),
    '--security-opt',
    'no-new-privileges',
    '--user',
    pooled ? '0:0' : '1000:1000',
    '--env',
    'PYTHONDONTWRITEBYTECODE=1',
    '--log-driver',
    'none',
    opts.image ?? DEFAULT_SANDBOX_IMAGE,
    'python',
    '-I',
    '-S',
    '-X',
    'utf8',
    '-c',
    DRIVER_PY,
  ];
}

/** Tách stdout thành dòng; chỉ nhận dòng mở đầu bằng nonce và là JSON object. */
export function createLineParser(
  nonce: string,
  onMessage: (m: Record<string, unknown>) => void,
) {
  let buf = '';
  return (chunk: string) => {
    buf += chunk;
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (!line.startsWith(nonce)) continue;
      try {
        const m: unknown = JSON.parse(line.slice(nonce.length));
        if (m && typeof m === 'object' && !Array.isArray(m))
          onMessage(m as Record<string, unknown>);
      } catch {
        /* dòng hỏng: bỏ qua */
      }
    }
  };
}

export function startArenaContainer(
  job: ArenaJob,
  handlers: SandboxHandlers,
  opts: ArenaSandboxOptions = {},
): SandboxHandle {
  const name = `arena-${randomUUID()}`;
  const nonce = `@${randomBytes(12).toString('hex')}@`;
  let exited = false;
  let stopped = false;
  let stdoutBytes = 0;
  let stderrTail = '';
  let outputLimit = false;

  const proc = spawn('docker', buildDockerArgs(name, opts), {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const parse = createLineParser(nonce, (m) => {
    if (!stopped) handlers.onMessage(m);
  });

  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk: string) => {
    stdoutBytes += chunk.length;
    if (stdoutBytes > MAX_STDOUT_BYTES) {
      outputLimit = true;
      stop();
      return;
    }
    parse(chunk);
  });
  proc.stderr.setEncoding('utf8');
  proc.stderr.on('data', (chunk: string) => {
    stderrTail = (stderrTail + chunk).slice(-STDERR_TAIL);
  });
  // Container chết sớm thì ghi stdin báo EPIPE — không được làm sập tiến trình.
  proc.stdin.on('error', () => undefined);

  let reported = false;
  const report = (e: SandboxExit) => {
    if (reported) return;
    reported = true;
    handlers.onExit(e);
  };
  proc.on('error', (e: NodeJS.ErrnoException) => {
    exited = true;
    report({
      code: null,
      error: e.code === 'ENOENT' ? 'DOCKER_MISSING' : undefined,
      stderrTail: String(e.message),
    });
  });
  proc.on('close', (code) => {
    exited = true;
    report({
      code,
      ...(outputLimit ? { error: 'OUTPUT_LIMIT' as const } : {}),
      stderrTail,
    });
  });

  proc.stdin.end(
    JSON.stringify({
      nonce,
      harness: harnessFor(job),
      code: job.code,
      calls: job.calls,
      probe: job.probe,
    }) + '\n',
  );

  function stop() {
    if (stopped) return;
    stopped = true;
    if (exited) return;
    // Giết docker CLI chưa đủ: container vẫn chạy tiếp tới khi tự thoát → bảo daemon giết nó.
    void killContainer(name, () => exited);
    proc.kill('SIGKILL');
  }
  return { stop, done: () => undefined };
}

/** `docker kill`, thử lại ngắn vì container có thể chưa được daemon tạo xong. */
export async function killContainer(
  name: string,
  isGone: () => boolean,
): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const ok = await new Promise<boolean>((resolve) =>
      execFile(
        'docker',
        ['kill', name],
        { timeout: 5000, windowsHide: true },
        (err) => resolve(!err),
      ),
    );
    if (ok) return;
    // "No such container": hoặc chưa tạo xong (thử lại), hoặc đã chết và bị --rm xoá.
    const exists = await new Promise<boolean>((resolve) =>
      execFile(
        'docker',
        ['inspect', '--format', '{{.State.Running}}', name],
        { timeout: 5000, windowsHide: true },
        (err, out) => resolve(!err && String(out).trim() === 'true'),
      ),
    );
    if (!exists && isGone() && attempt > 0) return;
    await new Promise((r) => setTimeout(r, 150));
  }
}

/** Docker trả lời và có image sandbox chưa (cho /health của runner và khi backend khởi động). */
export function checkDocker(
  image = DEFAULT_SANDBOX_IMAGE,
  timeoutMs = 5000,
): Promise<{ docker: boolean; image: boolean }> {
  return new Promise((resolve) => {
    execFile(
      'docker',
      ['image', 'inspect', '--format', '{{.Id}}', image],
      { timeout: timeoutMs, windowsHide: true },
      (err, _out, stderr) => {
        if (!err) return resolve({ docker: true, image: true });
        const msg = String(stderr || err.message);
        resolve({ docker: /no such image|not found/i.test(msg), image: false });
      },
    );
  });
}
