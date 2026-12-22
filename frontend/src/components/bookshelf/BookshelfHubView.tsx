'use client';

import React from 'react';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import { BookshelfCabinet } from './BookshelfCabinet';
import { findBookshelfCourse } from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import styles from './bookshelf.module.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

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
    // data-tv-surface: bề mặt đợt 2 của giao diện thiên văn. data-tu-sach: bookshelf-thien-van.css chỉ áp khi
    // dấu này có mặt, vì stylesheet ở lại trong <head> sau khi rời Tủ sách. data-phong-dem: nhận nền, kính và chữ
    // của phong-thien-van.css.
    <div className={styles.hubStandaloneWrap} data-tv-surface="2" data-tu-sach="" data-phong-dem="">
      <LofiRoomBackdrop textOnBackdrop="main h1, main h2, main p, main a > span:last-child" />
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
