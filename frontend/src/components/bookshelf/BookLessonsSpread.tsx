'use client';

import React from 'react';
import Link from 'next/link';
import { LofiButton } from '@/components/ui';
import { moDuocBai } from '@/lib/quyen-khach';
import { useVaiTro } from '@/lib/use-vai-tro';
import {
  buildLessonHref,
  type BookshelfCourse,
  type BookshelfLessonItem,
  type BookshelfStage,
} from './bookshelf-catalog';
import styles from './bookshelf.module.css';

export interface BookLessonsSpreadProps {
  course: BookshelfCourse;
  stage: BookshelfStage;
  stageIndex: number;
  completedNos: number[];
  currentLessonNo: number | null;
  onChangeStage: (nextIndex: number) => void;
  onBackToSyllabus: () => void;
}

/**
 * Bước 3 của mỗi khoá: Sách mở mục lục bài học theo từng chặng
 * (tái sử dụng bố cục 2 trang từ mẫu Mục lục · Phần 1 / Phần 2 của Figma).
 */
export function BookLessonsSpread({
  course,
  stage,
  stageIndex,
  completedNos,
  currentLessonNo,
  onChangeStage,
  onBackToSyllabus,
}: BookLessonsSpreadProps) {
  const doneSet = new Set(completedNos);
  const vt = useVaiTro();

  const mid = Math.ceil(stage.lessons.length / 2);
  const leftLessons = stage.lessons.slice(0, mid);
  const rightLessons = stage.lessons.slice(mid);

  const featuredLesson =
    stage.lessons.find((l) => l.no === currentLessonNo) ??
    stage.lessons.find((l) => !doneSet.has(l.no)) ??
    stage.lessons[0];

  const renderLessonRow = (lesson: BookshelfLessonItem) => {
    const isDone = doneSet.has(lesson.no);
    const isCur = currentLessonNo === lesson.no && !isDone;
    const href = buildLessonHref(course.lessonBaseHref, lesson);

    const rowClass = `${styles.lessonRow} ${isCur ? styles.lessonRowCur : ''}`;
    const circleClass = `${styles.lessonCircle} ${
      isDone ? styles.lessonCircleDone : isCur ? styles.lessonCircleCur : ''
    }`;
    const stateClass = `${styles.lessonStateText} ${
      isDone ? styles.lessonStateDone : isCur ? styles.lessonStateCur : ''
    }`;

    const content = (
      <>
        <span className={styles.lessonRowLeft}>
          <span className={circleClass}>{isDone ? '✓' : lesson.no}</span>
          <span>
            <span className={styles.lessonTitle} style={{ display: 'block' }}>
              Bài {lesson.no} · {lesson.title}
            </span>
            <span className={styles.lessonMeta} style={{ display: 'block' }}>
              {lesson.code}
              {lesson.minutes > 0 ? ` · ${lesson.minutes} phút` : ''}
            </span>
          </span>
        </span>
        <span className={stateClass}>
          {vt === 'khach' && !moDuocBai(vt, course.courseId, lesson.no)
            ? '🔒 Cần đăng nhập'
            : isDone
              ? 'Đã xong'
              : isCur
                ? 'Đang học'
                : vt === 'khach'
                  ? 'Học thử'
                  : 'Sẵn sàng'}
        </span>
      </>
    );

    return (
      <Link key={lesson.index} href={href} className={rowClass}>
        {content}
      </Link>
    );
  };

  const featuredHref = featuredLesson ? buildLessonHref(course.lessonBaseHref, featuredLesson) : null;

  return (
    <div className={styles.spreadWrapper}>
      <div className={styles.lessonStageControls}>
        <LofiButton
          type="button"
          variant="glass"
          size="sm"
          leftIcon={<span aria-hidden="true">←</span>}
          onClick={onBackToSyllabus}
        >
          Về danh sách chặng
        </LofiButton>

        <div className={styles.lessonStageNav}>
          <LofiButton
            type="button"
            variant="glass"
            size="sm"
            disabled={stageIndex <= 0}
            onClick={() => onChangeStage(stageIndex - 1)}
          >
            ← Chặng trước
          </LofiButton>
          <span className={styles.topHint} style={{ textAlign: 'center' }}>
            Chặng {stage.stageNumber}/{course.stages.length} · {stage.subtitle}
          </span>
          <LofiButton
            type="button"
            variant="glass"
            size="sm"
            disabled={stageIndex >= course.stages.length - 1}
            onClick={() => onChangeStage(stageIndex + 1)}
          >
            Chặng sau →
          </LofiButton>
        </div>
      </div>

      <div className={styles.bookSpread}>
        <section className={styles.pageHalf} aria-label="Mục lục phần 1">
          <div className={styles.pageEyebrow}>
            {stage.shortTitle} · Phần 1 ({leftLessons.length} bài)
          </div>
          <h2 className={styles.rightHeading}>Mục lục · Phần 1</h2>

          <div className={styles.lessonListScroll}>{leftLessons.map(renderLessonRow)}</div>

          <span className={styles.pageNumberLeft}>2</span>
        </section>

        <section className={styles.pageHalf} aria-label="Mục lục phần 2">
          <div className={styles.pageEyebrow}>
            {stage.shortTitle} · Phần 2 ({rightLessons.length} bài)
          </div>
          <h2 className={styles.rightHeading}>Mục lục · Phần 2</h2>

          <div className={styles.lessonListScroll}>
            {rightLessons.length > 0 ? (
              rightLessons.map(renderLessonRow)
            ) : (
              <p className={styles.ctaMinuteHint}>Tất cả bài của chặng này nằm ở trang bên trái.</p>
            )}
          </div>

          <span className={styles.pageNumberRight}>3</span>
        </section>
      </div>

      {featuredLesson && featuredHref && (
        <div className={styles.bottomActionBar}>
          <Link href={featuredHref} className={styles.bottomActionLink}>
            <LofiButton
              type="button"
              size="md"
              className={styles.ctaThemedBtn}
              rightIcon={<span aria-hidden="true">→</span>}
            >
              Học Bài {featuredLesson.no} · {featuredLesson.title}
            </LofiButton>
          </Link>
        </div>
      )}
    </div>
  );
}
