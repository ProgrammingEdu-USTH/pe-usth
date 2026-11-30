// `/goc-hoc` — phòng lofi "Góc học" (đúng trang ở `/` của main, dùng lại nguyên). Là lối vào của phòng ấy khi cờ
// `DAI_LA_TRANG_CHU` (lib/dai-thien-van/cau-hinh.ts) đưa đài thiên văn ra làm trang chủ.
import type { Metadata } from 'next';

import { DAI_LA_TRANG_CHU } from '@/lib/dai-thien-van/cau-hinh';

export { default } from '../page';

export const metadata: Metadata = {
  title: 'Programming EDU — Góc học',
  // Khi `/` vẫn là Góc học thì đường này chỉ là bản trùng.
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};
