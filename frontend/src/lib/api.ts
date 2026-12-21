/**
 * api.ts — fetch backend cho code React (KHÔNG dành cho JS legacy).
 *
 * Vì sao không dùng fetch('/api/...') tương đối: URL đó chỉ được pe-bridge.js
 * rewrite sang origin backend SAU khi bridge nạp xong, nhưng nhiều trang chỉ
 * mount <LegacyScripts> sau khi data đã fetch xong (component return null khi
 * chưa có data) → gà-và-trứng: fetch đầu tiên đập vào Next :3000 và 404.
 *
 * apiFetch trỏ thẳng NEXT_PUBLIC_API_URL + đính "Authorization: Bearer" từ
 * localStorage (cùng key pe_access với pe-bridge.js) + thử refresh token đúng
 * 1 lần khi 401 — mirror tối thiểu logic của bridge. Refresh token nằm trong
 * cookie httpOnly do backend đặt; pe_refresh trong localStorage chỉ còn là key
 * cũ, đọc một lần để chuyển phiên sang cookie rồi xoá.
 */

import { hasStoredSession, PHIEN_TAM } from './course-progress.ts';
import { vaiTroTuToken } from './phien-token.ts';

const LS_ACCESS = 'pe_access';
const LS_LEGACY_REFRESH = 'pe_refresh';

function origin(): string {
  const w = window as unknown as { __PE_API_ORIGIN?: string };
  return w.__PE_API_ORIGIN || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
}

/** Origin API cho nơi cần gọi KHÔNG qua `apiFetch` (đánh thức máy chủ: `lib/danh-thuc-may-chu.ts`). */
export { origin as apiOrigin };

function ls(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Còn dấu vết phiên ở máy? `xoaPhien` xoá cả ba khi máy chủ TỪ CHỐI refresh (401/403). */
function coPhienLuu(): boolean {
  return hasStoredSession({
    access: ls(LS_ACCESS),
    legacyRefresh: ls(LS_LEGACY_REFRESH),
    cookie: typeof document === 'undefined' ? null : document.cookie,
  });
}

/**
 * PHIÊN TÁCH THEO NGƯỜI (T-03). Bốn nơi ghi `pe_access` (file này, pe-bridge.js, quan-may/log.js, arena/api.js)
 * dùng chung ba luật, mỗi nơi chép một bản vì ba nơi kia không import được TypeScript:
 *   1. Việc đụng tới phiên chạy LẦN LƯỢT giữa mọi tab (Web Locks, khoá `pe-phien`).
 *   2. Ghi token sau một lời gọi mạng chỉ khi `pe_access` còn đúng như lúc gửi.
 *   3. Không phát lại lời gọi của người này bằng token của người khác.
 */
export function lanLuot<T>(viec: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  // Trình duyệt không có Web Locks: chạy thẳng, luật 2 và 3 vẫn giữ.
  return locks ? (locks.request('pe-phien', viec) as Promise<T>) : viec();
}

/** Lời gọi giữ khoá phải có hạn, nếu không một request treo chặn cả đăng nhập lẫn đăng xuất. */
export const hanGiuKhoa = (): AbortSignal | undefined => AbortSignal.timeout?.(30_000);

/** Đổi mỗi lần bấm đăng xuất: phân biệt "người dùng đã thoát" với "phiên tự chết" (cái sau thì người học vẫn là chính họ). */
const MOC_DANG_XUAT = 'pe_dang_xuat';
export function ghiMocDangXuat(): void {
  try {
    localStorage.setItem(MOC_DANG_XUAT, `${Date.now()}.${Math.random()}`);
  } catch {
    /* private mode */
  }
}

/** `sub` trong access token — chỉ để biết "có còn là người đó không", không quyết quyền. */
function chuPhien(access: string | null): string | null {
  try {
    const payload = access?.split('.')[1];
    if (!payload) return null;
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return sub == null ? null : String(sub);
  } catch {
    return null;
  }
}

function khacNguoi(a: string | null, b: string | null): boolean {
  const x = chuPhien(a);
  const y = chuPhien(b);
  return x !== null && y !== null && x !== y;
}

/**
 * Sự kiện `storage` (tab KHÁC ghi) có phải là "người đang dùng máy đã đổi" không: đăng xuất, hoặc đăng nhập người
 * khác. Gia hạn token giữ nguyên `sub` nên không tính; trước đó chưa là ai cũng không tính.
 */
export function laDoiNguoi(e: { key: string | null; oldValue: string | null; newValue: string | null }): boolean {
  if (e.key !== LS_ACCESS) return false;
  const cu = chuPhien(e.oldValue);
  return cu !== null && cu !== chuPhien(e.newValue);
}

// Tab cũ đang giữ dữ liệu của người trước trong bộ nhớ: tải lại, không cố dọn từng mảnh.
if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', (e: StorageEvent) => {
    if (laDoiNguoi(e)) window.location.reload();
  });
}

/**
 * Refresh access token — dedupe bằng 1 promise đang bay (mirror pe-bridge.js).
 * ROTATE_REFRESH_TOKENS + BLACKLIST nghĩa là 2 lời gọi refresh song song với
 * cùng refresh token → lời gọi sau bị 401 (token đã vào blacklist) và đá user
 * ra ngoài oan. Nếu pe-bridge đã nạp thì delegate sang __PE_refreshAccess để
 * hai tầng (React + legacy) không refresh song song với nhau.
 */
let refreshing: Promise<string | null> | null = null;

function callRefresh(): Promise<Response> {
  const legacy = ls(LS_LEGACY_REFRESH);
  return fetch(`${origin()}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(legacy ? { refresh: legacy } : {}),
    signal: hanGiuKhoa(),
  });
}
/**
 * Hạn DỰ PHÒNG cho cookie mốc `pe_has_session`, chỉ dùng khi máy chủ không nói.
 *
 * Khớp mặc định `JWT_REFRESH_EXPIRES='8h'` trong `src/config/env.validation.ts`.
 * CỐ Ý chọn ngắn: đoán dài hơn hạn thật là trang công khai hiện "Tiếp tục ở bài
 * X" cho một phiên đã chết — bấm vào thì `apiFetch` refresh không được, người học
 * tụt xuống làm khách giữa chừng, tức mất cái đang làm dở. Đoán ngắn hơn thì chỉ mất cái badge, tiến độ còn nguyên.
 */
export const HAN_DU_PHONG_GIAY = 8 * 3600;

/**
 * Ghi cookie mốc "đang có phiên" cho proxy.ts của Next đọc (nó không đọc được
 * localStorage, và `pe_refresh` thì httpOnly).
 *
 * `giay` lấy từ `refreshExpiresIn` trong response của /auth/*. Trước đây bốn
 * chỗ ghi cứng `max-age=28800` trong khi production đặt
 * `JWT_REFRESH_EXPIRES=24h` — đo được `Set-Cookie: … Max-Age=86400`. Lệch 3
 * lần, và hệ quả thấy được: từ giờ thứ 8 tới giờ thứ 24 phiên còn sống nhưng
 * cookie mốc đã hết, nên trang chủ hiện "chưa đăng nhập".
 */
// Xuất ra ngoài CHỈ để test được: nó quyết hạn của cookie mốc, và chính con số
// đó từng lệch 3 lần so với máy chủ mà không có ca nào bắt.
export function danhDauPhien(giay?: unknown): void {
  const n = typeof giay === 'number' && Number.isFinite(giay) && giay > 0
    ? Math.floor(giay)
    : HAN_DU_PHONG_GIAY;
  try {
    // Phiên tạm: cookie mốc cũng chỉ sống tới khi đóng trình duyệt.
    const han = ls(PHIEN_TAM) === '1' ? '' : ` max-age=${n};`;
    document.cookie = `pe_has_session=1; path=/;${han} SameSite=Lax`;
  } catch {
    /* non-browser */
  }
}

/** Đặt TRƯỚC khi lưu phiên mới: `true` = chỉ nhớ tới khi đóng trình duyệt (dọn ở course-progress `donPhienTam`). */
export function datPhienTam(tam: boolean): void {
  try {
    if (tam) localStorage.setItem(PHIEN_TAM, '1');
    else localStorage.removeItem(PHIEN_TAM);
    document.cookie = tam
      ? `${PHIEN_TAM}=1; path=/; SameSite=Lax`
      : `${PHIEN_TAM}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
    /* private mode / non-browser */
  }
}

/**
 * Lưu phiên mới do `/auth/login`, `/auth/register` trả về: hai việc là access ở localStorage + cookie mốc, để khoá `pe_access` chỉ được nhắc ở file này. Trả `false` khi response
 * không có `access` — người gọi KHÔNG được báo "thành công" khi không có phiên nào được lưu.
 */
export function luuPhienMoi(d: unknown): boolean {
  const access = (d as { access?: unknown } | null)?.access;
  if (typeof access !== 'string' || !access) return false;
  try {
    localStorage.setItem(LS_ACCESS, access);
  } catch {
    /* private mode: phiên này vẫn dùng được, tải lại thì mất */
  }
  danhDauPhien((d as { refreshExpiresIn?: unknown }).refreshExpiresIn);
  return true;
}

/**
 * Xoá phiên ở máy: access + khoá refresh cũ trong localStorage và cookie mốc (đồng bộ với pe-bridge). Dùng khi refresh bị từ chối
 * và khi đăng xuất; phía server tự thu hồi qua `POST /auth/logout`.
 */
export function xoaPhien(): void {
  try {
    localStorage.removeItem(LS_ACCESS);
    localStorage.removeItem(LS_LEGACY_REFRESH);
  } catch {
    /* private mode */
  }
  datPhienTam(false);
  try {
    document.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax';
  } catch {
    /* non-browser */
  }
}

/** Access token đang lưu, hoặc null. CHỈ để đọc payload (vd. khách hay tài khoản thật) — không quyết quyền ở client. */
export function accessDangLuu(): string | null {
  return ls(LS_ACCESS);
}


/**
 * Máy còn giữ phiên tài khoản KHÁCH cũ (từ trước T-03) → xoá bằng `xoaPhien`, người này thành khách. Chạy lúc nạp
 * module và đầu mỗi `apiFetch`. Token hỏng không đọc được cũng bỏ: nó không dùng được vào việc gì. Token cũ chưa có
 * claim `loai` mà là của người thật thì GIỮ (xem `vaiTroTuToken`): refresh sẽ đổi nó sang token có claim.
 */
export function boPhienKhachCu(): void {
  const access = ls(LS_ACCESS);
  if (access && vaiTroTuToken(access) === 'khach') xoaPhien();
}
if (typeof window !== 'undefined') boPhienKhachCu();

function refreshAccess(): Promise<string | null> {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __PE_refreshAccess?: () => Promise<string | null> };
    if (typeof w.__PE_refreshAccess === 'function') return w.__PE_refreshAccess();
  }
  if (refreshing) return refreshing;
  // Khách chưa đăng nhập thì không có cookie refresh — khỏi gọi mạng.
  if (!coPhienLuu()) return Promise.resolve(null);
  const truoc = ls(LS_ACCESS);
  refreshing = lanLuot(async () => {
    // Lúc xếp hàng, tab khác đã gia hạn / đăng nhập / đăng xuất: dùng đúng cái đang lưu, khỏi gọi mạng.
    if (ls(LS_ACCESS) !== truoc) return ls(LS_ACCESS);
    let rr = await callRefresh();
    // Trình duyệt không có Web Locks: tab khác vừa rotate cùng cookie -> 401; thử lại 1 lần với cookie mới.
    if (rr.status === 401) {
      await new Promise((ok) => setTimeout(ok, 400));
      rr = await callRefresh();
    }
    const d = rr.ok ? await rr.json().catch(() => null) : null;
    // Phiên đã đổi giữa lúc chờ (đăng xuất xoá máy ngay, không đợi khoá): không ghi, cũng không xoá gì.
    if (ls(LS_ACCESS) !== truoc || !coPhienLuu()) return ls(LS_ACCESS);
    if (rr.status === 401 || rr.status === 403) {
      xoaPhien();
      return null;
    }
    if (!d?.access) return null; // lỗi mạng/5xx: giữ token, thử lại sau
    try {
      localStorage.setItem(LS_ACCESS, d.access);
      localStorage.removeItem(LS_LEGACY_REFRESH);
    } catch {
      /* private mode */
    }
    danhDauPhien(d.refreshExpiresIn);
    return d.access as string;
  }).catch(() => null);
  refreshing.then(
    () => { refreshing = null; },
    () => { refreshing = null; },
  );
  return refreshing;
}

export async function apiFetch(path: string, opts: RequestInit = {}): Promise<Response> {
  const base = origin();
  const send = (access: string | null) => {
    const headers = new Headers(opts.headers || {});
    if (access && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${access}`);
    return fetch(base + path, { ...opts, headers });
  };

  // Phiên tài khoản KHÁCH cũ (còn nằm ở máy từ trước T-03) không còn giá trị gì: bỏ trước khi gửi, để người này là khách.
  boPhienKhachCu();
  const dung = ls(LS_ACCESS);
  const moc = ls(MOC_DANG_XUAT);
  let res = await send(dung);
  if (res.status === 401) {
    const daDangXuat = () => ls(MOC_DANG_XUAT) !== moc;
    // Người dùng đã thoát hoặc đổi: lời gọi này thuộc người trước, trả 401, không phát lại.
    const boLuot = () => daDangXuat() || khacNguoi(dung, ls(LS_ACCESS));
    if (boLuot()) return res;
    // Refresh một lần rồi phát lại. KHÔNG còn tạo tài khoản khách khi không refresh được: người chưa đăng nhập là
    // khách, và khách không có phiên nào ở máy chủ. Refresh lỗi TẠM (5xx, 429, mất mạng) giữ nguyên dấu phiên, lượt
    // sau thử lại; 401/403 thì `refreshAccess` đã xoá phiên — người này thành khách.
    const access = await refreshAccess();
    if (boLuot()) return res;
    if (access && !daDangXuat()) res = await send(access);
  }
  return res;
}

/**
 * Bóc danh sách ra khỏi "vỏ" response của backend NestJS.
 *
 * Backend trả dạng bọc: {ok: true, enrolled: [...]}, {ok: true, courses: [...]}.
 * Nhiều component trước đây kiểm tra `Array.isArray(data)` rồi mới `.find(...)`
 * — với dạng bọc thì điều kiện đó LUÔN SAI, nên kết quả luôn rỗng. Hậu quả thật
 * đã gặp: trang chi tiết khoá học không bao giờ biết người dùng đã đăng ký (nút
 * luôn hiện "Đăng ký ngay"), và trang chi tiết các khoá không phải db_design
 * tưởng khoá không tồn tại rồi chuyển hướng thẳng về dashboard.
 *
 * Hàm này chấp nhận cả hai dạng để không phá client cũ.
 */
export function asList<T = Record<string, unknown>>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const value = (data as Record<string, unknown>)[key];
    if (Array.isArray(value)) return value as T[];
  }
  return [];
}

/**
 * Tìm bản ghi đăng ký của một khoá học.
 * Chấp nhận cả `id` lẫn `courseId` vì response từng dùng tên khác nhau.
 */
export function findEnrollment(
  enrolledList: Array<Record<string, unknown>>,
  courseId: string,
): Record<string, unknown> | null {
  return (
    enrolledList.find((e) => e.id === courseId || e.courseId === courseId) ?? null
  );
}
