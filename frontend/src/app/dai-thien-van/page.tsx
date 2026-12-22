// `/dai-thien-van` — BOONG QUAN SÁT, trang chủ của giao diện "Đài thiên văn". Giáo trình đọc TĨNH ở máy chủ (khách vãng lai
// thấy đủ mà không một lời gọi mạng); số của người học lấy ở client và chỉ khi máy đã có phiên (xem BoongQuanSat.tsx).
// Khi đợt 2 còn khoá, đường này trả 404 cho máy không mang cookie xem trước (next.config.ts, beforeFiles).
import type { Metadata } from 'next';

import BoongQuanSat from '@/components/dai-thien-van/BoongQuanSat';
import DanhThucMayChu from '@/components/DanhThucMayChu';
import { DAI_LA_TRANG_CHU, PHONG_LOFI } from '@/lib/dai-thien-van/cau-hinh';
import { dungHe } from '@/lib/dai-thien-van/dung-he';
import { feedbackFormHref } from '@/lib/feedback-link';

export const metadata: Metadata = {
  title: 'Programming EDU — Đài thiên văn',
  // Đứng cạnh trang chủ thì đừng cho máy tìm kiếm coi là trang chủ thứ hai.
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};

export default function DaiThienVanPage() {
  return (
    <>
      {/* Đài là trang chủ của người chọn theme: đánh thức máy chủ ở đây như Góc học. */}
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
