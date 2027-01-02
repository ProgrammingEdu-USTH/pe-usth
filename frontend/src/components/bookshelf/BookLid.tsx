import type { ReactNode } from 'react';

import { BookCoverArt, COVER_SIZES } from './BookCoverArt';
import type { BookshelfCourse } from './bookshelf-catalog';
import styles from './book-lid.module.css';

export function BookLid({
  course,
  doneStages,
  children,
}: {
  course: BookshelfCourse;
  doneStages: number[];
  children?: ReactNode;
}) {
  const art = (
    <span className={styles.fit}>
      <BookCoverArt
        slug={course.slug}
        title={course.title}
        lessonCount={course.lessonCount}
        stageCount={course.stageCount}
        doneStages={doneStages}
        sizes={COVER_SIZES}
      />
    </span>
  );
  return (
    <div className={styles.hinge} data-khop="" aria-hidden="true" inert>
      <div className={styles.body} data-than-sach="">
        {art}
      </div>
      <div className={styles.shade} data-bong-bia="" />
      <div className={styles.lid} data-to-bia="">
        <div className={styles.front}>
          <div className={styles.crop}>{art}</div>
          <div className={styles.glare} data-bong-bia="" />
        </div>
        <div className={`${styles.back} ${children ? '' : styles.blank}`}>
          {children}
          <div className={styles.glare} data-bong-bia="" />
        </div>
      </div>
    </div>
  );
}
