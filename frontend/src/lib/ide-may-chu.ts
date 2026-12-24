import { loaiTaiKhoan } from './auth-session.ts';
import type { IdeRunResult } from './ide-runner.ts';

export const IDE_MAY_CHU_TIMEOUT_MS = 30_000;
export const IDE_MAY_CHU_NGHI_MS = 60_000;
export const IDE_MAY_CHU_PYTHON = '3.12';

export type KetQuaMayChu =
  | { kind: 'ok'; result: IdeRunResult }
  | { kind: 'dung' }
  | { kind: 'trinh-duyet'; ghiChu: string };

let nghiDen = 0;

export function nenChayMayChu(access: string | null, bayGio = Date.now()): boolean {
  return loaiTaiKhoan(access) === 'that' && bayGio >= nghiDen;
}

export function _quenNghi(): void {
  nghiDen = 0;
}

const so = (v: unknown, macDinh = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : macDinh);

export function docPhanHoiMayChu(status: number, body: unknown, bayGio = Date.now()): KetQuaMayChu {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  if (status === 200 && typeof b.stdout === 'string') {
    if (typeof b.missingModule === 'string' && b.missingModule) {
      return {
        kind: 'trinh-duyet',
        ghiChu: `Máy chủ chưa có thư viện ${b.missingModule}, nên mã này đã chạy trong trình duyệt.`,
      };
    }
    const code = b.exitCode;
    return {
      kind: 'ok',
      result: {
        stdout: b.stdout,
        stderr: typeof b.stderr === 'string' ? b.stderr : '',
        exitCode: typeof code === 'number' ? code : null,
        timedOut: b.timedOut === true,
        outputTruncated: b.outputTruncated === true,
        durationMs: so(b.durationMs),
      },
    };
  }
  const err = b.error && typeof b.error === 'object' ? (b.error as Record<string, unknown>) : {};
  if (status === 0 || status >= 500 || status === 429) nghiDen = bayGio + IDE_MAY_CHU_NGHI_MS;
  const vi =
    err.code === 'GRADER_BUSY' || status === 429
      ? 'Máy chủ đang bận'
      : status === 401 || status === 403
        ? 'Phiên đăng nhập chưa dùng được trên máy chủ'
        : 'Máy chủ chạy mã chưa sẵn sàng';
  return { kind: 'trinh-duyet', ghiChu: `${vi}, nên mã này đã chạy trong trình duyệt.` };
}

export async function chayTrenMayChu(
  code: string,
  {
    fetcher,
    signal,
    stdin = '',
  }: {
    fetcher: (path: string, opts: RequestInit) => Promise<Response>;
    signal: AbortSignal;
    stdin?: string;
  },
): Promise<KetQuaMayChu> {
  const cat = new AbortController();
  const huy = () => cat.abort();
  if (signal.aborted) huy();
  signal.addEventListener('abort', huy);
  const hen = setTimeout(huy, IDE_MAY_CHU_TIMEOUT_MS);
  try {
    const res = await fetcher('/api/python/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, stdin }),
      signal: cat.signal,
    });
    const body: unknown = await res.json().catch(() => null);
    return docPhanHoiMayChu(res.status, body);
  } catch {
    if (signal.aborted) return { kind: 'dung' };
    return docPhanHoiMayChu(0, null);
  } finally {
    clearTimeout(hen);
    signal.removeEventListener('abort', huy);
  }
}
