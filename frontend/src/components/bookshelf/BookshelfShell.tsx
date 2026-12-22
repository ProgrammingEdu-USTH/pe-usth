'use client';

import React, { useEffect } from 'react';

import SnowButton from '@/components/snow/SnowButton';
import SnowLayer from '@/components/snow/SnowLayer';
import { LofiRoomBackdrop } from '@/components/ui';
import type { BookshelfSlug } from './bookshelf-catalog';
import { DeskImage } from './SceneImage';
import styles from './shell.module.css';
import './book-fonts.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

export interface BookshelfShellProps {
  onBack: () => void;
  backLabel: string;
  title: string;
  /** Màn bìa: cảnh kệ sách phủ từ mép trên nên hàng trên cùng nằm đè lên cảnh. Ngược lại là sách mở trên mặt bàn. */
  cover?: boolean;
  hintText?: string;
  courseTheme?: BookshelfSlug;
  /** Bìa đang lật: tên khoá và gợi ý phím đợi tới khi sách nằm yên rồi mới hiện. */
  turning?: boolean;
  children: React.ReactNode;
}

/**
 * Khung của trang từng khoá (/bookshelf/[courseSlug]): một hàng trên cùng có nút lùi và tên khoá, còn lại dành cho cuốn
 * sách. Phím Esc làm đúng việc của nút lùi (T4).
 */
export function BookshelfShell({
  onBack,
  backLabel,
  title,
  cover = false,
  hintText,
  courseTheme,
  turning = false,
  children,
}: BookshelfShellProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      onBack();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  return (
    // data-tv-surface + data-tu-sach + data-phong-dem: xem chú thích cùng tên ở BookshelfHubView.
    <div className={`${styles.wrap} ${cover ? styles.wrapCover : ''}`} data-course={courseTheme} data-lat={turning || undefined} data-tv-surface="2" data-tu-sach="" data-phong-dem="">
      <LofiRoomBackdrop snow={false} />
      {!cover && <DeskImage />}
      {/* Lúc bìa đang lật thì tuyết của BookStage còn rơi; hai máy tuyết cùng lúc là thừa. */}
      {!cover && !turning && <SnowLayer above avoid={`.${styles.title}, .${styles.hint}`} />}

      <div className={styles.front}>
        <header className={styles.top}>
          <button type="button" className={styles.back} onClick={onBack}>
            <span aria-hidden="true">←</span> {backLabel}
          </button>
          <h1 className={styles.title}>{title}</h1>
          <div className={styles.side}>
            <div className={styles.hint}>{hintText}</div>
            <SnowButton />
          </div>
        </header>

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
