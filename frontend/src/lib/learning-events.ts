import { apiFetch } from './api.ts';
import { laDoiNguoi } from './api.ts';
import {
  GIOI_HAN,
  NGUONG_PHIEN_MS,
  TRAN_BYTE_MOI_LO,
  TRAN_DEM,
  TRAN_KHOANG_CACH_MS,
  type LearningEventKind,
  type MoiTruongChay,
} from './learning-event-kinds.ts';

export type BoiCanhBai = {
  courseId: string;
  lessonNo: number;
  env?: MoiTruongChay;
};

export type SuKienGui = {
  eid: string;
  kind: LearningEventKind;
  courseId: string | null;
  lessonNo: number | null;
  screenKey: string | null;
  payload: Record<string, unknown> | null;
  clientAt: string;
};

export const NHIP_DAY_MS = 10_000;
export const NGUONG_SO_LUONG = 20;

export const NGUONG_GOP_SUA_MS = 1_500;

export function sinhEid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function soByte(value: unknown): number {
  const s = JSON.stringify(value) ?? '';
  return new TextEncoder().encode(s).length;
}

export function bamMa(code: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const CAU_LOI_HA_TANG = [
  'Không tải được bộ chạy Python',
  'Tải Python quá lâu',
  'Đang chạy một lượt khác',
] as const;

export function laLoiHaTang(error?: string): boolean {
  if (!error) return false;
  return CAU_LOI_HA_TANG.some((cau) => error.includes(cau));
}

export const CAU_QUA_HAN = 'vượt giới hạn 5 giây';

export function laQuaHan(error?: string): boolean {
  return Boolean(error && error.includes(CAU_QUA_HAN));
}

export function loaiLoi(error?: string): { errorType: string | null; errorMessage: string | null } {
  if (!error) return { errorType: null, errorMessage: null };
  const dong = error
    .split('\n')
    .map((d) => d.trim())
    .filter(Boolean);
  for (let i = dong.length - 1; i >= 0; i--) {
    const m = /^([A-Za-z_][A-Za-z0-9_.]*(?:Error|Exception|Warning|Exit|Interrupt))\b:?\s*(.*)$/.exec(
      dong[i],
    );
    if (m) return { errorType: m[1], errorMessage: dong[i] };
  }
  return { errorType: null, errorMessage: dong[dong.length - 1] ?? null };
}

export function dauVetTruot(d: {
  codeHash: string;
  failed: string[];
  errorType: string | null;
}): string {
  return `${d.codeHash}|${[...d.failed].sort().join('\u0001')}|${d.errorType ?? ''}`;
}

export function khoangCach(truoc: number | undefined, bayGio: number): number | null {
  if (truoc === undefined) return null;
  const d = bayGio - truoc;
  return d >= 0 && d <= TRAN_KHOANG_CACH_MS ? d : null;
}

export function laPhienMoi(truoc: number | undefined, bayGio: number): boolean {
  return truoc === undefined || bayGio - truoc > NGUONG_PHIEN_MS;
}

export type LuotChay = {
  submit: boolean;
  code: string;
  tests: { name: string; passed: boolean }[];
  total: number;
  error?: string;
  machineMs: number;
};

type Lo = { events: SuKienGui[]; sentAt: string };

type Gui = (lo: Lo) => void;

export type BoGhi = {
  datDongY: (co: boolean) => void;
  daDongY: () => boolean;
  datBoiCanh: (ctx: BoiCanhBai | null) => void;
  boiCanh: () => BoiCanhBai | null;
  ghi: (kind: LearningEventKind, them?: { screenKey?: string; payload?: Record<string, unknown> }) => void;
  ghiSuaMa: () => void;
  ghiLuotChay: (luot: LuotChay, screenKey?: string) => void;
  day: () => void;
  dangCho: () => number;
  ghiBamDung: (screenKey?: string) => void;
};

export function taoBoGhi(opts: {
  gui: Gui;
  now?: () => number;
  hen?: (fn: () => void, ms: number) => () => void;
  nhipMs?: number;
  nguongSoLuong?: number;
}): BoGhi {
  const now = opts.now ?? (() => Date.now());
  const hen =
    opts.hen ??
    ((fn, ms) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    });
  const nhipMs = opts.nhipMs ?? NHIP_DAY_MS;
  const nguong = opts.nguongSoLuong ?? NGUONG_SO_LUONG;

  let dongY = false;
  let ctx: BoiCanhBai | null = null;
  let hangCho: SuKienGui[] = [];
  let huyHen: (() => void) | null = null;
  const vetTruoc = new Map<string, { dauVet: string; lan: number }>();
  const lucTruoc = new Map<string, number>();
  const soLuot = new Map<string, number>();
  const soSua = new Map<string, number>();
  const lucSuaTruoc = new Map<string, number>();

  function khoaBai(): string {
    return ctx ? `${ctx.courseId}#${ctx.lessonNo}` : '';
  }

  function thoiHen() {
    huyHen?.();
    huyHen = null;
  }

  function datHen() {
    if (huyHen) return;
    huyHen = hen(() => {
      huyHen = null;
      day();
    }, nhipMs);
  }

  function gomLo(): SuKienGui[] {
    const lo: SuKienGui[] = [];
    let byte = 2;
    for (const e of hangCho) {
      if (lo.length >= GIOI_HAN.suKienMoiLo) break;
      const them = soByte(e) + 1;
      if (lo.length && byte + them > TRAN_BYTE_MOI_LO) break;
      lo.push(e);
      byte += them;
    }
    return lo;
  }

  function day() {
    thoiHen();
    if (!dongY) {
      hangCho = [];
      return;
    }
    if (!hangCho.length) return;
    const lo = gomLo();
    hangCho = hangCho.slice(lo.length);
    try {
      opts.gui({ events: lo, sentAt: new Date(now()).toISOString() });
    } catch {
    }
    if (hangCho.length) datHen();
  }

  function ghi(
    kind: LearningEventKind,
    them?: { screenKey?: string; payload?: Record<string, unknown> },
  ) {
    if (!dongY || !ctx) return;
    const payload =
      ctx.env && them?.payload
        ? { env: ctx.env, ...them.payload }
        : ctx.env
          ? { env: ctx.env }
          : (them?.payload ?? null);
    hangCho.push({
      eid: sinhEid(),
      kind,
      courseId: ctx.courseId,
      lessonNo: ctx.lessonNo,
      screenKey: them?.screenKey ?? null,
      payload,
      clientAt: new Date(now()).toISOString(),
    });
    while (hangCho.length > TRAN_DEM) hangCho.shift();
    if (hangCho.length >= nguong) day();
    else datHen();
  }

  function ghiSuaMa() {
    if (!dongY || !ctx) return;
    const khoa = khoaBai();
    const bayGio = now();
    if (bayGio - (lucSuaTruoc.get(khoa) ?? -Infinity) < NGUONG_GOP_SUA_MS) return;
    lucSuaTruoc.set(khoa, bayGio);
    soSua.set(khoa, (soSua.get(khoa) ?? 0) + 1);
  }

  function ghiLuotChay(luot: LuotChay, screenKey?: string) {
    if (!dongY || !ctx) return;
    const khoa = khoaBai();
    const truoc = lucTruoc.get(khoa);
    const bayGio = now();
    lucTruoc.set(khoa, bayGio);

    if (laLoiHaTang(luot.error)) {
      ghi('X-Runtime.Failure', {
        screenKey,
        payload: {
          submit: luot.submit,
          reason: luot.error,
          machineMs: luot.machineMs,
        },
      });
      return;
    }

    if (laQuaHan(luot.error)) {
      ghi('X-Run.Interrupted', {
        screenKey,
        payload: { reason: 'timeout', submit: luot.submit, machineMs: luot.machineMs },
      });
      return;
    }

    const lan = (soLuot.get(khoa) ?? 0) + 1;
    soLuot.set(khoa, lan);
    const sua = soSua.get(khoa) ?? 0;
    soSua.set(khoa, 0);
    const codeHash = bamMa(luot.code);
    const truot = luot.tests.filter((t) => !t.passed).map((t) => t.name);
    const { errorType, errorMessage } = loaiLoi(luot.error);
    const passed =
      !luot.error && luot.total > 0 && luot.tests.length === luot.total && !truot.length;
    const dauVet = dauVetTruot({ codeHash, failed: truot, errorType });
    const cu = vetTruoc.get(khoa);
    const sameAsPrev = Boolean(cu && cu.dauVet === dauVet);

    ghi(luot.submit ? 'Submit' : 'Run.Test', {
      screenKey,
      payload: {
        passed,
        total: luot.total,
        failed: truot,
        errorType,
        errorMessage,
        sameAsPrev,
        editsSinceLastRun: sua,
        machineMs: luot.machineMs,
        attemptNo: lan,
        sincePrevMs: khoangCach(truoc, bayGio),
        newSession: laPhienMoi(truoc, bayGio),
      },
    });

    if (passed) {
      vetTruoc.delete(khoa);
      return;
    }
    const chuoi = sameAsPrev && cu ? cu.lan + 1 : 1;
    vetTruoc.set(khoa, { dauVet, lan: chuoi });
    if (chuoi >= 2) {
      ghi('X-Repeat.Fail', {
        screenKey,
        payload: { repeatStreak: chuoi, failed: truot, errorType, attemptNo: lan },
      });
    }
  }

  function ghiBamDung(screenKey?: string) {
    ghi('X-Run.Interrupted', { screenKey, payload: { reason: 'stop' } });
  }

  return {
    datDongY: (co) => {
      dongY = co === true;
      if (!dongY) {
        thoiHen();
        hangCho = [];
        vetTruoc.clear();
        lucTruoc.clear();
        soLuot.clear();
        soSua.clear();
        lucSuaTruoc.clear();
      }
    },
    daDongY: () => dongY,
    datBoiCanh: (next) => {
      if (ctx && next && (ctx.courseId !== next.courseId || ctx.lessonNo !== next.lessonNo)) {
        day();
      }
      ctx = next;
      if (!next) day();
    },
    boiCanh: () => ctx,
    ghi,
    ghiSuaMa,
    ghiLuotChay,
    ghiBamDung,
    day,
    dangCho: () => hangCho.length,
  };
}

function guiThat(lo: Lo): void {
  void apiFetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lo),
    keepalive: true,
  }).catch(() => undefined);
}

const BO_GHI = taoBoGhi({ gui: guiThat });

export const datDongYGhiNhatKy = BO_GHI.datDongY;
export const daDongYGhiNhatKy = BO_GHI.daDongY;
export const datBoiCanhBai = BO_GHI.datBoiCanh;
export const ghiSuKien = BO_GHI.ghi;
export const ghiSuaMa = BO_GHI.ghiSuaMa;
export const ghiLuotChay = BO_GHI.ghiLuotChay;
export const ghiBamDung = BO_GHI.ghiBamDung;
export const dayNgay = BO_GHI.day;

let daGanNghe = false;

export function batDauGhi(): void {
  if (daGanNghe || typeof document === 'undefined') return;
  daGanNghe = true;
  const khiAn = () => {
    if (document.visibilityState === 'hidden') BO_GHI.day();
  };
  document.addEventListener('visibilitychange', khiAn);
  window.addEventListener('pagehide', () => BO_GHI.day());
  window.addEventListener('storage', (e) => {
    if (laDoiNguoi(e)) BO_GHI.datDongY(false);
  });
}
