'use client';

import { useSyncExternalStore } from 'react';

import { type SnowState, snowOffered, snowState, subscribeSnow } from '@/lib/snow/state';

export function useSnow(): SnowState {
  return useSyncExternalStore(subscribeSnow, snowState, () => '');
}

export function useSnowOffered(): boolean {
  return useSyncExternalStore(subscribeSnow, snowOffered, () => false);
}
