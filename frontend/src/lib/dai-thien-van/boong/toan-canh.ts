/**
 * Bản ẢNH của Boong quan sát, cho điện thoại, máy yếu và người xin giảm chuyển động. Ảnh chụp từ chính bộ vẽ (`ve.ts`) bằng
 * `scripts/dai-thien-van/chup-boong.mjs`, nên chỗ đặt nhãn tính được từ cùng một địa lý, không phải đo tay trên ảnh.
 * Toàn cảnh là ảnh TRỤ: ghép nhiều dải hẹp, mốc ở mép không bị kéo dẹt như ảnh phối cảnh góc rộng.
 */
import { RAD } from '../troi/khong-gian.ts';
import { MOC, chieu, heTruc, hinhMoc, mayMoc, type MaKhoa } from './dia-ly.ts';

/** Vùng trời ảnh toàn cảnh phủ (độ). */
export const TOAN_CANH = { trai: -52, phai: 48, duoi: -15, tren: 32 };
const T = (d: number) => Math.tan(d * RAD);
export const TI_LE_TOAN_CANH = ((TOAN_CANH.phai - TOAN_CANH.trai) * RAD) / (T(TOAN_CANH.tren) - T(TOAN_CANH.duoi));
export const TI_LE_GAN = 1.25;

const A = '/dai-thien-van/boong';
export const ANH_TOAN_CANH = `${A}/toan-canh.webp`;
export const ANH_GAN: Record<MaKhoa, string> = {
  python: `${A}/python.webp`,
  sql: `${A}/sql.webp`,
  'database-advanced': `${A}/database-advanced.webp`,
  'machine-learning': `${A}/machine-learning.webp`,
};

/** Chỗ của một hướng nhìn trên ảnh toàn cảnh, 0..1. */
export const trenToanCanh = (phuongVi: number, tangDoCao: number) => ({
  x: (phuongVi - TOAN_CANH.trai) / (TOAN_CANH.phai - TOAN_CANH.trai),
  y: (T(TOAN_CANH.tren) - tangDoCao) / (T(TOAN_CANH.tren) - T(TOAN_CANH.duoi)),
});

/** Chân của mốc: nơi treo nhãn tên khoá. */
export function choKhoaToanCanh(k: number) {
  const m = MOC[k];
  const h = hinhMoc(m.ma, [1]);
  const [x, y, z] = heTruc(m).doi([0, -h.nua[1] - 0.15, 0]);
  return trenToanCanh(m.phuongVi, y / Math.hypot(x, z));
}

/** Chỗ đặt số của chặng thứ `i` trên ảnh nhìn gần của khoá, 0..1. `giua`: tâm số trùng điểm này, không treo ở dưới. */
export function choChangGan(k: number, i: number, bai: readonly number[]) {
  const m = MOC[k];
  const h = hinhMoc(m.ma, bai);
  const v = h.vat.find((x) => x.chang === i);
  if (!v) return { x: 0.5, y: 0.5, giua: true };
  const p = chieu(heTruc(m).doi(v.p), mayMoc(m, h, 0, 0, TI_LE_GAN), TI_LE_GAN, 1, [0, 0]);
  return { x: p.x / TI_LE_GAN, y: h.soTaiCho ? p.y : p.y + v.r * p.tiLe * 1.5, giua: !!h.soTaiCho };
}
