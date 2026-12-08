import { GIAO_DIEN_KHI_CHUA_CHON } from '../giao-dien';

/**
 * Trang chủ của người CHƯA chọn giao diện có phải phòng quan trắc không. Đi theo `GIAO_DIEN_KHI_CHUA_CHON`: trên main là
 * `false` (trang chủ là Góc học và đài đứng riêng ở `/dai-thien-van`).
 */
export const DAI_LA_TRANG_CHU: boolean = GIAO_DIEN_KHI_CHUA_CHON === 'thien-van';

/** Đường của phòng lofi nhìn TỪ ĐÀI: nơi còn giữ ôn tập và thành tựu tới khi đài có màn riêng. */
export const PHONG_LOFI = '/';
