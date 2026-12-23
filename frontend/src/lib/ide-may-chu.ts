/**
 * Bàn thí nghiệm (/ide) chạy mã trên MÁY CHỦ — máy chấm Arena trên Azure, sandbox Docker (backend:
 * src/arena/ide-run.service.ts, route POST /api/python/run).
 *
 * Luật (chủ dự án quyết 02/12/2026): CHỈ tài khoản thật. Khách và người chưa có phiên chạy Pyodide trong
 * trình duyệt như trước — không gọi mạng nào, nên trang công khai này không tự tạo khách (bẫy "apiFetch
 * gặp 401 là TỰ TẠO tài khoản khách"). Máy chủ không dùng được, hoặc mã import thư viện máy chủ không có
 * (numpy, pandas, matplotlib…) thì trang CHẠY LẠI trong trình duyệt và nói một câu vì sao.
 *
 * Logic thuần ở đây để `node --test` import được (cùng tiền lệ với ide-runner.ts); IdeClient chỉ nối dây.
 */
import { loaiTaiKhoan } from './auth-session.ts';
import type { IdeRunResult } from './ide-runner.ts';

/** Trần chờ ở trình duyệt: backend tự dừng ở 25 s (xếp hàng ≤ 10 s + chạy ≤ 10 s). */
export const IDE_MAY_CHU_TIMEOUT_MS = 30_000;
/** Máy chủ vừa báo tắt/bận/mất kết nối thì thôi hỏi trong ngần này — đỡ một vòng mạng mỗi lần bấm Chạy. */
export const IDE_MAY_CHU_NGHI_MS = 60_000;
/** Python của image sandbox trên máy chấm (python:3.12-slim) — khác 3.14 của Pyodide, nên phải nói ra. */
export const IDE_MAY_CHU_PYTHON = '3.12';

export type KetQuaMayChu =
  | { kind: 'ok'; result: IdeRunResult }
  /** Người học bấm "■ Dừng" giữa lúc chờ máy chủ. */
  | { kind: 'dung' }
  /** Chạy lại trong trình duyệt; `ghiChu` là câu hiện kèm kết quả. */
  | { kind: 'trinh-duyet'; ghiChu: string };

let nghiDen = 0;

/** Chỉ tài khoản thật mới đi máy chủ (khách/không phiên: Pyodide, không gọi mạng). */
export function nenChayMayChu(access: string | null, bayGio = Date.now()): boolean {
  return loaiTaiKhoan(access) === 'that' && bayGio >= nghiDen;
}

/** Chỉ để test: quên lần nghỉ trước. */
export function _quenNghi(): void {
  nghiDen = 0;
}

const so = (v: unknown, macDinh = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : macDinh);

/** Đọc phản hồi của POST /api/python/run. Thuần: không gọi mạng, không đụng đồng hồ ngoài `bayGio`. */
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
  // Tắt/bận/mất kết nối/lỗi máy chủ: nghỉ một lúc. 401/403 (phiên hết, khách) thì không — lần sau có thể đã khác.
  if (status === 0 || status >= 500 || status === 429) nghiDen = bayGio + IDE_MAY_CHU_NGHI_MS;
  const vi =
    err.code === 'GRADER_BUSY' || status === 429
      ? 'Máy chủ đang bận'
      : status === 401 || status === 403
        ? 'Phiên đăng nhập chưa dùng được trên máy chủ'
        : 'Máy chủ chạy mã chưa sẵn sàng';
  return { kind: 'trinh-duyet', ghiChu: `${vi}, nên mã này đã chạy trong trình duyệt.` };
}

/** Gửi mã lên máy chủ. `fetcher` là apiFetch của app (refresh phiên khi 401). */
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
  // Ghép tay thay vì `AbortSignal.any`: iPhone iOS 17.3 trở xuống không có hàm đó, lỗi rơi vào `catch` bên dưới rồi bị
  // đọc thành "máy chủ chưa sẵn sàng", nên tài khoản thật trên các máy ấy không bao giờ chạy được trên máy chủ.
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
