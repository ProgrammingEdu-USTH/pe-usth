import { createHash, timingSafeEqual } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import {
  checkDocker,
  DEFAULT_SANDBOX_IMAGE,
  startArenaContainer,
  type ArenaJob,
  type SandboxHandlers,
} from '../grader/docker-sandbox';
import { SandboxPool } from '../grader/sandbox-pool';

const intEnv = (name: string, def: number, min: number, max: number) => {
  const n = Number(process.env[name] ?? def);
  return Number.isInteger(n) && n >= min && n <= max ? n : def;
};

const PORT = intEnv('ARENA_RUNNER_PORT', 5200, 1, 65535);
const SECRET = process.env.ARENA_RUNNER_SECRET ?? '';
const IMAGE = process.env.ARENA_SANDBOX_IMAGE || DEFAULT_SANDBOX_IMAGE;
const MEMORY = process.env.ARENA_SANDBOX_MEMORY || '256m';
const MAX_ACTIVE = intEnv('ARENA_RUNNER_MAX_CONCURRENT', 8, 1, 64);
const QUEUE_MAX = intEnv('ARENA_RUNNER_QUEUE_MAX', 500, 0, 10_000);
const QUEUE_WAIT_MS = intEnv('ARENA_RUNNER_QUEUE_WAIT_MS', 10_000, 0, 60_000);
const CPUSET = process.env.ARENA_SANDBOX_CPUSET || undefined;
const REUSE = (process.env.ARENA_SANDBOX_REUSE ?? '1') !== '0';
const MAX_JOBS = intEnv('ARENA_SANDBOX_MAX_JOBS', 50, 1, 10_000);
const pool = REUSE
  ? new SandboxPool({
      image: IMAGE,
      memory: MEMORY,
      cpuset: CPUSET,
      size: MAX_ACTIVE,
      maxJobs: MAX_JOBS,
    })
  : null;
const run = (job: ArenaJob, h: SandboxHandlers) =>
  pool
    ? pool.start(job, h)
    : startArenaContainer(job, h, {
        image: IMAGE,
        memory: MEMORY,
        cpuset: CPUSET,
      });
const JOB_MAX_MS = 60_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_CODE_CHARS = 100_000;
const MAX_CALLS = 200;
const MAX_STDIN_CHARS = 64 * 1024;

let active = 0;
let served = 0;
let rejected = 0;
let queuedTotalMs = 0;
const waiting: Array<() => void> = [];

function acquireSlot(res: ServerResponse): Promise<boolean> {
  if (active < MAX_ACTIVE) {
    active++;
    return Promise.resolve(true);
  }
  if (waiting.length >= QUEUE_MAX) return Promise.resolve(false);
  const since = Date.now();
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      res.off('close', onClose);
      const i = waiting.indexOf(wake);
      if (i >= 0) waiting.splice(i, 1);
      queuedTotalMs += Date.now() - since;
      resolve(ok);
    };
    const wake = () => done(true);
    const onClose = () => done(false);
    const timer = setTimeout(() => done(false), QUEUE_WAIT_MS);
    res.on('close', onClose);
    waiting.push(wake);
  });
}

function releaseSlot() {
  const next = waiting.shift();
  if (next) next();
  else active--;
}

const digest = (s: string) => createHash('sha256').update(s).digest();
const SECRET_DIGEST = digest(SECRET);

function authorized(req: IncomingMessage): boolean {
  const h = req.headers.authorization ?? '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  return timingSafeEqual(digest(token), SECRET_DIGEST) && token.length > 0;
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function parseJob(raw: string): ArenaJob | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  if ((v as { kind?: unknown }).kind === 'script') {
    const { code, calls = [] } = v as { code?: unknown; calls?: unknown };
    if (typeof code !== 'string' || code.length > MAX_CODE_CHARS) return null;
    if (!Array.isArray(calls) || calls.length > 1) return null;
    const args = (calls[0] as { args?: unknown } | undefined)?.args ?? [''];
    const stdin: unknown = Array.isArray(args)
      ? (args as unknown[])[0]
      : undefined;
    if (typeof stdin !== 'string' || stdin.length > MAX_STDIN_CHARS)
      return null;
    return { kind: 'script', code, calls: [{ index: 0, args: [stdin] }] };
  }
  const { code, calls, probe } = v as {
    code?: unknown;
    calls?: unknown;
    probe?: unknown;
  };
  if (typeof code !== 'string' || code.length > MAX_CODE_CHARS) return null;
  if (!Array.isArray(calls) || calls.length > MAX_CALLS) return null;
  for (const c of calls as unknown[]) {
    if (!c || typeof c !== 'object') return null;
    const { index, args } = c as { index?: unknown; args?: unknown };
    if (
      !Number.isInteger(index) ||
      (index as number) < 0 ||
      !Array.isArray(args)
    )
      return null;
  }
  const job: ArenaJob = { code, calls: calls as ArenaJob['calls'] };
  if (probe !== undefined) {
    const { py, sizes } = (probe ?? {}) as { py?: unknown; sizes?: unknown };
    if (typeof py !== 'string' || py.length > 400) return null;
    if (!Array.isArray(sizes) || sizes.length > 20) return null;
    if (
      !sizes.every(
        (n) =>
          Number.isInteger(n) &&
          (n as number) > 0 &&
          (n as number) <= 1_000_000,
      )
    )
      return null;
    job.probe = { py, sizes: sizes as number[] };
  }
  return job;
}

async function grade(req: IncomingMessage, res: ServerResponse) {
  if (!authorized(req)) return json(res, 401, { error: 'unauthorized' });
  const raw = await readBody(req);
  if (raw === null) return json(res, 413, { error: 'too large' });
  const job = parseJob(raw);
  if (!job) return json(res, 400, { error: 'bad job' });
  if (!(await acquireSlot(res))) {
    rejected++;
    if (!res.headersSent && !res.destroyed) json(res, 503, { error: 'busy' });
    return;
  }
  if (res.destroyed) {
    releaseSlot();
    return;
  }

  served++;
  res.writeHead(200, {
    'content-type': 'application/x-ndjson',
    'cache-control': 'no-store',
  });
  let finished = false;
  // eslint-disable-next-line prefer-const
  let timer: NodeJS.Timeout | undefined;
  const handle = run(job, {
    onMessage: (m) => {
      if (!res.writableEnded) res.write(JSON.stringify(m) + '\n');
    },
    onExit: (e) => {
      finished = true;
      clearTimeout(timer);
      releaseSlot();
      if (
        e.error === 'DOCKER_MISSING' ||
        /no such image|cannot connect|permission denied/i.test(e.stderrTail)
      ) {
        console.error(
          `[arena-runner] sandbox lỗi: ${e.error ?? ''} ${e.stderrTail.trim().slice(-300)}`,
        );
      }
      if (!res.writableEnded) res.end();
    },
  });
  timer = setTimeout(() => handle.stop(), JOB_MAX_MS);
  res.on('close', () => {
    if (!finished) handle.stop();
  });
}

function main() {
  if (SECRET.length < 16) {
    console.error(
      '[arena-runner] Thiếu ARENA_RUNNER_SECRET (tối thiểu 16 ký tự).',
    );
    process.exit(1);
  }
  const server = createServer((req, res) => {
    const url = (req.url ?? '').split('?')[0];
    if (req.method === 'POST' && url === '/grade') {
      grade(req, res).catch((e: unknown) => {
        console.error('[arena-runner]', e);
        if (!res.headersSent) json(res, 500, { error: 'internal' });
        else res.end();
      });
      return;
    }
    if (req.method === 'GET' && url === '/health') {
      void checkDocker(IMAGE).then((d) =>
        json(res, d.docker && d.image ? 200 : 503, {
          ok: d.docker && d.image,
          ...d,
          active,
          max: MAX_ACTIVE,
          queued: waiting.length,
          queueMax: QUEUE_MAX,
          served,
          rejected,
          avgQueueMs: served ? Math.round(queuedTotalMs / served) : 0,
          mode: REUSE ? 'reuse' : 'one-shot',
          pool: pool?.stats() ?? null,
        }),
      );
      return;
    }
    json(res, 404, { error: 'not found' });
  });
  server.requestTimeout = JOB_MAX_MS + 10_000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[arena-runner] cổng ${PORT} · image ${IMAGE} · RAM ${MEMORY}/container · tối đa ${MAX_ACTIVE} container cùng lúc, hàng chờ ${QUEUE_MAX} (≤ ${QUEUE_WAIT_MS} ms)${CPUSET ? ` · cpuset ${CPUSET}` : ''}`,
    );
    void checkDocker(IMAGE).then((d) => {
      if (!d.docker)
        console.error(
          '[arena-runner] Không nói chuyện được với Docker (thiếu /var/run/docker.sock?).',
        );
      else if (!d.image)
        console.error(
          `[arena-runner] Chưa có image ${IMAGE}: docker build -t ${IMAGE} ./server/docker/arena-sandbox`,
        );
      else if (pool) {
        pool.warm();
        console.log(
          `[arena-runner] container ấm: ${MAX_ACTIVE} (thay mới sau ${MAX_JOBS} bài)`,
        );
      }
    });
  });
  const shutdown = () => {
    pool?.close();
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (require.main === module) main();
