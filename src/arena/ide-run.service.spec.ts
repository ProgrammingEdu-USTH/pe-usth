import { HttpStatus } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { ArenaGraderService } from './arena-grader.service';
import { ArenaHttpError } from './arena.errors';
import type { ArenaJob, SandboxHandlers } from './grader/docker-sandbox';
import { IdeRunService } from './ide-run.service';

const THAT = {
  password: 'scrypt:x',
  email: 'nguoi@dung.vn',
  oauthProvider: null,
};
const KHACH = {
  password: '',
  email: 'guest_1@guest.local',
  oauthProvider: null,
};

type CauHinh = {
  user?: object | null;
  kind?: 'remote' | 'docker' | 'pyodide';
  ready?: boolean;
  tra?: (h: SandboxHandlers) => void;
};

function dung({
  user = THAT,
  kind = 'remote',
  ready = true,
  tra = (h: SandboxHandlers) => {
    h.onMessage({ type: 'ready' });
    h.onMessage({ type: 'defined' });
    h.onMessage({
      type: 'result',
      index: 0,
      ok: true,
      elapsedMs: 12.6,
      json: {
        stdout: 'hi\n',
        stderr: '',
        exitCode: 0,
        timedOut: false,
        outputTruncated: false,
      },
    });
    h.onMessage({ type: 'done' });
    h.onExit({ code: 0, stderrTail: '' });
  },
}: CauHinh = {}) {
  const jobs: ArenaJob[] = [];
  const transport = {
    kind,
    unavailableReason: () => null,
    start: jest.fn((job: ArenaJob, h: SandboxHandlers) => {
      jobs.push(job);
      tra(h);
      return { stop: jest.fn(), done: jest.fn() };
    }),
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(user) },
  } as unknown as PrismaService;
  const grader = {
    transport,
    isReady: () => ready,
  } as unknown as ArenaGraderService;
  return { svc: new IdeRunService(prisma, grader), transport, jobs };
}

const maLoi = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ArenaHttpError);
    return {
      code: (e as ArenaHttpError).arenaCode,
      status: (e as ArenaHttpError).getStatus(),
    };
  }
  throw new Error('phải ném lỗi');
};

describe('IdeRunService (Bàn thí nghiệm chạy trên máy chấm)', () => {
  it('tài khoản thật: gửi job "script" kèm stdin, trả đúng kết quả của harness', async () => {
    const { svc, jobs } = dung();
    const r = await svc.run(1, 'print("hi")', 'a\n');
    expect(jobs).toEqual([
      {
        kind: 'script',
        code: 'print("hi")',
        calls: [{ index: 0, args: ['a\n'] }],
      },
    ]);
    expect(r).toEqual({
      stdout: 'hi\n',
      stderr: '',
      exitCode: 0,
      timedOut: false,
      outputTruncated: false,
      durationMs: 13,
    });
  });

  it('khách và người không tồn tại: 403 LOGIN_REQUIRED, KHÔNG gọi máy chấm', async () => {
    for (const user of [KHACH, null]) {
      const { svc, transport } = dung({ user });
      expect(await maLoi(svc.run(1, 'x', ''))).toEqual({
        code: 'LOGIN_REQUIRED',
        status: HttpStatus.FORBIDDEN,
      });
      expect(transport.start).not.toHaveBeenCalled();
    }
  });

  it('máy chấm chưa bật (pyodide trong backend, hoặc thiếu URL/secret): 503 GRADER_OFFLINE; status nói server:false', async () => {
    for (const cfg of [{ kind: 'pyodide' as const }, { ready: false }]) {
      const { svc, transport } = dung(cfg);
      expect(svc.status()).toEqual({ server: false });
      expect(await maLoi(svc.run(1, 'x', ''))).toEqual({
        code: 'GRADER_OFFLINE',
        status: 503,
      });
      expect(transport.start).not.toHaveBeenCalled();
    }
    expect(dung().svc.status()).toEqual({ server: true });
  });

  it('runner bận → 503 GRADER_BUSY; mất kết nối → 503 GRADER_OFFLINE', async () => {
    const ban = dung({
      tra: (h) =>
        h.onExit({ code: null, stderrTail: 'HTTP 503', error: 'BUSY' }),
    });
    expect(await maLoi(ban.svc.run(1, 'x', ''))).toEqual({
      code: 'GRADER_BUSY',
      status: 503,
    });
    const mat = dung({
      tra: (h) =>
        h.onExit({
          code: null,
          stderrTail: 'ECONNREFUSED',
          error: 'UNREACHABLE',
        }),
    });
    expect(await maLoi(mat.svc.run(1, 'x', ''))).toEqual({
      code: 'GRADER_OFFLINE',
      status: 503,
    });
  });

  it('runner CŨ (chưa biết job script, trả giá trị của solve thay vì stdout) → 503 GRADER_OFFLINE để trang chạy trong trình duyệt', async () => {
    const { svc } = dung({
      tra: (h) => {
        h.onMessage({
          type: 'result',
          index: 0,
          ok: false,
          json: null,
          error: "NameError: name 'solve' is not defined",
        });
        h.onMessage({ type: 'done' });
        h.onExit({ code: 0, stderrTail: '' });
      },
    });
    expect(await maLoi(svc.run(1, 'print(1)', ''))).toEqual({
      code: 'GRADER_OFFLINE',
      status: 503,
    });
    const { svc: svc2 } = dung({
      tra: (h) => {
        h.onMessage({ type: 'result', index: 0, ok: true, json: { a: 1 } });
        h.onExit({ code: 0, stderrTail: '' });
      },
    });
    expect(await maLoi(svc2.run(1, 'print(1)', ''))).toEqual({
      code: 'GRADER_OFFLINE',
      status: 503,
    });
  });

  it('module không có trên máy chấm: trả missingModule để trang chạy lại trong trình duyệt', async () => {
    const { svc } = dung({
      tra: (h) => {
        h.onMessage({
          type: 'result',
          index: 0,
          ok: true,
          elapsedMs: 0,
          json: {
            stdout: '',
            stderr: '',
            exitCode: 0,
            missingModule: 'pandas',
          },
        });
        h.onExit({ code: 0, stderrTail: '' });
      },
    });
    expect((await svc.run(1, 'import pandas', '')).missingModule).toBe(
      'pandas',
    );
  });
});
