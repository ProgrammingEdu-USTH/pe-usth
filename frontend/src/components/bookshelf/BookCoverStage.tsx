'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import SnowLayer from '@/components/snow/SnowLayer';

import { BookCoverArt } from './BookCoverArt';
import type { BookshelfCourse } from './bookshelf-catalog';
import { SceneImage } from './SceneImage';
import { coverVars } from './scene-place';
import styles from './cover-stage.module.css';

export interface BookCoverStageProps {
  course: BookshelfCourse;
  doneCount: number;
  /** Chỉ số các chặng đã xong hết bài: mảnh tương ứng trên bìa dát vàng. */
  doneStages?: number[];
  /** Bài nên học tiếp (đếm từ 1); null = chưa xong bài nào hoặc chưa đọc được tiến độ. */
  currentLessonNo?: number | null;
  /** Đích của nút vào thẳng bài (`resolveDirectLessonHref`, cùng đích với trang giới thiệu khoá). */
  directLessonHref?: string | null;
  isExiting?: boolean;
  onOpenBook: () => void;
}

/** Bìa lật xong thì trang trong thay vào; phải khớp thời lượng `moBia` trong cover-stage.module.css. */
const OPEN_MS = 520;

/**
 * Bìa sách và lời mời. Nút chính đi THẲNG vào bài: từ bìa tới bài 1 từng là ba lần bấm (mở sách, chọn chặng, chọn bài),
 * và người mới chưa có cơ sở nào để chọn chặng. Mở sách vẫn ở cạnh cho người muốn xem chương trình trước.
 */
export function BookCoverStage({
  course,
  doneCount,
  doneStages,
  currentLessonNo = null,
  directLessonHref = null,
  isExiting = false,
  onOpenBook,
}: BookCoverStageProps) {
  const [opening, setOpening] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => window.clearTimeout(timer.current ?? undefined), []);

  const open = () => {
    if (opening || isExiting) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onOpenBook();
      return;
    }
    setOpening(true);
    timer.current = window.setTimeout(onOpenBook, OPEN_MS);
  };

  return (
    <div className={`${styles.stage} ${isExiting ? styles.exiting : styles.entering}`} style={coverVars}>
      <SceneImage name="bia" />
      <SnowLayer above avoid="header h1, main h2, main p" />
      <button
        type="button"
        className={`${styles.book} ${opening ? styles.opening : ''}`}
        disabled={isExiting}
        onClick={open}
        aria-label={`Mở sách ${course.title}`}
      >
        <BookCoverArt
          slug={course.slug}
          title={course.title}
          lessonCount={course.lessonCount}
          stageCount={course.stageCount}
          doneStages={doneStages}
          sizes="(min-width: 1024px) 26vw, 67vw"
        />
        {/* Tấm bìa và trang lót: chỉ hiện khi bìa đang lật. Bìa cắt từ chính ảnh ở trên nên lúc bắt đầu lật không thấy đổi. */}
        <span className={styles.inside} data-bia-lat="" aria-hidden="true" />
        <span className={styles.lid} data-bia-lat="" aria-hidden="true">
          <span
            className={styles.lidFront}
            style={opening ? { backgroundImage: `url(/tu-sach/sach-${course.slug}.webp)` } : undefined}
          />
          <span className={styles.lidBack} />
        </span>
      </button>

      <div className={styles.words}>
        <h2 className={styles.title}>{course.title}</h2>
        <p className={styles.tagline}>{course.tagline}</p>
        <p className={styles.facts}>
          {course.lessonCount} bài, {course.stageCount} chặng
          {course.durationLabel.startsWith('~') && `, ${course.durationLabel.replace('~', 'khoảng ')}`}
        </p>
        <p className={styles.status}>
          {doneCount > 0 && `Bạn đã học ${doneCount}/${course.lessonCount} bài. `}
          {/* data-dat-vang: tranh bìa của "Đài thiên văn" vẽ sẵn, không dát vàng theo chặng, nên theme đó ẩn câu này. */}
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
          <button type="button" className={styles.secondary} disabled={isExiting} onClick={open}>
            Mở sách
          </button>
        </div>
      </div>
    </div>
  );
}
