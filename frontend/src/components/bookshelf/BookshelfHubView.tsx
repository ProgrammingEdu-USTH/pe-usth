'use client';

import React from 'react';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import { BookshelfCabinet } from './BookshelfCabinet';
import { findBookshelfCourse } from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import styles from './bookshelf.module.css';
import './book-fonts.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

/**
 * Route độc lập /bookshelf: thanh điều hướng đầu trang và chiếc Tủ sách phủ kín màn. `LofiRoomBackdrop` chỉ còn hiện
 * trong giao diện "Đài thiên văn" (bookshelf.module.css giấu nó ở lofi).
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
      <LofiRoomBackdrop snow={false} />
      <div className={styles.topBar}>
        <LofiRoomTopBar
          activeTab="courses"
          lessonsDone={pySnap.source === 'api' ? pySnap.completedNos.length : null}
          totalLessons={totalLessons}
        />
      </div>
      <main className={styles.hubStandaloneMain}>
        <BookshelfCabinet />
      </main>
    </div>
  );
}
