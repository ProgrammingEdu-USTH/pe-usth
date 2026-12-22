'use client';

import { useSyncExternalStore } from 'react';

import { type SnowState, snowOffered, snowState, subscribeSnow } from '@/lib/snow/state';

/** Trạng thái tuyết của cả web. Máy chủ luôn trả "không có": tuyết là lớp trang trí, đến sau khi trang đã đọc được. */
export function useSnow(): SnowState {
  return useSyncExternalStore(subscribeSnow, snowState, () => '');
}

export function useSnowOffered(): boolean {
  return useSyncExternalStore(subscribeSnow, snowOffered, () => false);
}
