import type { ReactNode } from 'react';

import { BookCoverArt, COVER_SIZES } from './BookCoverArt';
import type { BookshelfCourse } from './bookshelf-catalog';
import styles from './book-lid.module.css';

/**
 * Tấm bìa lật quanh gáy lúc mở và gập sách, đặt đúng chỗ của tấm bìa phải khi sách đã nằm trên bàn. `book-motion.ts` chạy nó
 * qua các móc `data-*`; chỉ có mặt trong lúc sách đang lật.
 *
 * Mặt trước là chính cuốn sách ở màn bìa (cùng ảnh, cùng phần dát vàng), kéo giãn theo khổ trang: lúc bắt đầu, cả khối được thu
 * lại đúng ô của bìa nên hai phép co giãn triệt tiêu nhau và không ai thấy chỗ đổi lớp.
 */
export function BookLid({
  course,
  doneStages,
  children,
}: {
  course: BookshelfCourse;
  doneStages: number[];
  /** Mặt trong của bìa. Sách hai trang: trang bên trái. */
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
