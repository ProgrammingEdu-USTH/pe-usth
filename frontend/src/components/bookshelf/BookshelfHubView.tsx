'use client';

import React from 'react';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import { BookshelfCabinet } from './BookshelfCabinet';
import { findBookshelfCourse } from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import styles from './bookshelf.module.css';
import './book-fonts.css';
import '@/components/dai-thien-van/phong-chu.css';

export function BookshelfHubView() {
  const python = findBookshelfCourse('python');
  const totalLessons = python?.lessonCount ?? 179;
  const pySnap = useBookshelfProgress(python);

  return (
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
