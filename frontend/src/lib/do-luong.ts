// ĐO LƯỜNG BẰNG POSTHOG — cửa DUY NHẤT tới `posthog-js`.
//
// Luật của tệp này: chưa đồng ý thì không tải thư viện và không gửi gì. Dữ liệu theo dõi hành vi là dữ liệu nhạy cảm
// (Luật 91/2025 + NĐ 356/2025), nên cổng là sự đồng ý máy chủ đã ghi, không phải "có khoá thì bật".
//
// Trang công khai không được hỏi máy chủ (`apiFetch` gặp 401 là tự tạo tài khoản khách), nên lúc người học đồng ý ta để
// lại một cờ ở máy: `<phiên bản mô tả>:<mã số tài khoản>`. Lệch một trong hai là tắt.
//
// Không gửi: tên, email, số điện thoại, mã Python, câu báo lỗi của bài, bản quay màn hình.
// Cách thêm sự kiện và cách đọc số: docs/posthog.md.

import { accessDangLuu } from './api.ts';

/** Bản mô tả mà việc gửi sang PostHog dựa vào. Phải khớp `PHIEN_BAN_DONG_Y` ở backend (test ghim). */
export const PHIEN_BAN_DO_LUONG = '2026-12-08';

const CO = 'pe-do-luong';
/** Tham số địa chỉ được giữ lại. Mọi tham số khác bị cắt: có trang mang token đặt lại mật khẩu trên URL. */
const THAM_SO_GIU = new Set(['lesson', 'kieu', 'da']);
/** Số và đúng/sai đi qua; chuỗi chỉ đi qua nếu là một trong các khoá này (giá trị do mã của mình sinh ra). */
const CHUOI_GIU = new Set(['env', 'errorType', 'kind', 'reason', 'resource', 'gate', 'fromKey', 'screenKind', 'picked']);

type ThuocTinh = Record<string, unknown>;
type SuKien = { properties?: ThuocTinh; $set?: ThuocTinh; $set_once?: ThuocTinh };

/** Phần của `posthog-js` được dùng. */
export type PostHogDung = {
  init: (khoa: string, cauHinh: ThuocTinh) => unknown;
  identify: (id: string) => void;
  capture: (ten: string, thuocTinh?: ThuocTinh) => unknown;
  captureException: (loi: unknown) => unknown;
  reset: () => void;
  opt_in_capturing: (tuyChon?: ThuocTinh) => void;
  opt_out_capturing: () => void;
};

export function catThamSo(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (!THAM_SO_GIU.has(k)) u.searchParams.delete(k);
    u.hash = '';
    return u.toString();
  } catch {
    return url;
  }
}

function truocKhiGui<T extends SuKien | null>(suKien: T): T {
  if (!suKien) return suKien;
  for (const nhom of [suKien.properties, suKien.$set, suKien.$set_once]) {
    for (const [k, v] of Object.entries(nhom ?? {})) {
      if (typeof v === 'string' && /url|referrer/i.test(k)) nhom![k] = catThamSo(v);
    }
  }
  return suKien;
}

export function locThuocTinh(kind: string, payload: ThuocTinh | null): ThuocTinh {
  const ra: ThuocTinh = {};
  for (const [k, v] of Object.entries(payload ?? {})) {
    // `reason` của lỗi hạ tầng là cả câu báo lỗi, không phải một nhãn.
    if (k === 'reason' && kind === 'X-Runtime.Failure') continue;
    if (typeof v === 'number' || typeof v === 'boolean') ra[k] = v;
    else if (typeof v === 'string' && CHUOI_GIU.has(k)) ra[k] = v;
    else if (k === 'failed' && Array.isArray(v)) ra.failedCount = v.length;
  }
  return ra;
}

/** `sub` (mã số tài khoản) trong access token — chỉ đọc, hoặc null. */
export function idTuToken(access: string | null | undefined): string | null {
  try {
    const payload = access?.split('.')[1];
    if (!payload) return null;
    const sub = (JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown }).sub;
    if (typeof sub === 'number' && Number.isFinite(sub)) return String(sub);
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}

export function taoDoLuong(o: {
  khoa: string;
  mayChuGiaoDien?: string;
  nap: () => Promise<PostHogDung>;
  kho: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  layToken: () => string | null;
}) {
  let thu: Promise<PostHogDung> | null = null;
  let bat = false;

  const dau = (id: string) => `${PHIEN_BAN_DO_LUONG}:${id}`;

  /** Chạy `viec` khi thư viện đã nạp. Đo lường hỏng không bao giờ được làm hỏng việc học. */
  const lam = (viec: (ph: PostHogDung) => void) => void thu?.then(viec).catch(() => undefined);

  function khoiDong(id: string) {
    bat = true;
    thu ??= o.nap().then((ph) => {
      ph.init(o.khoa, {
        api_host: '/ingest',
        ui_host: o.mayChuGiaoDien ?? 'https://us.posthog.com',
        defaults: '2026-08-30',
        autocapture: false,
        disable_session_recording: true,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        capture_performance: false,
        capture_exceptions: true,
        before_send: truocKhiGui,
      });
      return ph;
    });
    lam((ph) => {
      if (!bat) return;
      ph.opt_in_capturing({ captureEventName: false });
      ph.identify(id); // chỉ mã số — không bao giờ kèm thuộc tính cá nhân
    });
  }

  function tat() {
    bat = false;
    try {
      o.kho()?.removeItem(CO);
    } catch {
      /* kho bị chặn */
    }
    lam((ph) => {
      ph.reset(); // trước opt-out: `reset()` đưa trạng thái đồng ý về mặc định
      ph.opt_out_capturing();
    });
  }

  return {
    /** Máy chủ vừa trả trạng thái đồng ý. */
    dat(granted: boolean, phienBan: string) {
      const id = idTuToken(o.layToken());
      if (!granted || phienBan !== PHIEN_BAN_DO_LUONG || !o.khoa || !id) return tat();
      try {
        o.kho()?.setItem(CO, dau(id));
      } catch {
        /* kho bị chặn: chỉ đo trong lượt mở trang này */
      }
      khoiDong(id);
    },
    /** Mở trang: bật lại nếu chính tài khoản này đã đồng ý đúng bản mô tả. Không gọi mạng. */
    khoiDongTuMay() {
      try {
        const co = o.kho()?.getItem(CO);
        if (!co || !o.khoa) return;
        const id = idTuToken(o.layToken());
        if (id && co === dau(id)) khoiDong(id);
        else o.kho()?.removeItem(CO);
      } catch {
        /* kho bị chặn */
      }
    },
    tat,
    chup(ten: string, thuocTinh?: ThuocTinh) {
      if (bat) lam((ph) => ph.capture(ten, thuocTinh));
    },
    /** Một sự kiện học tập đã qua cổng đồng ý của nhật ký. Nhịp tim bỏ: nhiều mà không nói gì thêm. */
    chupSuKienHoc(
      kind: string,
      boiCanh: { courseId: string; lessonNo: number },
      screenKey: string | null,
      payload: ThuocTinh | null,
    ) {
      if (!bat || kind === 'X-Lesson.Heartbeat') return;
      this.chup(kind, {
        ...locThuocTinh(kind, payload),
        courseId: boiCanh.courseId,
        lessonNo: boiCanh.lessonNo,
        ...(screenKey ? { screenKey } : {}),
      });
    },
    baoLoi(loi: unknown) {
      if (bat) lam((ph) => ph.captureException(loi));
    },
  };
}

export const doLuong = taoDoLuong({
  khoa: process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim() ?? '',
  mayChuGiaoDien: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes('eu.') ? 'https://eu.posthog.com' : 'https://us.posthog.com',
  nap: () => import('posthog-js').then((m) => m.default as unknown as PostHogDung),
  kho: () => (typeof localStorage === 'undefined' ? null : localStorage),
  layToken: accessDangLuu,
});
