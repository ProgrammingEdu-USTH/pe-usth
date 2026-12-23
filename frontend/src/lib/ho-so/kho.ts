/**
 * Câu trả lời khảo sát trên máy: khoá localStorage DUY NHẤT mà hồ sơ tự ghi. Mọi thứ khác trong hồ sơ được đọc từ dữ
 * liệu của từng phần (xem kieu.ts).
 *
 * Tài khoản thật có ngăn riêng (hậu tố `:u<id>`), nên hai người dùng chung máy không thấy câu trả lời của nhau. Khách và
 * người chưa đăng nhập dùng chung ngăn không hậu tố: máy không phân biệt được hai người đó.
 */
import { BAI_MOC, MANG, MUC_TIEU, type Mang } from '../lo-trinh/ghep.ts';
import { NAM_HOC, PHIEN_BAN_HO_SO, SO_THICH, THOI_GIAN, type KhaoSat } from './kieu.ts';

export const KHOA_HO_SO = 'pe-ho-so-v1';

export type Kho = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & Partial<Pick<Storage, 'key' | 'length'>>;

export function khoMay(): Kho | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // trình duyệt chặn "site data" ném ngay khi đọc thuộc tính
  }
}

/** Ai đang dùng máy, đọc từ access token (chỉ để chọn ngăn, không để quyết quyền). */
export type Chu = { id: number; that: boolean } | null;

export function chuTuToken(access: string | null | undefined): Chu {
  try {
    const phan = access?.split('.')[1];
    if (!phan) return null;
    const p = JSON.parse(atob(phan.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown; email?: unknown };
    const id = Number(p.sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return { id, that: typeof p.email === 'string' && !p.email.endsWith('@guest.local') };
  } catch {
    return null;
  }
}

export const khoaCua = (chu: Chu) => (chu?.that ? `${KHOA_HO_SO}:u${chu.id}` : KHOA_HO_SO);

const trong = <T extends string>(ds: readonly T[], x: unknown): T | null => (ds.includes(x as T) ? (x as T) : null);

/**
 * Đọc một bộ câu trả lời từ máy hoặc từ `GET /api/survey`. Mã lạ bị bỏ chứ không làm hỏng cả bộ: máy chủ chỉ kiểm hình
 * dạng của vài trường, và danh sách mã còn đổi. Không còn câu nào hợp lệ thì trả null.
 */
export function docKhaoSat(tho: unknown): KhaoSat | null {
  if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return null;
  const o = tho as Record<string, unknown>;
  const mang = Array.isArray(o.areas) ? [...new Set(o.areas)].flatMap((x) => trong(MANG, x) ?? []) : [];
  const lam = Array.isArray(o.skill_detail) ? [...new Set(o.skill_detail)].filter((x): x is string => typeof x === 'string' && Object.hasOwn(BAI_MOC, x)) : [];
  const ks: KhaoSat = {
    career_target: trong(MUC_TIEU, o.career_target),
    areas: mang as Mang[],
    skill_detail: lam,
    time: trong(Object.keys(THOI_GIAN) as (keyof typeof THOI_GIAN)[], o.time),
    interest: trong(SO_THICH, o.interest),
    year: trong(NAM_HOC, o.year),
  };
  return ks.career_target || ks.areas.length || ks.skill_detail.length || ks.time || ks.interest || ks.year ? ks : null;
}

export type KhaoSatLuu = {
  khaoSat: KhaoSat | null;
  daHoi: boolean;
  luc: number;
  tatGoiY: boolean;
  /** Máy chủ đã nhận bản này. Chưa nhận (mất mạng, máy chủ đang ngủ) thì lần đọc hồ sơ sau gửi lại. */
  daGui: boolean;
  /** Ghi lúc chưa biết máy chủ đang giữ gì (máy mới, máy chủ còn ngủ). Khi biết thì chỉ ghép vào, không đè bản cũ. */
  mu: boolean;
};
const CHUA_HOI: KhaoSatLuu = { khaoSat: null, daHoi: false, luc: 0, tatGoiY: false, daGui: false, mu: false };

export function docKhaoSatLuu(chu: Chu, kho: Kho | null = khoMay()): KhaoSatLuu {
  try {
    const o = JSON.parse(kho?.getItem(khoaCua(chu)) ?? 'null') as Record<string, unknown> | null;
    if (!o || o.v !== PHIEN_BAN_HO_SO) return CHUA_HOI;
    return { khaoSat: docKhaoSat(o.khaoSat), daHoi: true, luc: Number(o.luc) || 0, tatGoiY: o.tatGoiY === true, daGui: o.daGui === true, mu: o.mu === true };
  } catch {
    return CHUA_HOI;
  }
}

const ghi = (o: Omit<KhaoSatLuu, 'daHoi'>, chu: Chu, kho: Kho | null): boolean => {
  if (!kho) return false;
  try {
    kho.setItem(khoaCua(chu), JSON.stringify({ v: PHIEN_BAN_HO_SO, ...o }));
    return true;
  } catch {
    return false;
  }
};

/**
 * `null` là bấm "Để sau". Trả `false` khi trình duyệt không cho ghi, để giao diện đừng báo đã lưu.
 *
 * Bản sửa luôn mới hơn bản nó sửa, kể cả khi đồng hồ máy chạy chậm: `luc` của bản cũ có thể là giờ của máy chủ.
 */
export function ghiKhaoSat(khaoSat: KhaoSat | null, chu: Chu, kho: Kho | null = khoMay(), luc?: number, mu = false): boolean {
  const cu = docKhaoSatLuu(chu, kho);
  return ghi({ khaoSat, luc: luc ?? Math.max(Date.now(), cu.luc + 1), tatGoiY: cu.tatGoiY, daGui: false, mu }, chu, kho);
}

/** Tắt hay bật gợi ý theo hồ sơ. Câu trả lời khảo sát và thời điểm của nó giữ nguyên. */
export function datTatGoiY(tatGoiY: boolean, chu: Chu, kho: Kho | null = khoMay()): boolean {
  const { khaoSat, luc, daGui, mu } = docKhaoSatLuu(chu, kho);
  return ghi({ khaoSat, luc, tatGoiY, daGui, mu }, chu, kho);
}

/** Máy chủ vừa nhận bản ghi lúc `luc`. Người học kịp sửa trong lúc gửi thì bản mới vẫn là chưa gửi. */
export function danhDauDaGui(luc: number, chu: Chu, kho: Kho | null = khoMay()): void {
  const { khaoSat, luc: hienCo, tatGoiY } = docKhaoSatLuu(chu, kho);
  if (luc === hienCo) ghi({ khaoSat, luc, tatGoiY, daGui: true, mu: false }, chu, kho);
}

/** Câu nào ở máy còn trống thì lấy câu cũ ở máy chủ. */
function ghepThem(may: KhaoSat | null, cu: KhaoSat | null): KhaoSat | null {
  if (!may || !cu) return may ?? cu;
  return {
    career_target: may.career_target ?? cu.career_target,
    areas: may.areas.length ? may.areas : cu.areas,
    skill_detail: may.skill_detail.length ? may.skill_detail : cu.skill_detail,
    time: may.time ?? cu.time,
    interest: may.interest ?? cu.interest,
    year: may.year ?? cu.year,
  };
}

/**
 * Câu trả lời đọc được từ máy chủ, chép về máy để mọi màn thấy mà không gọi mạng.
 *
 * Bản trên máy đã gửi rồi thì máy chủ luôn đúng, không so giờ: đồng hồ hai máy lệch nhau là chuyện thường. Bản chưa gửi thì bản
 * mới hơn thắng. `lucKhiHoi`: `luc` của bản trên máy lúc bắt đầu hỏi máy chủ; nó đổi trong lúc chờ thì câu trả lời đang
 * cầm là câu cũ.
 */
export function nhanTuMayChu(khaoSat: KhaoSat | null, luc: number, chu: Chu, kho: Kho | null = khoMay(), lucKhiHoi?: number): void {
  const may = docKhaoSatLuu(chu, kho);
  if (may.mu && !may.daGui) {
    const coGi = may.khaoSat !== null;
    ghi({ khaoSat: ghepThem(may.khaoSat, khaoSat), luc: coGi ? Math.max(may.luc, luc + 1) : luc, tatGoiY: may.tatGoiY, daGui: !coGi, mu: false }, chu, kho);
    return;
  }
  if (lucKhiHoi !== undefined && lucKhiHoi !== may.luc) {
    if (!may.daGui && luc >= may.luc) ghi({ ...may, luc: luc + 1 }, chu, kho); // vừa sửa xong: bản sửa đứng sau bản ở máy chủ
  } else if (may.daGui || luc > may.luc) ghi({ khaoSat, luc, tatGoiY: may.tatGoiY, daGui: true, mu: false }, chu, kho);
}

export function xoaKhaoSat(chu: Chu, kho: Kho | null = khoMay()): void {
  try {
    kho?.removeItem(khoaCua(chu));
  } catch {
    /* kho bị chặn: không có gì để xoá */
  }
}
