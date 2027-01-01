import type { Metadata } from 'next';

import BatLoiAiView from '@/components/bat-loi-ai/BatLoiAiView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Bắt lỗi AI',
  description: 'Đọc mười đoạn Python viết theo kiểu trợ lý AI, tìm đoạn sai và chứng minh bằng một ca cụ thể. Khoảng 15 phút, không cần tài khoản.',
};

export default function BatLoiAiPage() {
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      <BatLoiAiView />
    </LofiDarkPageShell>
  );
}
