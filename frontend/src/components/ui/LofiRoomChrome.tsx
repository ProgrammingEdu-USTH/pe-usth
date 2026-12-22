'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import TenNoiVe from '@/components/dai-thien-van/TenNoiVe';
import SnowButton from '@/components/snow/SnowButton';
import { mepKhuat, type MepKhuat } from '@/lib/mep-khuat';
import SnowLayer from '@/components/snow/SnowLayer';
import styles from './lofi-room-chrome.module.css';

export type LofiRoomTab =
  | 'learn'
  | 'ide'
  | 'computer'
  | 'roadmap'
  | 'courses'
  | 'practice'
  | 'achievements'
  | 'phone';

export interface LofiRoomTopBarProps {
  activeTab: LofiRoomTab;
  lessonsDone?: number | null;
  totalLessons?: number;
  xp?: number | null;
}

/**
 * Nền Góc học mờ mờ tái sử dụng đồng bộ cho các trang Lofi
 * (ảnh room-blur.webp + radial scrim giống #scrim trong scene.css).
 * `textOnBackdrop`: selector của chữ nằm thẳng trên nền, tuyết mùa lễ tránh ra.
 * `snow={false}`: trang tự đặt lớp tuyết ở chỗ khác (Tủ sách giấu nền này ở lofi và có cảnh riêng).
 */
export function LofiRoomBackdrop({ textOnBackdrop, snow = true }: { textOnBackdrop?: string; snow?: boolean }) {
  return (
    <div className={styles.backdropRoot} aria-hidden="true" data-nen-phong="">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.backdropImg} src="/goc-hoc/room-blur.webp" alt="" />
      <div className={styles.backdropScrim} />
      {snow && <SnowLayer above avoid={textOnBackdrop} />}
    </div>
  );
}

const ROOM_TABS: Array<{ id: LofiRoomTab; label: string; href: string }> = [
  { id: 'learn', label: 'Học tiếp', href: '/lesson/python_advanced' },
  { id: 'ide', label: 'Bàn thí nghiệm', href: '/ide' },
  { id: 'computer', label: 'Máy tính', href: '/may-tinh' },
  { id: 'roadmap', label: 'Lộ trình', href: '/lo-trinh' },
  { id: 'courses', label: 'Khoá học', href: '/bookshelf' },
  { id: 'practice', label: 'Ôn tập', href: '/#practice' },
  { id: 'achievements', label: 'Thành tựu', href: '/#achievements' },
  { id: 'phone', label: 'Điện thoại', href: '/#phone' },
];

/**
 * Dải mục khu vực dài 630px mà điện thoại chỉ chừa cho nó khoảng 200px: đưa mục đang mở vào giữa dải, và cho biết còn mục
 * khuất ở phía nào để CSS làm mờ mép phía đó.
 */
function useDaiCuon(activeTab: LofiRoomTab) {
  const ref = useRef<HTMLElement>(null);
  const [khuat, setKhuat] = useState<MepKhuat>();
  useEffect(() => {
    const dai = ref.current;
    if (!dai) return;
    const xemMep = () => setKhuat(mepKhuat(dai));
    // Canh lại mỗi lần dải đổi bề rộng: nút tuyết chỉ hiện sau khi trang chạy và lấy mất 52px của dải.
    const canhGiua = () => {
      const muc = dai.querySelector('[aria-current]')?.getBoundingClientRect();
      const khung = dai.getBoundingClientRect();
      if (muc) dai.scrollLeft += muc.left + muc.width / 2 - (khung.left + khung.width / 2);
      xemMep();
    };
    canhGiua();
    dai.addEventListener('scroll', xemMep, { passive: true });
    const coGian = new ResizeObserver(canhGiua);
    coGian.observe(dai);
    return () => {
      dai.removeEventListener('scroll', xemMep);
      coGian.disconnect();
    };
  }, [activeTab]);
  return { ref, khuat };
}

/**
 * Thanh điều hướng trên cùng khớp thanh #topbar của Góc học (scene.css).
 */
export function LofiRoomTopBar({
  activeTab,
  lessonsDone = null,
  totalLessons = 179,
  xp = null,
}: LofiRoomTopBarProps) {
  const { ref: daiRef, khuat } = useDaiCuon(activeTab);
  return (
    <header className={styles.topBar} data-thanh-tren="">
      <Link href="/" className={styles.topBack}>
        <svg className={styles.topIcon} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        <TenNoiVe />
      </Link>

      <nav ref={daiRef} className={styles.topTabs} data-khuat={khuat} aria-label="Các khu trong phòng">
        {ROOM_TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`${styles.topTab} ${isActive ? styles.topTabActive : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div className={styles.topRightPills}>
        <div className={`${styles.topPill} ${styles.topPillDone}`} title="Bài đã xong">
          <svg className={styles.topIcon} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 13l4 4L19 7" />
          </svg>
          <span>
            {lessonsDone === null ? '—' : `${lessonsDone}/${totalLessons}`}
          </span>
        </div>
        {xp !== null && (
          <div className={`${styles.topPill} ${styles.topPillXp}`} title="Tổng XP">
            <svg className={styles.topIcon} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
            </svg>
            <span>{xp.toLocaleString('vi-VN')}</span>
          </div>
        )}
      </div>
      <SnowButton className={styles.topSnow} />
    </header>
  );
}
