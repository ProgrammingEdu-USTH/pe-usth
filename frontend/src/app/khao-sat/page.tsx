import type { Metadata } from 'next';

import KhaoSatView from '@/components/ho-so/KhaoSatView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Bắt đầu từ đâu?',
  description: 'Trả lời vài câu ngắn để biết nên bắt đầu từ bài nào, kèm lý do. Không cần tài khoản.',
};

export default function KhaoSatPage() {
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      <KhaoSatView />
    </LofiDarkPageShell>
  );
}
