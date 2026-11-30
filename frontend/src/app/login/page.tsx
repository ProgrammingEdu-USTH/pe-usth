import type { Metadata } from 'next';

import AuthView from '@/components/auth/AuthView';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

// Trang CÔNG KHAI và KHÔNG gọi API khi mở (xem AuthView): bot quét web rơi vào đây, mà `apiFetch` gặp 401 là tự tạo khách.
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
