/**
 * Số của người học (bài đã xong, XP, tên, huy hiệu, hạng) — một chỗ lấy cho mọi màn đọc nó.
 *
 * Tách khỏi `components/goc-hoc/StudyRoom.tsx` (TV-28) vì các màn Ôn tập, Thành tựu, Hồ sơ của Đài thiên văn
 * cần đúng các con số này. Mỗi nơi tự viết một bản là mỗi nơi tự viết một PHÉP CHẶN PHIÊN, và bản nào quên
 * thì mỗi con bot mở trang công khai ra một tài khoản khách (`apiFetch` gặp 401 là tự tạo khách).
 *
 * LUẬT, giữ nguyên khi thêm đường mới: máy chưa có phiên ⇒ `laySo` trả `EMPTY_USER` và KHÔNG gọi mạng.
 */

import { apiFetch, asList, findEnrollment } from './api.ts';
import { loaiTaiKhoan } from './auth-session.ts';
import { completedLessonSet, hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from './course-progress.ts';
import { EMPTY_USER, type RoomUser } from './goc-hoc.ts';

export function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Một lượt gọi "chỉ-phiên": lỗi mạng, 4xx hay JSON rác đều thành `null`. */
async function doc<T>(path: string, lay: (data: unknown) => T | null): Promise<T | null> {
  try {
    const res = await apiFetch(path);
    if (!res.ok) return null;
    return lay((await res.json()) as unknown);
  } catch {
    return null;
  }
}

const soHay = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Kết quả một lượt đi lấy số: các con số để HIỆN, và tập bài đã xong để DỰNG. */
export type KetQua = { user: RoomUser; done: number[] };

/** Có phiên mà không có access trong localStorage (chỉ còn cookie mốc) thì coi là khách: an toàn hơn là hiện "Đăng xuất" nhầm. */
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

/**
 * Đi lấy số của người học. Chưa có phiên ⇒ trả về `EMPTY_USER` và KHÔNG gọi gì.
 *
 * Năm đường, năm thứ khác nhau, và mỗi đường hỏng riêng được:
 *  · `/api/enrolled`      → `completedLessonNumbers` (chỉ đường này trả nó —
 *                           `/api/courses-enrolled` KHÔNG có, nên đừng đổi);
 *  · `/api/stats`         → tổng XP;
 *  · `/api/user`          → tên tài khoản;
 *  · `/api/achievements`  → huy hiệu (hiện trả MẢNG RỖNG: chưa dòng mã nào ghi
 *                           vào bảng danh mục thành tựu, mà vẫn HTTP 200 — nên
 *                           màn Thành tựu phải phân biệt "rỗng" với "không đọc
 *                           được", xem `body('achievements')` trong engine.js);
 *  · `/api/leaderboard`   → bảng xếp hạng theo XP.
 */
export async function laySo(courseId: string, total: number): Promise<KetQua> {
  const session = phienTrongMay();
  if (!hasStoredSession(session)) return { user: EMPTY_USER, done: [] };

  const [done, xp, name, badges, board] = await Promise.all([
    doc<number[]>('/api/enrolled', (data) => {
      const row = findEnrollment(asList(data, 'enrolled'), courseId);
      const raw = row?.completedLessonNumbers;
      return Array.isArray(raw) ? [...completedLessonSet(raw, total)] : null;
    }),
    doc<number>('/api/stats', (data) => soHay((data as { xp?: unknown })?.xp)),
    doc<string>('/api/user', (data) => {
      const n = (data as { name?: unknown })?.name;
      return typeof n === 'string' && n.trim() ? n.trim() : null;
    }),
    doc<RoomUser['badgeList']>('/api/achievements', (data) =>
      asList<Record<string, unknown>>(data, 'achievements').map((a) => ({
        code: typeof a.code === 'string' ? a.code : '',
        name: typeof a.name === 'string' ? a.name : '',
        unlocked: a.unlocked === true,
      })),
    ),
    doc<{ list: RoomUser['board']; me: RoomUser['rank'] }>('/api/leaderboard', (data) => {
      const rows = asList<Record<string, unknown>>(data, 'entries').map((e) => ({
        rank: soHay(e.rank) ?? 0,
        name: typeof e.name === 'string' ? e.name : '',
        value: soHay(e.value) ?? 0,
        isMe: e.is_me === true,
      }));
      const me = rows.find((r) => r.isMe) ?? null;
      return { list: rows, me: me ? { rank: me.rank, value: me.value } : null };
    }),
  ]);

  return {
    user: {
      signedIn: true,
      taiKhoan: taiKhoanCua(session),
      name,
      xp,
      lessonsDone: done ? done.length : null,
      badges: badges
        ? { done: badges.filter((b) => b.unlocked).length, total: badges.length }
        : null,
      rank: board ? board.me : null,
      badgeList: badges,
      board: board ? board.list : null,
    },
    // Tập bài đã xong đi RIÊNG khỏi `user`: nó không phải một con số để hiện ra
    // mà là nguyên liệu dựng trạng thái của từng cuốn sách trên kệ.
    done: done ?? [],
  };
}
