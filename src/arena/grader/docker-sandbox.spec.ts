import * as http from 'node:http';
import { ArenaGraderService } from '../arena-grader.service';
import { getProblem } from '../problems';
import { buildDockerArgs, createLineParser } from './docker-sandbox';
import { DRIVER_PY } from './docker-driver.py';
import { RemoteTransport, transportFromEnv } from './transports';

describe('buildDockerArgs: cờ cách ly của container chấm Arena', () => {
  const args = buildDockerArgs('arena-x');

  it.each([
    '--network=none',
    '--read-only',
    '--pids-limit=64',
    '--memory=256m',
    '--memory-swap=256m',
    '--cpus=1',
    '--rm',
    '-i',
  ])('có %s', (flag) => {
    expect(args).toContain(flag);
  });

  it('bỏ mọi capability, cấm leo quyền, chạy user 1000, không ghi log', () => {
    expect(args.join(' ')).toContain('--cap-drop ALL');
    expect(args.join(' ')).toContain('--security-opt no-new-privileges');
    expect(args.join(' ')).toContain('--user 1000:1000');
    expect(args.join(' ')).toContain('--log-driver none');
  });

  it('không mount thư mục nào; mã người dùng không nằm trên dòng lệnh', () => {
    expect(args).not.toContain('--mount');
    expect(args).not.toContain('-v');
    expect(args.at(-1)).toBe(DRIVER_PY); // chỉ driver cố định đi qua argv
  });

  it('container đo Big O có trọng số CPU thấp (nhường việc chấm)', () => {
    expect(buildDockerArgs('n', { cpuShares: 64 }, true)).toContain(
      '--cpu-shares=64',
    );
    expect(buildDockerArgs('n').join(' ')).not.toContain('--cpu-shares');
  });

  it('đổi được image và RAM', () => {
    const a = buildDockerArgs('n', { image: 'img', memory: '512m' });
    expect(a).toContain('img');
    expect(a).toContain('--memory=512m');
    expect(a).toContain('--memory-swap=512m');
  });
});

describe('createLineParser: chỉ nhận dòng có nonce', () => {
  it('bỏ dòng không có nonce (mã người dùng tự in để giả kết quả)', () => {
    const got: unknown[] = [];
    const feed = createLineParser('@n1@', (m) => got.push(m));
    feed('{"type":"result","index":0,"ok":true}\n');
    feed('@n1@{"type":"ready"}\n@n1@{"type":"res');
    feed('ult","index":0}\n@n1@[1,2]\n@n1@khong-json\n');
    expect(got).toEqual([{ type: 'ready' }, { type: 'result', index: 0 }]);
  });
});

describe('transportFromEnv', () => {
  it('mặc định pyodide; docker; remote', () => {
    expect(transportFromEnv({}).kind).toBe('pyodide');
    expect(transportFromEnv({ ARENA_GRADER_SANDBOX: 'docker' }).kind).toBe(
      'docker',
    );
    const r = transportFromEnv({ ARENA_GRADER_SANDBOX: 'remote' });
    expect(r.kind).toBe('remote');
    expect(r.unavailableReason()).toMatch(/ARENA_RUNNER_URL/);
    expect(
      transportFromEnv({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_URL: 'http://x',
        ARENA_RUNNER_SECRET: 's',
      }).unavailableReason(),
    ).toBeNull();
  });
});

describe('RemoteTransport: arena-runner hết chỗ', () => {
  it('runner trả 503 → grade() ném GRADER_BUSY (không tính là bài lỗi)', async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end('{"error":"busy"}');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const { port } = server.address() as { port: number };
    try {
      const g = new ArenaGraderService(
        new RemoteTransport(`http://127.0.0.1:${port}`, 'x'.repeat(16)),
      );
      await expect(
        g.grade('def solve(nums): return 0', getProblem('sum-of-evens')!),
      ).rejects.toMatchObject({
        arenaCode: 'GRADER_BUSY',
      });
    } finally {
      server.close();
    }
  });
});

describe('RemoteTransport: máy chấm (arena-runner) không liên lạc được', () => {
  const grade = (url: string) =>
    new ArenaGraderService(new RemoteTransport(url, 'x'.repeat(16))).grade(
      'def solve(nums): return 0',
      getProblem('sum-of-evens')!,
    );

  it('cổng đóng (máy chấm tắt) → GRADER_OFFLINE, không phải bài "lỗi" bị tính lượt', async () => {
    const s = http.createServer();
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()));
    const { port } = s.address() as { port: number };
    await new Promise<void>((r) => s.close(() => r())); // giải phóng cổng → không ai nghe
    await expect(grade(`http://127.0.0.1:${port}`)).rejects.toMatchObject({
      arenaCode: 'GRADER_OFFLINE',
    });
  });

  it('đường hầm / proxy trả 502 → GRADER_OFFLINE', async () => {
    const s = http.createServer((_q, res) => {
      res.writeHead(502);
      res.end('Bad gateway');
    });
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()));
    const { port } = s.address() as { port: number };
    try {
      await expect(grade(`http://127.0.0.1:${port}`)).rejects.toMatchObject({
        arenaCode: 'GRADER_OFFLINE',
      });
    } finally {
      s.close();
    }
  });
});
