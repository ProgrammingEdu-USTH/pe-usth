import type { Metadata } from 'next';

import DatLaiMatKhau from '@/components/auth/DatLaiMatKhau';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Đặt mật khẩu mới — Programming EDU',
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <LofiDarkPageShell>
      <DatLaiMatKhau />
    </LofiDarkPageShell>
  );
}
