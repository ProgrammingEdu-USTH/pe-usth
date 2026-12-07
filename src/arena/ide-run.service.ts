import { HttpStatus, Injectable } from '@nestjs/common';
import { isGuestUser } from 'src/auth/auth.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ArenaGraderService } from './arena-grader.service';
import { ArenaHttpError } from './arena.errors';
import type { SandboxExit, SandboxHandle } from './grader/docker-sandbox';

/**
 * Bàn thí nghiệm (/ide) chạy mã trên MÁY CHẤM (arena-runner trên Azure, cùng sandbox Docker với Arena).
 *
 * Vì sao có lại một đường chạy ở máy chủ sau khi đã xoá `src/python-runner/` (25/10/2026): chủ dự án muốn
 * người đã đăng nhập chạy nhanh hơn — không phải tải ~6 MB Python vào trình duyệt ở lần chạy đầu, và mã
 * nặng chạy CPython native. Pyodide trong trình duyệt VẪN là đường mặc định của khách và là đường dự
 * phòng: máy chấm tắt/bận, hoặc mã import module image không có (numpy, pandas, matplotlib…) thì trang
 * chạy lại trong trình duyệt. "Xem từng bước" vẫn chỉ chạy trong trình duyệt.
 *
 * Chỉ tài khoản THẬT (chủ dự án quyết 02/12/2026): khách ẩn danh mở tab mới là thành người mới, nên giới
 * hạn theo người không giữ được, và máy chấm dùng chung với Arena (VM 1 GB RAM).
 * Không dựng runner riêng: dùng transport của ArenaGraderService (ARENA_GRADER_SANDBOX=remote|docker).
 */
export type IdeRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  /** Có: mã import module mà máy chấm không có — trang chạy lại bằng Pyodide. */
  missingModule?: string;
};

/** Trần chờ cả lượt (gồm xếp hàng ở runner ≤ 10 s + chạy ≤ 10 s trong container). */
const RUN_DEADLINE_MS = 25_000;

const str = (v: unknown, max = 200_000) =>
  typeof v === 'string' ? v.slice(0, max) : '';

/** Đọc trường `json` của thông điệp `result` từ script-harness; null nếu hình dạng lạ. */
export function docKetQua(m: Record<string, unknown>): IdeRunResult | null {
  const j = m.json;
  if (!j || typeof j !== 'object') return null;
  const r = j as Record<string, unknown>;
  // Runner CŨ (build từ PE-3d, chưa biết job "script") bỏ qua `kind` và chấm như bài Arena: `json` là giá trị
  // trả về của solve(), không có `stdout`. Coi đó là "máy chấm chưa chạy được" để trang chạy trong trình duyệt.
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

  /** Có chạy trên máy chấm được không — trang /ide hỏi trước để khỏi gửi vô ích. */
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
    // pyodide trong backend không có Python thật cho chương trình tự do: chỉ docker/remote mới chạy.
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
      // eslint-disable-next-line prefer-const -- `let` CỐ Ý: transport có thể gọi onExit ngay trong start() (lỗi kết nối tức thì).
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
