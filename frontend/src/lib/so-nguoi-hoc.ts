import { apiFetch, asList, findEnrollment } from './api.ts';
import { loaiTaiKhoan } from './auth-session.ts';
import { completedLessonSet, hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from './course-progress.ts';
import { docCup } from './cup.ts';
import { EMPTY_USER, type RoomUser } from './goc-hoc.ts';

export function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function doc<T>(path: string, lay: (data: unknown) => T | null, khi404?: T): Promise<T | null> {
  try {
    const res = await apiFetch(path);
    if (res.status === 404 && khi404 !== undefined) return khi404;
    if (!res.ok) return null;
    return lay((await res.json()) as unknown);
  } catch {
    return null;
  }
}

const soHay = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export type KetQua = { user: RoomUser; done: number[] };

type NamThu = {
  done: number[] | null;
  xp: number | null;
  name: string | null;
  cups: RoomUser['cups'];
  board: { list: NonNullable<RoomUser['board']>; me: RoomUser['rank'] } | null;
};

const docBaiXong = (enrolled: unknown, courseId: string, total: number): number[] | null => {
  if (!Array.isArray(enrolled)) return null;
  const raw = findEnrollment(enrolled as Array<Record<string, unknown>>, courseId)?.completedLessonNumbers;
  return Array.isArray(raw) ? [...completedLessonSet(raw, total)] : null;
};

const docTen = (n: unknown): string | null => (typeof n === 'string' && n.trim() ? n.trim() : null);

const docBang = (entries: unknown): NamThu['board'] => {
  if (!Array.isArray(entries)) return null;
  const rows = (entries as Array<Record<string, unknown>>).map((e) => ({
    rank: soHay(e.rank) ?? 0,
    name: typeof e.name === 'string' ? e.name : '',
    value: soHay(e.value) ?? 0,
    isMe: e.is_me === true,
  }));
  const me = rows.find((r) => r.isMe) ?? null;
  return { list: rows, me: me ? { rank: me.rank, value: me.value } : null };
};

let gopGanNhat: { access: string | null; data: Record<string, unknown> } | null = null;
export const tongQuanGanNhat = () => gopGanNhat;

export function taiKhoanCua(session: ReturnType<typeof phienTrongMay>): 'that' | 'khach' {
  return session.access && loaiTaiKhoan(session.access) === 'that' ? 'that' : 'khach';
}

export function phienTrongMay() {
  return {
    access: lsGet(LS_ACCESS),
    legacyRefresh: lsGet(LS_LEGACY_REFRESH),
    cookie: typeof document === 'undefined' ? null : document.cookie,
  };
}

export async function laySo(courseId: string, total: number): Promise<KetQua> {
  const session = phienTrongMay();
  if (!hasStoredSession(session)) return { user: EMPTY_USER, done: [] };

  const CHUA_CO = 'chua-co' as const;
  const gop = await doc<NamThu | typeof CHUA_CO>(
    '/api/me/overview',
    (data) => {
      const d = (data ?? {}) as Record<string, unknown>;
      gopGanNhat = { access: lsGet(LS_ACCESS), data: d };
      return {
        done: docBaiXong(d.enrolled, courseId, total),
        xp: soHay(d.xp),
        name: docTen(d.name),
        cups: docCup(d.cups),
        board: docBang((d.leaderboard as Record<string, unknown> | null | undefined)?.entries),
      };
    },
    CHUA_CO,
  );

  let so: NamThu;
  if (gop === CHUA_CO) {
    const [done, xp, name, board] = await Promise.all([
      doc('/api/enrolled', (data) => docBaiXong(asList(data, 'enrolled'), courseId, total)),
      doc('/api/stats', (data) => soHay((data as { xp?: unknown })?.xp)),
      doc('/api/user', (data) => docTen((data as { name?: unknown })?.name)),
      doc('/api/leaderboard', (data) => docBang(asList(data, 'entries'))),
    ]);
    so = { done, xp, name, cups: null, board };
  } else {
    so = gop ?? { done: null, xp: null, name: null, cups: null, board: null };
  }

  const { done, xp, name, cups, board } = so;
  return {
    user: {
      signedIn: true,
      taiKhoan: taiKhoanCua(session),
      name,
      xp,
      lessonsDone: done ? done.length : null,
      rank: board ? board.me : null,
      cups,
      board: board ? board.list : null,
    },
    done: done ?? [],
  };
}
