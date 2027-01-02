import Link from 'next/link';

import { buildLessonHref, type BookshelfLessonItem } from './bookshelf-catalog';
import styles from './book.module.css';

export type LessonState = 'done' | 'current' | 'todo';

export function lessonState(lesson: BookshelfLessonItem, done: Set<number>, currentLessonNo: number | null): LessonState {
  if (done.has(lesson.no)) return 'done';
  return lesson.no === currentLessonNo ? 'current' : 'todo';
}

const STATE_TEXT: Record<LessonState, string> = { done: 'đã xong', current: 'đang học', todo: 'chưa học' };

export function LessonRow({
  lesson,
  baseHref,
  state,
  rowRef,
}: {
  lesson: BookshelfLessonItem;
  baseHref: string;
  state: LessonState;
  rowRef?: React.Ref<HTMLAnchorElement>;
}) {
  return (
    <li>
      <Link ref={rowRef} href={buildLessonHref(baseHref, lesson)} className={styles.lesson} data-state={state}>
        <span className={styles.lessonNo}>
          <span className={styles.sr}>Bài </span>
          {lesson.no}
          <span className={styles.sr}> · </span>
        </span>
        <span className={styles.lessonTitle}>{lesson.title}</span>
        <span className={styles.lessonNote}>
          {state === 'current' && <span aria-hidden="true">Đang học</span>}
          {state === 'done' && <span aria-hidden="true">✓</span>}
          {state === 'todo' && lesson.minutes > 0 && <span>{lesson.minutes} phút</span>}
          <span className={styles.sr}>, {STATE_TEXT[state]}</span>
        </span>
      </Link>
    </li>
  );
}
