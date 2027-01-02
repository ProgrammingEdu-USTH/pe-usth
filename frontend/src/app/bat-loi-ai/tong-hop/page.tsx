import type { Metadata } from 'next';

import TongHopView from '@/components/bat-loi-ai/TongHopView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Tổng hợp buổi thử Bắt lỗi AI',
  robots: { index: false, follow: false },
};

export default function TongHopPage() {
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      <TongHopView />
    </LofiDarkPageShell>
  );
}
