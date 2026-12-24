import { execFile, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { DRIVER_PY } from './docker-driver.py';
import { HARNESS_PY } from './harness.py';
import { SCRIPT_HARNESS_PY } from './script-harness.py';

export const DEFAULT_SANDBOX_IMAGE = 'pe-3d-arena-sandbox';
const MAX_STDOUT_BYTES = 8 * 1024 * 1024;
const STDERR_TAIL = 2048;

export interface ArenaSandboxOptions {
  image?: string;
  memory?: string;
  cpus?: string;
  cpuset?: string;
  cpuShares?: number;
}

export interface ArenaJob {
  kind?: 'script';
  code: string;
  calls: Array<{ index: number; args: unknown[] }>;
  probe?: { py: string; sizes: number[] };
}

export const harnessFor = (job: ArenaJob): string =>
  job.kind === 'script' ? SCRIPT_HARNESS_PY : HARNESS_PY;

export interface SandboxExit {
  code: number | null;
  error?: 'DOCKER_MISSING' | 'OUTPUT_LIMIT' | 'BUSY' | 'UNREACHABLE';
  stderrTail: string;
}

export interface SandboxHandlers {
  onMessage: (m: Record<string, unknown>) => void;
  onExit: (e: SandboxExit) => void;
}

export interface SandboxHandle {
  stop: () => void;
  done?: () => void;
}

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
        continue;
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
    void killContainer(name, () => exited);
    proc.kill('SIGKILL');
  }
  return { stop, done: () => undefined };
}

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
