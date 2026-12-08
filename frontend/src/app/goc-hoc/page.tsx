// `/goc-hoc` — phòng lofi "Góc học" (đúng trang ở `/`, dùng lại nguyên). Là lối vào phòng ấy cho người đã chọn
// "Đài thiên văn": với họ `/` là phòng quan trắc (rewrite trong next.config.ts).
import type { Metadata } from 'next';

import { DAI_LA_TRANG_CHU } from '@/lib/dai-thien-van/cau-hinh';

export { default } from '../page';

export const metadata: Metadata = {
  title: 'Programming EDU — Góc học',
  // Khi `/` vẫn là Góc học thì đường này chỉ là bản trùng.
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};
