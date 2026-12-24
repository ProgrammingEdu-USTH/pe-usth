'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { BookCoverArt, BookShadow, COVER_SIZES } from './BookCoverArt';
import type { BookshelfCourse } from './bookshelf-catalog';
import { SceneImage } from './SceneImage';
import { coverVars } from './scene-place';
import { useBookStage } from './stage-context';
import styles from './cover-stage.module.css';

export interface BookCoverStageProps {
  course: BookshelfCourse;
  doneCount: number;
  doneStages?: number[];
  currentLessonNo?: number | null;
  directLessonHref?: string | null;
  turning?: 'open' | 'close' | null;
  bookRef?: React.Ref<HTMLButtonElement>;
  onOpenBook: () => void;
}

export function BookCoverStage({
  course,
  doneCount,
  doneStages,
  currentLessonNo = null,
  directLessonHref = null,
  turning = null,
  bookRef,
  onOpenBook,
}: BookCoverStageProps) {
  const { flying, coverReady } = useBookStage();
  const stageRef = useRef<HTMLDivElement>(null);
  const [arriving] = useState(flying?.mode === 'pull');
  const [closing] = useState(turning === 'close');
  useLayoutEffect(() => {
    if (stageRef.current) coverReady(stageRef.current);
  }, [coverReady]);

  const busy = turning !== null;
  const entrance = arriving ? styles.arriving : closing ? styles.closing : styles.entering;

  return (
    <div
      ref={stageRef}
      className={`${styles.stage} ${entrance} ${turning === 'open' ? styles.opening : ''} ${turning === 'close' ? styles.returning : ''}`}
      style={coverVars}
      inert={busy}
      data-sach-mo=""
    >
      <SceneImage name="bia" />
      <button
        ref={bookRef}
        type="button"
        className={`${styles.book} ${busy || flying?.slug === course.slug ? styles.away : ''}`}
        onClick={onOpenBook}
        aria-label={`Mở sách ${course.title}`}
      >
        <BookShadow />
        <BookCoverArt
          slug={course.slug}
          title={course.title}
          lessonCount={course.lessonCount}
          stageCount={course.stageCount}
          doneStages={doneStages}
          sizes={COVER_SIZES}
        />
      </button>

      <div className={styles.words} data-yen="">
        <h2 className={styles.title}>{course.title}</h2>
        <p className={styles.tagline}>{course.tagline}</p>
        <p className={styles.facts}>
          {course.lessonCount} bài, {course.stageCount} chặng
          {course.durationLabel.startsWith('~') && `, ${course.durationLabel.replace('~', 'khoảng ')}`}
        </p>
        <p className={styles.status}>
          {doneCount > 0 && `Bạn đã học ${doneCount}/${course.lessonCount} bài. `}
          <span data-dat-vang="">
            {doneStages && doneStages.length > 0
              ? 'Phần dát vàng trên bìa là những chặng đã xong.'
              : 'Xong mỗi chặng, một phần tranh trên bìa được dát vàng.'}
          </span>
        </p>
        <div className={styles.actions}>
          {directLessonHref && (
            <Link href={directLessonHref} className={styles.primary}>
              {currentLessonNo === null ? 'Vào bài 1' : `Học tiếp bài ${currentLessonNo}`}
            </Link>
          )}
          <button type="button" className={styles.secondary} onClick={onOpenBook}>
            Mở sách
          </button>
        </div>
      </div>
    </div>
  );
}
