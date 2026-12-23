'use client';

import { useSyncExternalStore } from 'react';

import type { BookshelfCourse } from './bookshelf-catalog';
import { BookScroll } from './BookScroll';
import { BookSpreads } from './BookSpreads';

export interface OpenBookProps {
  course: BookshelfCourse;
  completedNos: number[];
  currentLessonNo: number | null;
  /** Đích của nút vào thẳng bài (`resolveDirectLessonHref`), cùng đích với nút trên bìa. */
  directLessonHref: string | null;
  /** Chặng cần mở sẵn (từ 0); null = trang mục lục. */
  initialStageIdx: number | null;
  /** Bài vừa rời (`?lesson=`), để mở đúng trang có nó. */
  initialLessonNo: number | null;
  /** Mở bằng cú bấm vào bìa: đưa tiêu điểm vào trang vừa mở. */
  focusOnOpen: boolean;
  /** Bìa đang lật ra hoặc gập vào: dựng tấm bìa và giấu những gì nó chưa lật tới. */
  turning: 'open' | 'close' | null;
  /** Báo chỗ đang xem để ghi vào địa chỉ: vào bài rồi bấm Quay lại thì trở về đúng trang này. */
  onMove: (stageIdx: number | null, lessonNo: number | null) => void;
}

/**
 * Đủ chỗ cho hai trang. Trang trong chỉ dựng sau khi bấm mở sách, nên máy chủ không bao giờ phải đoán khổ màn. Màn cảm
 * ứng đòi cao hơn, vì dải nhãn chặng ở mép sách phải đủ 44px mỗi nhãn (`.tabs button` ở book.module.css).
 */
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
