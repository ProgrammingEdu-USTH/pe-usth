'use client';

import { useSyncExternalStore } from 'react';

import type { BookshelfCourse } from './bookshelf-catalog';
import { BookScroll } from './BookScroll';
import { BookSpreads } from './BookSpreads';

export interface OpenBookProps {
  course: BookshelfCourse;
  completedNos: number[];
  currentLessonNo: number | null;
  directLessonHref: string | null;
  initialStageIdx: number | null;
  initialLessonNo: number | null;
  focusOnOpen: boolean;
  turning: 'open' | 'close' | null;
  onMove: (stageIdx: number | null, lessonNo: number | null) => void;
}

const WIDE = '(min-width: 1024px) and (min-height: 600px) and (pointer: fine), (min-width: 1024px) and (min-height: 740px)';
const subscribe = (f: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', f);
  return () => mq.removeEventListener('change', f);
};

export function OpenBook(props: OpenBookProps) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);
  return wide ? <BookSpreads {...props} /> : <BookScroll {...props} />;
}
