import type { Metadata } from 'next';

import PageStyles from '@/components/PageStyles';
import Thu90GiayView from '@/components/thu-90-giay/Thu90GiayView';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { PHAN_CO_CUP } from '@/lib/cup';
import { giaoTrinh } from '@/lib/lo-trinh/giao-trinh';
import { NUT_THEO_ID, baiCuaNut } from '@/lib/lo-trinh/tong';

export const metadata: Metadata = {
  title: 'Thử 90 giây',
  description: 'Chạy một đoạn Python sai của học viên mẫu, xem Góc học, Đấu trường và Kệ cúp đổi gợi ý theo, sửa lại rồi xem chúng trở về. Không cần tài khoản.',
};

export default function Thu90GiayPage() {
  const gt = giaoTrinh();
  const bai = Object.fromEntries(PHAN_CO_CUP.map((id) => [id, baiCuaNut(NUT_THEO_ID[id], gt)]));
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      <Thu90GiayView bai={bai} />
    </LofiDarkPageShell>
  );
}
