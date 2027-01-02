import { baoTai, mangYeu, tienTrinh } from './tai-python.ts';

export type IdeRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  queuedMs?: number;
  cutBy?: 'timeout' | 'user';
  choNhap?: boolean;
};

export class IdeRunnerError extends Error {
  taiCham?: boolean;
}

const WORKER_URL = `/static/js/ide.worker.js${process.env.NEXT_PUBLIC_TEM_IDE ?? ''}`;

export const IDE_RUN_TIMEOUT_MS = 15_000;

export const IDE_LOAD_TIMEOUT_MS = 60_000;

export const IDE_OUTPUT_CAP_CHARS = 60_000;

export const IDE_COUNTDOWN_FROM_MS = 5_000;

export function countdownSeconds(elapsedMs: number, timeoutMs = IDE_RUN_TIMEOUT_MS): number | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
  const conLai = timeoutMs - elapsedMs;
  if (conLai > IDE_COUNTDOWN_FROM_MS) return null;
  return Math.max(0, Math.ceil(conLai / 1000));
}

let worker: Worker | null = null;

function spawn(): Worker {
  const w = new Worker(WORKER_URL, { type: 'module' });
  worker = w;
  return w;
}

export function sharedIdeWorker(): Worker {
  return worker ?? spawn();
}

export function dropIdeWorker(): void {
  worker = null;
}

export function warmIdeRunner(): void {
  if (worker || mangYeu()) return;
  try {
    spawn().postMessage({ type: 'warmup', kemBoThu: true });
  } catch {
    worker = null;
  }
}

let dungLanChay: (() => void) | null = null;

export function stopInBrowser(): boolean {
  const dung = dungLanChay;
  if (!dung) return false;
  dung();
  return true;
}

export function disposeIdeRunner(): void {
  worker?.terminate();
  worker = null;
  dungLanChay = null;
}

export type NhapIde = { dong: string[]; hat: number; het: boolean };

export function runInBrowser(code: string, onStarted?: () => void, nhap?: NhapIde): Promise<IdeRunResult> {
  return new Promise((resolve, reject) => {
    let w: Worker;
    try {
      w = worker ?? spawn();
    } catch (error) {
      reject(new IdeRunnerError(`Không tạo được worker: ${String(error)}`));
      return;
    }

    let t0 = Date.now();
    let daChay = false;
    let xong = false;
    const het = (fn: () => void) => {
      if (xong) return;
      xong = true;
      clearTimeout(hen);
      baoTai(null);
      dungLanChay = null;
      w.onmessage = null;
      w.onerror = null;
      fn();
    };

    let phanDaNhan = { stdout: '', stderr: '', outputTruncated: false };

    const cat = (cutBy: 'timeout' | 'user') =>
      het(() => {
        w.terminate();
        worker = null;
        warmIdeRunner();
        resolve({
          stdout: phanDaNhan.stdout,
          stderr: phanDaNhan.stderr,
          exitCode: null,
          timedOut: true,
          cutBy,
          outputTruncated: phanDaNhan.outputTruncated,
          durationMs: Date.now() - t0,
          queuedMs: 0,
        });
      });

    const boViTaiCham = () =>
      het(() => {
        w.terminate();
        worker = null;
        const loi = new IdeRunnerError(`Tải Python không tiến thêm trong ${IDE_LOAD_TIMEOUT_MS / 1000} giây`);
        loi.taiCham = true;
        reject(loi);
      });
    let hen = setTimeout(boViTaiCham, IDE_LOAD_TIMEOUT_MS);
    dungLanChay = () => cat('user');

    w.onmessage = ({ data }) => {
      if (!data) return;
      if (data.loai && data.loai !== 'run') return;
      if (data.type === 'started') {
        daChay = true;
        t0 = Date.now();
        clearTimeout(hen);
        hen = setTimeout(() => cat('timeout'), IDE_RUN_TIMEOUT_MS);
        onStarted?.();
        return;
      }
      if (data.type === 'progress') {
        if (!daChay) {
          clearTimeout(hen);
          hen = setTimeout(boViTaiCham, IDE_LOAD_TIMEOUT_MS);
        }
        const goi = [...code.matchAll(/^\s*(?:import|from)\s+(numpy|pandas|matplotlib)\b/gm)].map((m) => m[1]);
        baoTai(data.xong ? null : tienTrinh(data.bytes, goi));
        return;
      }
      if (data.type === 'partial') {
        phanDaNhan = {
          stdout: String(data.stdout ?? ''),
          stderr: String(data.stderr ?? ''),
          outputTruncated: Boolean(data.outputTruncated),
        };
        return;
      }
      if (data.type === 'result') {
        het(() => {
          const kq = data.result as IdeRunResult;
          if (/\b(MemoryError|OverflowError: cannot fit)\b/.test(kq.stderr)) {
            w.terminate();
            worker = null;
            warmIdeRunner();
          }
          resolve(kq);
        });
      }
      else if (data.type === 'fatal') {
        het(() => {
          w.terminate();
          worker = null;
          reject(new IdeRunnerError(String(data.message)));
        });
      }
    };
    w.onerror = (event) => {
      het(() => {
        w.terminate();
        worker = null;
        reject(new IdeRunnerError(event.message || 'worker dừng đột ngột'));
      });
    };

    w.postMessage({ type: 'run', code, nhap });
  });
}

export const IDE_AUTOSAVE_KEY = 'pe_ide_code';

export const IDE_AUTOSAVE_DEBOUNCE_MS = 800;

export const MAX_IDE_AUTOSAVE_CHARS = 100_000;

type KhoDonGian = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function khoCucBo(): KhoDonGian | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadIdeCode(kho: KhoDonGian | null = khoCucBo()): string | null {
  try {
    const text = kho?.getItem(IDE_AUTOSAVE_KEY);
    if (!text || text.length > MAX_IDE_AUTOSAVE_CHARS) return null;
    return text;
  } catch {
    return null;
  }
}

export function saveIdeCode(code: string, kho: KhoDonGian | null = khoCucBo()): void {
  try {
    if (code.length > MAX_IDE_AUTOSAVE_CHARS) {
      kho?.removeItem(IDE_AUTOSAVE_KEY);
      return;
    }
    kho?.setItem(IDE_AUTOSAVE_KEY, code);
  } catch {
  }
}

export function clearIdeCode(kho: KhoDonGian | null = khoCucBo()): void {
  try {
    kho?.removeItem(IDE_AUTOSAVE_KEY);
  } catch {
  }
}

const DAU_MA_LA = '\u0001';
export const ghiDauLa = (ma: string, la: boolean): string => (la ? DAU_MA_LA + ma : ma);
export const docDauLa = (luu: string): { ma: string; la: boolean } =>
  luu.startsWith(DAU_MA_LA) ? { ma: luu.slice(DAU_MA_LA.length), la: true } : { ma: luu, la: false };

export const IDE_MA_CU_KEY = 'pe_ide_code_cu';

export function loadIdeMaCu(kho: KhoDonGian | null = khoCucBo()): string[] {
  try {
    const ds: unknown = JSON.parse(kho?.getItem(IDE_MA_CU_KEY) || '[]');
    return Array.isArray(ds)
      ? ds.filter((m): m is string => typeof m === 'string' && m.trim() !== '' && m.length <= MAX_IDE_AUTOSAVE_CHARS)
      : [];
  } catch {
    return [];
  }
}

export function saveIdeMaCu(ds: readonly string[], kho: KhoDonGian | null = khoCucBo()): void {
  try {
    if (ds.length) kho?.setItem(IDE_MA_CU_KEY, JSON.stringify(ds));
    else kho?.removeItem(IDE_MA_CU_KEY);
  } catch {
  }
}

export type IdeCodeSource = 'hash' | 'autosave' | 'default';

export function needsLinkConfirm(
  source: IdeCodeSource,
  referrer?: string | null,
): boolean {
  if (source !== 'hash') return false;
  return !tuCungOrigin(referrer);
}

function tuCungOrigin(referrer?: string | null): boolean {
  const raw = referrer ?? (typeof document === 'undefined' ? '' : document.referrer);
  if (!raw) return false;
  try {
    const here = (globalThis as { location?: { origin?: string } }).location?.origin;
    return Boolean(here) && new URL(raw).origin === here;
  } catch {
    return false;
  }
}

export function pickIdeOpeningCode(nguon: {
  hashCode: string | null | undefined;
  savedCode: string | null | undefined;
  defaultCode: string;
}): { code: string; source: IdeCodeSource } {
  const tuLink = nguon.hashCode;
  if (tuLink && tuLink.trim()) return { code: tuLink, source: 'hash' };

  const daLuu = nguon.savedCode;
  if (daLuu && daLuu.trim() && daLuu !== nguon.defaultCode) {
    return { code: daLuu, source: 'autosave' };
  }

  return { code: nguon.defaultCode, source: 'default' };
}
