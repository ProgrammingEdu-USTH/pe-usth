'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import ArenaOverlay from '@/components/goc-hoc/ArenaOverlay';
import styles from './computer.module.css';

/** Khung bọc laptop tĩnh ở public/goc-hoc/may-tinh; "tắt máy" đưa về phòng học. */
export default function ComputerFrame() {
  const router = useRouter();
  // Màn laptop: Đấu trường phóng ra từ hình chữ nhật này và thu về đó (ArenaOverlay).
  const screenRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if ((e.data as { type?: unknown } | null)?.type === 'pe-mac:off') router.push('/');
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [router]);

  return (
    <main className={styles.page}>
      <Link href="/" className={styles.back}>
        ← Góc học
      </Link>
      <div ref={screenRef} className={styles.screen}>
        {/* Nút toàn màn hình nằm TRONG máy tính (mac.js tự ẩn nút khi document.fullscreenEnabled = false).
            Iframe không khai quyền thì requestFullscreen bị chặn — trên điện thoại đó là cách duy nhất
            để máy tính ăn trọn màn. */}
        <iframe
          className={styles.frame}
          src="/goc-hoc/may-tinh/index.html"
          title="Máy tính Góc học"
          allow="fullscreen"
          allowFullScreen
        />
      </div>
      <p className={styles.note}>Máy tính vẽ cho màn rộng. Trên điện thoại, hãy xoay ngang.</p>
      {/* Đấu trường mở ra NGOÀI màn laptop, phủ kín cửa sổ trình duyệt (giống PE-3d) */}
      <ArenaOverlay originRef={screenRef} />
    </main>
  );
}
