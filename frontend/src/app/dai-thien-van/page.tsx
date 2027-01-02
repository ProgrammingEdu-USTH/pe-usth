import type { Metadata } from 'next';

import BoongQuanSat from '@/components/dai-thien-van/BoongQuanSat';
import DanhThucMayChu from '@/components/DanhThucMayChu';
import { DAI_LA_TRANG_CHU, PHONG_LOFI } from '@/lib/dai-thien-van/cau-hinh';
import { dungHe } from '@/lib/dai-thien-van/dung-he';
import { feedbackFormHref } from '@/lib/feedback-link';

export const metadata: Metadata = {
  title: 'Programming EDU — Đài thiên văn',
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};

export default function DaiThienVanPage() {
  return (
    <>
      <DanhThucMayChu />
      <BoongQuanSat
        he={dungHe()}
        feedbackUrl={feedbackFormHref()}
        phongCu={PHONG_LOFI}
        duongDai={DAI_LA_TRANG_CHU ? '/' : '/dai-thien-van'}
        phongQuanTrac="/dai-thien-van/phong"
      />
    </>
  );
}
