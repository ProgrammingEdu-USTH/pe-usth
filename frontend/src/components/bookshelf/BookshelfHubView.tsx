'use client';

import React from 'react';
import '@/components/dai-thien-van/phong-chu.css';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import { BookshelfCabinet } from './BookshelfCabinet';
import { findBookshelfCourse } from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import styles from './bookshelf.module.css';

/**
 * Route độc lập /bookshelf — dùng chung nền Góc học mờ mờ (`LofiRoomBackdrop`),
 * thanh điều hướng đầu trang (`LofiRoomTopBar`), và chiếc Tủ sách căn giữa
 * (`BookshelfCabinet`), không còn nút "Về căn phòng" và không còn cột phải.
 */
export function BookshelfHubView() {
  const python = findBookshelfCourse('python');
  const totalLessons = python?.lessonCount ?? 179;
  const pySnap = useBookshelfProgress(python);

  return (
    <div className={styles.hubStandaloneWrap} data-tv-surface="">
      <LofiRoomBackdrop />
      <LofiRoomTopBar
        activeTab="courses"
        lessonsDone={pySnap.source === 'api' ? pySnap.completedNos.length : null}
        totalLessons={totalLessons}
      />
      <main className={styles.hubStandaloneMain}>
        <BookshelfCabinet />
      </main>
    </div>
  );
}
