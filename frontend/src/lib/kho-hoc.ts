/**
 * KHO DỮ LIỆU HỌC THEO VAI TRÒ (T-03) — chỗ DUY NHẤT dữ liệu học "chỉ-ở-máy" được phép chạm trình duyệt.
 *
 * Luật của chủ dự án:
 *  · KHÁCH (chưa đăng nhập tài khoản thật) không lưu gì: mọi thứ nằm trong một `Map` ở bộ nhớ trang, tải lại là hết.
 *    Không `localStorage`, không `sessionStorage`. (Sở thích hiển thị — giao diện, sáng/tối, cờ "đã xem màn mở đầu" —
 *    KHÔNG đi qua kho này, giữ nguyên như cũ.)
 *  · NGƯỜI DÙNG lưu ở `localStorage` với khoá gắn hậu tố `:u<sub>`, nên hai tài khoản dùng chung một trình duyệt không
 *    thấy dữ liệu của nhau. Đây là TÁCH Ở GIAO DIỆN: ai mở DevTools vẫn đọc được localStorage; muốn bỏ hẳn thì phải xoá.
 *
 * VÌ SAO TÍNH KHOÁ Ở MỖI LẦN ĐỌC/GHI chứ không một lần lúc nạp: phiên đổi giữa chừng (đăng nhập, đăng xuất, hết hạn,
 * tab khác đổi người). Tính một lần thì sau khi đổi người vẫn ghi vào ngăn của người trước.
 *
 * KHOÁ CŨ KHÔNG CHỦ (không có hậu tố) là dữ liệu từ trước T-03: khách KHÔNG đọc (không biết của ai); người dùng được
 * hỏi một lần (`HoiDuLieuCu`) có phải của mình không — `khoaCuConDu()` / `nhanKhoaCu()` ở dưới.
 *
 * Bản JS thuần cho trang tĩnh: `public/static/js/kho-hoc.js` (cùng khuôn khoá — `e2e/unit/kho-hoc.test.mjs` đo).
 */
import { subHienTai } from './auth-session.ts';

/** Chỉ ba hàm của Storage — đủ cho mọi nơi đang nhận một `Kho` tiêm vào (ide-runner, spaced-review, …). */
export type KhoHoc = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Bộ nhớ của KHÁCH. Mất khi tải lại trang: đó là chủ ý. */
const boNho = new Map<string, string>();

/** Hậu tố ngăn của một người. */
export const hauTo = (sub: string): string => `:u${sub}`;

/** Khoá đã có hậu tố người dùng (dữ liệu đã được tách ngăn). `:u` + chữ số ở cuối. */
const DA_TACH = /:u\d+$/;

function localStorageAnToan(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Khoá thật trong localStorage cho người đang đăng nhập, hoặc null khi là khách. Tính MỖI LẦN. */
function khoaThat(khoa: string): string | null {
  const sub = subHienTai();
  return sub === null ? null : `${khoa}${hauTo(sub)}`;
}

export const khoHoc: KhoHoc = {
  getItem(khoa) {
    const that = khoaThat(khoa);
    if (that === null) return boNho.get(khoa) ?? null;
    return localStorageAnToan()?.getItem(that) ?? null;
  },
  setItem(khoa, giaTri) {
    const that = khoaThat(khoa);
    if (that === null) {
      boNho.set(khoa, String(giaTri));
      return;
    }
    // Ném khi hết quota / bị chặn: để người gọi tự bắt như khi dùng localStorage trần (mọi nơi đều đã bọc try).
    const ls = localStorageAnToan();
    if (!ls) throw new Error('Không có localStorage');
    ls.setItem(that, giaTri);
  },
  removeItem(khoa) {
    const that = khoaThat(khoa);
    if (that === null) {
      boNho.delete(khoa);
      return;
    }
    localStorageAnToan()?.removeItem(that);
  },
};

/** Danh sách khoá (không hậu tố) của người hiện tại bắt đầu bằng `tienTo` — dùng cho "xoá nháp của TÔI". */
export function lietKeKhoa(tienTo: string): string[] {
  const sub = subHienTai();
  if (sub === null) return [...boNho.keys()].filter((k) => k.startsWith(tienTo));
  const ls = localStorageAnToan();
  if (!ls) return [];
  const duoi = hauTo(sub);
  const ra: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith(tienTo) && k.endsWith(duoi)) ra.push(k.slice(0, -duoi.length));
  }
  return ra;
}

/** Chỉ cho test: dọn bộ nhớ khách giữa các ca. */
export function xoaBoNhoKhach(): void {
  boNho.clear();
}

/* ─────────── Khoá cũ không chủ (trước T-03) ─────────── */

/** Khoá CHÍNH XÁC của dữ liệu học trước T-03. `quanmay.*` do Quán Mây tự lo, không ở đây. */
export const KHOA_CU_CHINH_XAC: readonly string[] = [
  'pe_ide_code', // mã đang soạn ở /ide
  'pe-laptop-proj-v1', // mini project trên laptop Góc học
  'pe-lo-trinh:backend', // đánh dấu lộ trình Backend
  'pe_goc_hoc_ten', // tên hiển thị ở Góc học
];

/** Tiền tố của dữ liệu học trước T-03. `pe-studio-lesson-v1:-1:` là nháp khoá tĩnh (khoá Python đã theo `userId`). */
export const KHOA_CU_TIEN_TO: readonly string[] = [
  'pe-on-gian-cach-v1:', // hàng chờ ôn: câu trả lời sai theo khoá
  'pe-du-an:', // mini project
  'pe-studio-lesson-v1:-1:', // nháp Database / Database Advanced / ML
  'pe-doc-done:', // số bài đã đánh dấu xong của khoá tĩnh
  'pe-review-quiz-v1:', // đề ôn đang làm dở
];

/** Mọi khoá localStorage KHÔNG hậu tố thuộc dữ liệu học cũ. Rỗng khi không đọc được kho. */
export function khoaCuConDu(): string[] {
  const ls = localStorageAnToan();
  if (!ls) return [];
  const ra: string[] = [];
  try {
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!k || DA_TACH.test(k)) continue;
      if (KHOA_CU_CHINH_XAC.includes(k) || KHOA_CU_TIEN_TO.some((t) => k.startsWith(t))) ra.push(k);
    }
  } catch {
    /* kho bị chặn */
  }
  return ra;
}

export type KetQuaNhan = { chuyen: number; giuCaHai: number };

/**
 * Người dùng bấm "Có, của tôi": chép từng khoá cũ sang ngăn của họ rồi xoá khoá cũ. KHÔNG ghi đè ngăn đã có dữ liệu:
 * khi đó giữ CẢ HAI (khoá cũ ở nguyên) và đếm vào `giuCaHai` để giao diện nói rõ.
 */
export function nhanKhoaCu(sub: string): KetQuaNhan {
  const ls = localStorageAnToan();
  const kq: KetQuaNhan = { chuyen: 0, giuCaHai: 0 };
  if (!ls) return kq;
  for (const k of khoaCuConDu()) {
    const dich = `${k}${hauTo(sub)}`;
    try {
      const giaTri = ls.getItem(k);
      if (giaTri === null) continue;
      if (ls.getItem(dich) !== null) {
        kq.giuCaHai++;
        continue;
      }
      ls.setItem(dich, giaTri);
      ls.removeItem(k);
      kq.chuyen++;
    } catch {
      /* hết quota: giữ khoá cũ nguyên, đừng mất dữ liệu */
      kq.giuCaHai++;
    }
  }
  return kq;
}

/** Khoá sessionStorage nhớ "người này đã chọn Không" trong phiên (không hỏi lại tới khi đóng tab). */
export const KHOA_BO_QUA_HOI = 'pe-kho-cu-bo-qua';
