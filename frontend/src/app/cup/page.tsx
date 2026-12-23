import type { Metadata } from 'next';

import KeCupView from '@/components/cup/KeCupView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { PHAN_CO_CUP } from '@/lib/cup';
import { giaoTrinh } from '@/lib/lo-trinh/giao-trinh';
import { NUT_THEO_ID, baiCuaNut } from '@/lib/lo-trinh/tong';

export const metadata: Metadata = {
  title: 'Kệ cúp',
  description: 'Mỗi phần Python một cúp: đạt bài kiểm tra cuối phần là có cúp, đạt thêm một đề khác sau ít nhất 7 ngày thì cúp lên vàng.',
};

export default function CupPage() {
  const gt = giaoTrinh();
  const bai = Object.fromEntries(PHAN_CO_CUP.map((id) => [id, baiCuaNut(NUT_THEO_ID[id], gt)]));
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="achievements" />
      <KeCupView bai={bai} />
    </LofiDarkPageShell>
  );
}
