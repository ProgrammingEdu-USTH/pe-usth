import type { Metadata } from 'next';

import NhanPhien from '@/components/auth/NhanPhien';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

// Google/Facebook trả người học về đây (máy chủ đã đặt cookie refresh).
export const metadata: Metadata = {
  title: 'Đang đăng nhập — Programming EDU',
  robots: { index: false, follow: false },
};

export default function AuthCallbackPage() {
  return (
    <LofiDarkPageShell>
      <NhanPhien />
    </LofiDarkPageShell>
  );
}
