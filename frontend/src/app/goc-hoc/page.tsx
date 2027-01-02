import type { Metadata } from 'next';

import { DAI_LA_TRANG_CHU } from '@/lib/dai-thien-van/cau-hinh';

export { default } from '../page';

export const metadata: Metadata = {
  title: 'Programming EDU — Góc học',
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};
