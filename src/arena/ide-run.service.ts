import { HttpStatus, Injectable } from '@nestjs/common';
import { isGuestUser } from 'src/auth/auth.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ArenaGraderService } from './arena-grader.service';
import { ArenaHttpError } from './arena.errors';
import type { SandboxExit, SandboxHandle } from './grader/docker-sandbox';

export type IdeRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  missingModule?: string;
};

const RUN_DEADLINE_MS = 25_000;

const str = (v: unknown, max = 200_000) =>
  typeof v === 'string' ? v.slice(0, max) : '';

export function docKetQua(m: Record<string, unknown>): IdeRunResult | null {
  const j = m.json;
  if (!j || typeof j !== 'object') return null;
  const r = j as Record<string, unknown>;
  if (typeof r.stdout !== 'string') return null;
  const code = r.exitCode;
  return {
    stdout: str(r.stdout),
    stderr: str(r.stderr),
    exitCode: typeof code === 'number' && Number.isInteger(code) ? code : null,
    timedOut: r.timedOut === true,
    outputTruncated: r.outputTruncated === true,
    durationMs:
      typeof m.elapsedMs === 'number' && m.elapsedMs >= 0
        ? Math.round(m.elapsedMs)
        : 0,
    ...(typeof r.missingModule === 'string' && r.missingModule
      ? { missingModule: r.missingModule.slice(0, 100) }
      : {}),
  };
}

@Injectable()
export class IdeRunService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grader: ArenaGraderService,
  ) {}

  status(): { server: boolean } {
    return { server: this.serverReady() };
  }

  private serverReady(): boolean {
    return this.grader.transport.kind !== 'pyodide' && this.grader.isReady();
  }

  async run(
    userId: number,
    code: string,
    stdin: string,
  ): Promise<IdeRunResult> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true, email: true, oauthProvider: true },
    });
    if (!u || isGuestUser(u)) {
      throw new ArenaHttpError(
        HttpStatus.FORBIDDEN,
        'LOGIN_REQUIRED',
        'Đăng nhập để chạy mã trên máy chủ — tài khoản khách chạy trong trình duyệt',
      );
    }
    if (!this.serverReady()) {
      throw new ArenaHttpError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'GRADER_OFFLINE',
        'Máy chạy mã chưa bật — chạy trong trình duyệt',
      );
    }
    return new Promise<IdeRunResult>((resolve, reject) => {
      let xong = false;
      let ketQua: IdeRunResult | null = null;
      let loi = '';
      // eslint-disable-next-line prefer-const
      let handle: SandboxHandle | undefined;
      const ket = (fn: () => void) => {
        if (xong) return;
        xong = true;
        clearTimeout(hen);
        fn();
      };
      const hen = setTimeout(() => {
        handle?.stop();
        ket(() =>
          resolve({
            stdout: '',
            stderr: '',
            exitCode: null,
            timedOut: true,
            outputTruncated: false,
            durationMs: RUN_DEADLINE_MS,
          }),
        );
      }, RUN_DEADLINE_MS);
      handle = this.grader.transport.start(
        { kind: 'script', code, calls: [{ index: 0, args: [stdin] }] },
        {
          onMessage: (m) => {
            if (m.type === 'result') ketQua = docKetQua(m);
            else if (m.type === 'fatal') loi = str(m.message, 300);
            if (ketQua) ket(() => resolve(ketQua as IdeRunResult));
          },
          onExit: (e: SandboxExit) => {
            if (ketQua) return ket(() => resolve(ketQua as IdeRunResult));
            ket(() =>
              reject(
                e.error === 'BUSY'
                  ? new ArenaHttpError(
                      HttpStatus.SERVICE_UNAVAILABLE,
                      'GRADER_BUSY',
                      'Máy chạy mã đang bận, thử lại sau',
                      3,
                    )
                  : new ArenaHttpError(
                      HttpStatus.SERVICE_UNAVAILABLE,
                      'GRADER_OFFLINE',
                      loi
                        ? `Máy chạy mã gặp lỗi: ${loi}`
                        : 'Không kết nối được máy chạy mã — chạy trong trình duyệt',
                    ),
              ),
            );
          },
        },
      );
    });
  }
}
