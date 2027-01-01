import type { Metadata } from 'next';

import AuthView from '@/components/auth/AuthView';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Đăng nhập — Programming EDU',
  description: 'Đăng nhập để học tiếp.',
};

export default function LoginPage() {
  return (
    <LofiDarkPageShell>
      <AuthView mode="login" />
    </LofiDarkPageShell>
  );
}
