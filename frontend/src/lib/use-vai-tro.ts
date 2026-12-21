'use client';

// Hook đọc vai trò (T-03) cho component: `null` ở máy chủ và lượt hydrate đầu (chưa biết), sau đó 'khach' | 'nguoi-dung'.
// Dùng `useSyncExternalStore` nên không lệch HTML khi hydrate và không cần `setState` trong effect.
import { useSyncExternalStore } from 'react';

import { vaiTro, type VaiTro } from './auth-session';

const theoDoi = (xong: () => void) => {
  window.addEventListener('storage', xong);
  return () => window.removeEventListener('storage', xong);
};

export function useVaiTro(): VaiTro | null {
  return useSyncExternalStore<VaiTro | null>(theoDoi, () => vaiTro(), () => null);
}
