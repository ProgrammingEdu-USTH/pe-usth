'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Không vẽ gì, không gọi mạng: giữ bản chụp hồ sơ (`lib/ho-so/chup.ts`) luôn mới cho Quán Mây, phòng SQL và Đấu trường.
 *
 * Chụp lúc trình duyệt rảnh, rồi chụp lại khi rời trang: câu vừa làm sai trong bài phải có mặt ở trang mở ngay sau đó. Mã được
 * tải sau lần vẽ đầu nên không trang nào chờ nó.
 */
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
    /* Safari chưa có requestIdleCallback. */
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
