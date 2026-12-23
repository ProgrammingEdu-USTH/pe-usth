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
};
const CHUA_HOI: KhaoSatLuu = { khaoSat: null, daHoi: false, luc: 0, tatGoiY: false, daGui: false };

export function docKhaoSatLuu(chu: Chu, kho: Kho | null = khoMay()): KhaoSatLuu {
  try {
    const o = JSON.parse(kho?.getItem(khoaCua(chu)) ?? 'null') as Record<string, unknown> | null;
    if (!o || o.v !== PHIEN_BAN_HO_SO) return CHUA_HOI;
    return { khaoSat: docKhaoSat(o.khaoSat), daHoi: true, luc: Number(o.luc) || 0, tatGoiY: o.tatGoiY === true, daGui: o.daGui === true };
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

/** `null` là bấm "Để sau". Trả `false` khi trình duyệt không cho ghi, để giao diện đừng báo đã lưu. */
export const ghiKhaoSat = (khaoSat: KhaoSat | null, chu: Chu, kho: Kho | null = khoMay(), luc = Date.now()): boolean =>
  ghi({ khaoSat, luc, tatGoiY: docKhaoSatLuu(chu, kho).tatGoiY, daGui: false }, chu, kho);

/** Tắt hay bật gợi ý theo hồ sơ. Câu trả lời khảo sát và thời điểm của nó giữ nguyên. */
export function datTatGoiY(tatGoiY: boolean, chu: Chu, kho: Kho | null = khoMay()): boolean {
  const { khaoSat, luc, daGui } = docKhaoSatLuu(chu, kho);
  return ghi({ khaoSat, luc, tatGoiY, daGui }, chu, kho);
}

/** Máy chủ vừa nhận bản ghi lúc `luc`. Người học kịp sửa trong lúc gửi thì bản mới vẫn là chưa gửi. */
export function danhDauDaGui(luc: number, chu: Chu, kho: Kho | null = khoMay()): void {
  const { khaoSat, luc: hienCo, tatGoiY } = docKhaoSatLuu(chu, kho);
  if (luc === hienCo) ghi({ khaoSat, luc, tatGoiY, daGui: true }, chu, kho);
}

/** Câu trả lời đọc được từ máy chủ, chép về máy để mọi màn thấy mà không gọi mạng. Bản trên máy mới hơn thì giữ nó. */
export function nhanTuMayChu(khaoSat: KhaoSat | null, luc: number, chu: Chu, kho: Kho | null = khoMay()): void {
  const may = docKhaoSatLuu(chu, kho);
  if (luc > may.luc) ghi({ khaoSat, luc, tatGoiY: may.tatGoiY, daGui: true }, chu, kho);
}

export function xoaKhaoSat(chu: Chu, kho: Kho | null = khoMay()): void {
  try {
    kho?.removeItem(khoaCua(chu));
  } catch {
    /* kho bị chặn: không có gì để xoá */
  }
}
