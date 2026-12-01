import { GIAO_DIEN_KHI_CHUA_CHON } from '../giao-dien';

/**
 * Trang chủ của người CHƯA chọn giao diện. Đúng = `/` là phòng quan trắc (rewrite trong next.config.ts), phòng lofi
 * "Góc học" ở `/goc-hoc`. Sai (main) = `/` là Góc học và đài ở `/dai-thien-van`. Đi theo `GIAO_DIEN_KHI_CHUA_CHON`.
 */
export const DAI_LA_TRANG_CHU: boolean = GIAO_DIEN_KHI_CHUA_CHON === 'thien-van';

/** Đường của phòng lofi với người dùng MẶC ĐỊNH, theo cờ trên (e2e dùng). */
export const PHONG_CU: string = DAI_LA_TRANG_CHU ? '/goc-hoc' : '/';

/**
 * Đường phòng lofi nhìn TỪ ĐÀI. Không được là `/`: với người đã chọn "Đài thiên văn", `/` chính là đài, và "Ôn tập"
 * sẽ quay vòng tại chỗ.
 */
export const PHONG_LOFI = '/goc-hoc';
