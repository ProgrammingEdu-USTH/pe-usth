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

/**
 * Một lượt gọi "chỉ-phiên": lỗi mạng, 4xx hay JSON rác đều thành `null`.
 *
 * `khi404` (tuỳ chọn): giá trị trả về khi máy chủ báo 404, để người gọi phân biệt "máy chủ CHƯA CÓ đường này" với
 * "đường này hỏng". Chỉ `/api/me/overview` dùng, xem `laySo`.
 */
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

/** Kết quả một lượt đi lấy số: các con số để HIỆN, và tập bài đã xong để DỰNG. */
export type KetQua = { user: RoomUser; done: number[] };

/** Năm thứ Góc học cần; mỗi thứ `null` = không đọc được, và hỏng riêng được. */
type NamThu = {
  done: number[] | null;
  xp: number | null;
  name: string | null;
  badges: RoomUser['badgeList'];
  board: { list: NonNullable<RoomUser['board']>; me: RoomUser['rank'] } | null;
};

/* Năm phép đọc dưới đây dùng CHUNG cho response gộp và cho năm route cũ: cùng một luật, hai nguồn. Mỗi phép nhận
   đúng mẩu dữ liệu của nó và trả `null` khi mẩu đó không đúng hình. */

const docBaiXong = (enrolled: unknown, courseId: string, total: number): number[] | null => {
  if (!Array.isArray(enrolled)) return null;
  const raw = findEnrollment(enrolled as Array<Record<string, unknown>>, courseId)?.completedLessonNumbers;
  return Array.isArray(raw) ? [...completedLessonSet(raw, total)] : null;
};

const docTen = (n: unknown): string | null => (typeof n === 'string' && n.trim() ? n.trim() : null);

const docHuyHieu = (list: unknown): RoomUser['badgeList'] =>
  Array.isArray(list)
    ? (list as Array<Record<string, unknown>>).map((a) => ({
        code: typeof a.code === 'string' ? a.code : '',
        name: typeof a.name === 'string' ? a.name : '',
        unlocked: a.unlocked === true,
      }))
    : null;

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

/** Response gộp gần nhất của tab này. Hồ sơ người học (ho-so/doc.ts) dùng lại nó thay vì gọi máy chủ thêm một lượt. */
let gopGanNhat: { access: string | null; data: Record<string, unknown> } | null = null;
export const tongQuanGanNhat = () => gopGanNhat;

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
 * MỘT lượt gọi: `/api/me/overview` (#112) trả cả năm thứ. Trước đó là năm lượt gọi song song, và lượt chậm nhất
 * quyết định cả màn (đo trên production: `/api/enrolled` 3 087 ms, thua trần chờ 3 s của `goc-hoc-cho-so.ts`).
 *
 * ĐƯỜNG CŨ chỉ chạy khi máy chủ trả 404 cho `/api/me/overview`, tức backend trên production chưa có bản mới.
 * Frontend và backend lên production riêng (Vercel, Render) và từng lệch nhau, nên không có đường lui thì Góc học
 * trắng số trong khoảng lệch đó. Năm route cũ:
 *  · `/api/enrolled`      → `completedLessonNumbers` (chỉ đường này trả nó —
 *                           `/api/courses-enrolled` KHÔNG có, nên đừng đổi);
 *  · `/api/stats`         → tổng XP;
 *  · `/api/user`          → tên tài khoản;
 *  · `/api/achievements`  → huy hiệu (hiện trả MẢNG RỖNG: chưa dòng mã nào ghi
 *                           vào bảng danh mục thành tựu, mà vẫn HTTP 200 — nên
 *                           màn Thành tựu phải phân biệt "rỗng" với "không đọc
 *                           được", xem `body('achievements')` trong engine.js);
 *  · `/api/leaderboard`   → bảng xếp hạng theo XP.
 * Gỡ đường cũ khi `node scripts/check-da-deploy.mjs` xác nhận production đã có bản chứa route gộp.
 */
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
        badges: docHuyHieu(d.achievements),
        board: docBang((d.leaderboard as Record<string, unknown> | null | undefined)?.entries),
      };
    },
    CHUA_CO,
  );

  let so: NamThu;
  if (gop === CHUA_CO) {
    const [done, xp, name, badges, board] = await Promise.all([
      doc('/api/enrolled', (data) => docBaiXong(asList(data, 'enrolled'), courseId, total)),
      doc('/api/stats', (data) => soHay((data as { xp?: unknown })?.xp)),
      doc('/api/user', (data) => docTen((data as { name?: unknown })?.name)),
      doc('/api/achievements', (data) => docHuyHieu(asList(data, 'achievements'))),
      doc('/api/leaderboard', (data) => docBang(asList(data, 'entries'))),
    ]);
    so = { done, xp, name, badges, board };
  } else {
    so = gop ?? { done: null, xp: null, name: null, badges: null, board: null };
  }

  const { done, xp, name, badges, board } = so;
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
