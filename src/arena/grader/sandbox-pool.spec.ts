/**
 * Cách ly giữa các bài trong container ấm dùng lại (SandboxPool) — chạy Docker THẬT, cần image
 * pe-3d-arena-sandbox (bỏ qua khi không có hoặc thiếu ARENA_DOCKER_TESTS=1).
 *
 * Harness thử nghiệm ở đây CỐ Ý không chặn gì (import os/subprocess…) để giả lập kẻ đã thoát được harness
 * thật: lớp còn lại phải là container + tiến trình giám sát.
 */
import { execFileSync } from 'child_process';
import { buildDockerArgs, DEFAULT_SANDBOX_IMAGE } from './docker-sandbox';
import { SandboxPool } from './sandbox-pool';
import { ArenaGraderService } from '../arena-grader.service';
import { getProblem } from '../problems';
import { DockerTransport } from './transports';

// pe-usth: CHỈ chạy khi ARENA_DOCKER_TESTS=1. Mặc định của PE-3d là chạy-nếu-có-Docker, và một lượt
// `npx jest` trên máy dev có Docker đã tự dựng container ấm pe-3d-arena-sandbox (30/11/2026) — repo này
// chấm ở arena-runner trên Azure (ARENA_GRADER_SANDBOX=remote), không dùng Docker cục bộ.
let dockerOk = process.env.ARENA_DOCKER_TESTS === '1';
if (dockerOk) {
  try {
    execFileSync('docker', ['image', 'inspect', DEFAULT_SANDBOX_IMAGE], {
      stdio: 'ignore',
      timeout: 10_000,
    });
  } catch {
    dockerOk = false;
  }
}
const maybe = dockerOk ? describe : describe.skip;
jest.setTimeout(120_000);

const OPEN_HARNESS = [
  'import json',
  '_G = {}',
  'def _arena_define(code):',
  '    exec(code, _G)',
  "    return json.dumps({'t': 'defined'})",
  'def _arena_call(args_json):',
  "    return json.dumps({'ok': True, 'json': json.dumps(_G.get('REPORT')), 'repr': ''})",
].join('\n');

function runOne(
  pool: SandboxPool,
  code: string,
  harness = OPEN_HARNESS,
): Promise<{ msgs: Record<string, unknown>[]; exit: number | null }> {
  return new Promise((resolve) => {
    const msgs: Record<string, unknown>[] = [];
    pool.start(
      { code, calls: [{ index: 0, args: [] }] },
      {
        onMessage: (m) => msgs.push(m),
        onExit: (e) => resolve({ msgs, exit: e.code }),
      },
      harness,
    );
  });
}
const report = (r: { msgs: Record<string, unknown>[] }) => {
  const res = r.msgs.find((m) => m.type === 'result');
  // pe-usth: ép kiểu ở MỘT chỗ — lint của repo cấm truy cập trường trên giá trị `any` (JSON.parse).
  return (res ? JSON.parse(String(res.json)) : r.msgs) as Record<
    string,
    unknown
  >;
};

describe('buildDockerArgs (pooled)', () => {
  it('giám sát viên chỉ có SETUID/SETGID/KILL, vẫn cấm leo quyền, không mạng, FS chỉ đọc', () => {
    const a = buildDockerArgs('x', {}, true).join(' ');
    expect(a).toContain(
      '--cap-drop ALL --cap-add SETUID --cap-add SETGID --cap-add KILL',
    );
    expect(a).toContain('--security-opt no-new-privileges');
    expect(a).toContain('--network=none');
    expect(a).toContain('--read-only');
    expect(a).toContain('--user 0:0');
  });
});

maybe(
  'SandboxPool: cách ly giữa các bài trong container ấm (Docker thật)',
  () => {
    let pool: SandboxPool;
    beforeAll(() => {
      pool = new SandboxPool({ size: 1, maxJobs: 50 });
      pool.warm();
    });
    afterAll(() => pool.close());

    it('bài sau không thấy file, tiến trình nền của bài trước; mã chạy bằng uid 1000; không đụng được PID 1', async () => {
      const a = await runOne(
        pool,
        [
          'import os, subprocess',
          "open('/tmp/leak', 'w').write('bí mật của bài trước')",
          "open('/dev/shm/leak', 'w').write('bí mật')",
          "os.makedirs('/tmp/d/e', exist_ok=True)",
          "subprocess.Popen(['sleep', '60'], start_new_session=True)",
          "REPORT = {'uid': os.getuid(), 'tmp': sorted(os.listdir('/tmp'))}",
        ].join('\n'),
      );
      expect(report(a)).toEqual({ uid: 1000, tmp: ['d', 'leak'] });
      expect(pool.stats().created).toBe(1);

      const b = await runOne(
        pool,
        [
          'import os',
          "procs = sorted(int(p) for p in os.listdir('/proc') if p.isdigit())",
          "REPORT = {'uid': os.getuid(), 'tmp': os.listdir('/tmp'), 'shm': os.listdir('/dev/shm'), 'procs': len(procs)}",
          'try:',
          "    open('/proc/1/environ').read(); REPORT['pid1_env'] = 'readable'",
          'except Exception as e:',
          "    REPORT['pid1_env'] = type(e).__name__",
          'try:',
          '    os.kill(1, 9); REPORT["kill1"] = "ok"',
          'except Exception as e:',
          "    REPORT['kill1'] = type(e).__name__",
          'try:',
          "    open('/etc/x', 'w'); REPORT['rootfs'] = 'writable'",
          'except Exception as e:',
          "    REPORT['rootfs'] = type(e).__name__",
        ].join('\n'),
      );
      expect(pool.stats().created).toBe(1); // đúng là cùng một container
      expect(report(b)).toEqual({
        uid: 1000,
        tmp: [],
        shm: [],
        procs: 2, // chỉ giám sát viên (PID 1) và chính bài này — `sleep` của bài trước đã bị giết
        pid1_env: 'PermissionError',
        kill1: 'PermissionError',
        rootfs: 'OSError',
      });
    });

    it('bài không đọc được stdin (bài kế tiếp) và không có mạng', async () => {
      const r = await runOne(
        pool,
        [
          'import sys, socket',
          "REPORT = {'stdin': sys.stdin.read()}",
          'try:',
          "    socket.create_connection(('1.1.1.1', 80), timeout=2); REPORT['net'] = 'ok'",
          'except Exception as e:',
          "    REPORT['net'] = type(e).__name__",
        ].join('\n'),
      );
      expect(report(r).stdin).toBe('');
      expect(report(r).net).not.toBe('ok');
    });

    it('bài bị dừng giữa chừng → cả container bị giết, pool tự bù container mới', async () => {
      const before = pool.stats().created;
      await new Promise<void>((resolve) => {
        const h = pool.start(
          { code: 'while True: pass', calls: [] },
          { onMessage: () => undefined, onExit: () => resolve() },
          OPEN_HARNESS,
        );
        setTimeout(() => h.stop(), 1500);
      });
      await new Promise((r) => setTimeout(r, 1500));
      expect(pool.stats().created).toBe(before + 1);
      const ok = await runOne(pool, "REPORT = 'vẫn chấm tiếp được'");
      expect(report(ok)).toBe('vẫn chấm tiếp được');
    });
  },
);

maybe('ArenaGraderService + container ấm (Docker thật)', () => {
  it('chấm xong bình thường thì container được DÙNG LẠI, không bị giết (hồi quy: trước đây mọi bài đều giết container)', async () => {
    const t = new DockerTransport({ reuse: true, poolSize: 1 });
    try {
      const g = new ArenaGraderService(t);
      const p = getProblem('sum-of-evens')!;
      const good = [
        'def solve(nums):',
        '    return sum(x for x in nums if x % 2 == 0)',
        '',
      ].join('\n');
      for (const code of [
        good,
        ['import os', 'def solve(n): return 0'].join('\n'),
        'def solve(:',
        good,
      ]) {
        await g.grade(code, p);
        await new Promise((r) => setTimeout(r, 300)); // chờ giám sát viên dọn xong, báo _end
      }
      expect(t.stats()).toMatchObject({ created: 1, killed: 0, alive: 1 });
      // Còn bài treo thì phải giết container (và pool tự bù)
      const r = await g.grade(
        ['def solve(nums):', '    while True:', '        pass', ''].join('\n'),
        p,
      );
      expect(r.passed).toBe(0);
      expect(t.stats()!.killed).toBeGreaterThan(0);
    } finally {
      t.close();
    }
  });
});
