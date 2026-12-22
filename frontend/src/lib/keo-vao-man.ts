import { canKeoKetQua, KET_QUA_THAY_TOI_THIEU_PX } from './ide-output-scroll.ts';

/**
 * Bấm một nút mà thứ vừa đổi nằm NGOÀI MÀN thì trên điện thoại cú bấm trông như không ăn. Soát 22/12/2026 gặp lại lỗi này
 * ở mười chỗ (kết quả chấm, gợi ý, điểm đề ôn, bảng từng bước, dự án…), nên luật cuộn gom về đây thay vì mỗi chỗ một bản.
 */
export interface TamNhin {
  /** Mép dưới của thanh dính phía trên, 0 là không có. */
  tren: number;
  /** Mép trên của thanh dính phía dưới, hoặc của bàn phím ảo. */
  duoi: number;
}

/** Chừa một khe nhỏ để khối không dính mép thanh. */
const KHE = 8;

/**
 * Số px phải cuộn (âm là lên). `tuDau`: đầu khối phải thấy được, dùng khi nội dung đọc từ trên xuống (điểm đề ôn, đề của
 * chặng mới). Không có `tuDau` thì chỉ cuộn khi phần đang thấy ít hơn `canThay`, để không giật màn của người đã tự cuộn.
 */
export function doKeoVaoMan(
  khoi: { top: number; bottom: number },
  { tren, duoi }: TamNhin,
  { canThay = KET_QUA_THAY_TOI_THIEU_PX, tuDau = false }: { canThay?: number; tuDau?: boolean } = {},
): number {
  const can = Math.min(canThay, khoi.bottom - khoi.top, duoi - tren - 2 * KHE);
  const mat = tuDau
    ? khoi.top < tren || khoi.top + can > duoi
    : canKeoKetQua(khoi.top - tren, khoi.bottom - tren, duoi - tren, can);
  if (!mat) return 0;
  // Ở phía trên màn, hoặc cần thấy từ đầu: đặt đầu khối ngay dưới thanh trên. Ở phía dưới: kéo ít nhất có thể.
  if (khoi.top < tren) return khoi.top - tren - KHE;
  return khoi.top + can + KHE - duoi;
}

/** Vùng nhìn thấy thật: trừ thanh dính của trang và phần bàn phím ảo che. */
export function tamNhin(): TamNhin {
  const day = window.visualViewport
    ? window.visualViewport.offsetTop + window.visualViewport.height
    : window.innerHeight;
  const thanhDuoi = document.querySelector('[data-thanh-duoi]')?.getBoundingClientRect();
  const thanhTren = document.querySelector('[data-thanh-tren]')?.getBoundingClientRect();
  return {
    tren: thanhTren ? Math.max(0, thanhTren.bottom) : 0,
    duoi: Math.min(day, thanhDuoi ? thanhDuoi.top : day),
  };
}

/** `den`: khối cần thấy chạy từ đầu `el` tới đáy của phần tử này (hàng nút bước cùng phần bảng ngay dưới nó). */
export function keoVaoMan(
  el: Element | null,
  { den, ...tuyChon }: { canThay?: number; tuDau?: boolean; den?: Element | null } = {},
) {
  if (!el) return;
  const { top: dau, bottom } = el.getBoundingClientRect();
  const top = doKeoVaoMan({ top: dau, bottom: den ? den.getBoundingClientRect().bottom : bottom }, tamNhin(), tuyChon);
  if (!top) return;
  const giam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top, behavior: giam ? 'auto' : 'smooth' });
}
