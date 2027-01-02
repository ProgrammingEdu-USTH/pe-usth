'use client';

import { useSyncExternalStore } from 'react';

import { vaiTro, type VaiTro } from './auth-session';

const theoDoi = (xong: () => void) => {
  window.addEventListener('storage', xong);
  return () => window.removeEventListener('storage', xong);
};

export function useVaiTro(): VaiTro | null {
  return useSyncExternalStore<VaiTro | null>(theoDoi, () => vaiTro(), () => null);
}
