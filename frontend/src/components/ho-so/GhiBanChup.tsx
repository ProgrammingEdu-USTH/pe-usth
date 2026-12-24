'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function GhiBanChup() {
  const duong = usePathname();
  useEffect(() => {
    let ghi: (() => void) | null = null;
    let song = true;
    const nap = () =>
      void import('@/lib/ho-so/chup').then((m) => {
        if (!song) return;
        ghi = () => m.ghiBanChup();
        ghi();
      }, () => {});
    const hen = setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(nap) : nap()), 1500);
    const roi = () => {
      if (document.visibilityState === 'hidden') ghi?.();
    };
    const cat = () => ghi?.();
    document.addEventListener('visibilitychange', roi);
    window.addEventListener('pagehide', cat);
    return () => {
      ghi?.();
      song = false;
      clearTimeout(hen);
      document.removeEventListener('visibilitychange', roi);
      window.removeEventListener('pagehide', cat);
    };
  }, [duong]);
  return null;
}
