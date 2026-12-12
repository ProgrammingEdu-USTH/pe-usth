'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import TenNoiVe from '@/components/dai-thien-van/TenNoiVe';
import ArenaOverlay from '@/components/goc-hoc/ArenaOverlay';
import chrome from '@/components/ui/lofi-room-chrome.module.css';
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
      <Link href="/" className={`${chrome.topBack} ${styles.back}`}>
        <svg className={chrome.topIcon} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        <span><TenNoiVe /></span>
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
      {/* Đấu trường mở ra NGOÀI màn laptop, phủ kín cửa sổ trình duyệt (giống PE-3d) */}
      <ArenaOverlay originRef={screenRef} />
    </main>
  );
}
