import type { Metadata } from 'next';

import AuthView from '@/components/auth/AuthView';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Tạo tài khoản — Programming EDU',
  description: 'Tạo tài khoản để lưu tiến độ học và XP.',
};

export default function RegisterPage() {
  return (
    <LofiDarkPageShell>
      <AuthView mode="register" />
    </LofiDarkPageShell>
  );
}
