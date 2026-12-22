'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookshelfShell } from './BookshelfShell';
import { BookCoverStage } from './BookCoverStage';
import { OpenBook } from './OpenBook';
import { findBookshelfCourse, type BookshelfCourse, type BookshelfSlug } from './bookshelf-catalog';
import { resolveDirectLessonHref } from './bookshelf-progress';
import { useBookshelfProgress } from './useBookshelfProgress';
import { markReturningBook } from './bookshelf-transition';

export interface CourseBookViewProps {
  courseSlug: BookshelfSlug;
}

/** Chỗ đang đứng: bìa, hoặc sách mở ở một chặng (null = trang mục lục). `key` đổi thì sách dựng lại ở chỗ mới. */
type Place = { open: boolean; stageIdx: number | null; lessonNo: number | null; byUser: boolean; key: number };

/**
 * Địa chỉ là nơi giữ chỗ: `?step=syllabus` mục lục · `?step=lessons&stage=n` chặng n (từ 1) · `?lesson=k` trang có bài k
 * (từ 0, đường ra của màn bài học). Vào một bài rồi bấm Quay lại thì trở về đúng trang sách, và nút Quay lại của Android
 * gập sách về bìa thay vì thoát khỏi khoá.
 */
function readPlace(course: BookshelfCourse): Omit<Place, 'key' | 'byUser'> {
  const params = new URLSearchParams(window.location.search);
  const step = params.get('step');
  const rawLesson = params.get('lesson');
  const lessonStage =
    rawLesson === null ? -1 : course.stages.findIndex((st) => st.lessons.some((l) => l.index === Number(rawLesson)));
  const stage = Number(params.get('stage'));
  const stageIdx =
    Number.isInteger(stage) && stage >= 1 && stage <= course.stages.length
      ? stage - 1
      : lessonStage >= 0
        ? lessonStage
        : step === 'lessons'
          ? 0
          : null;
  if (step === 'cover' || (step !== 'syllabus' && step !== 'lessons' && lessonStage < 0)) {
    return { open: false, stageIdx: null, lessonNo: null };
  }
  return {
    open: true,
    stageIdx: step === 'syllabus' ? null : stageIdx,
    lessonNo: lessonStage >= 0 && lessonStage === stageIdx ? Number(rawLesson) + 1 : null,
  };
}

/** Điều phối trang của một khoá: bìa sách, rồi sách mở (mục lục và các chặng). */
export function CourseBookView({ courseSlug }: CourseBookViewProps) {
  const router = useRouter();
  const course = findBookshelfCourse(courseSlug);

  const [place, setPlace] = useState<Place>({ open: false, stageIdx: null, lessonNo: null, byUser: false, key: 0 });
  const [isReturningToShelf, setIsReturningToShelf] = useState(false);
  const progress = useBookshelfProgress(course);
  const returnTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  /** Mở sách bằng cú bấm thì có một mục lịch sử để lùi về bìa; mở bằng địa chỉ thì không. */
  const pushedRef = useRef(false);

  useEffect(() => {
    router.prefetch('/bookshelf');
    return () => {
      if (returnTimerRef.current !== null) {
        window.clearTimeout(returnTimerRef.current);
      }
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, [router]);

  // Đọc địa chỉ sau khi hydrate (trang này dựng tĩnh, máy chủ luôn vẽ bìa), và đọc lại khi bấm Quay lại / Tiến tới.
  useEffect(() => {
    if (!course) return;
    const read = (byUser: boolean) => setPlace((p) => ({ ...readPlace(course), byUser, key: p.key + 1 }));
    const t = window.setTimeout(() => {
      if (window.location.search) read(false);
    }, 0);
    const onPop = () => {
      pushedRef.current = false;
      read(true);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('popstate', onPop);
    };
  }, [course]);

  const openBook = () => {
    if (isReturningToShelf) return;
    window.history.pushState(null, '', '?step=syllabus');
    pushedRef.current = true;
    setPlace((p) => ({ open: true, stageIdx: null, lessonNo: null, byUser: true, key: p.key + 1 }));
    window.scrollTo(0, 0);
  };

  const closeBook = useCallback(() => {
    if (pushedRef.current) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    setPlace((p) => ({ open: false, stageIdx: null, lessonNo: null, byUser: true, key: p.key + 1 }));
    window.scrollTo(0, 0);
  }, []);

  const keepPlace = useCallback((stageIdx: number | null, lessonNo: number | null) => {
    const query =
      lessonNo !== null ? `?lesson=${lessonNo - 1}` : stageIdx === null ? '?step=syllabus' : `?step=lessons&stage=${stageIdx + 1}`;
    window.history.replaceState(null, '', query);
  }, []);

  const doneStages = useMemo(() => {
    const done = new Set(progress.completedNos);
    return (course?.stages ?? []).flatMap((s, i) => (s.lessons.every((l) => done.has(l.no)) ? [i] : []));
  }, [course, progress.completedNos]);

  if (!course) return null;

  const handleReturnToShelf = () => {
    if (isReturningToShelf) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      router.push('/bookshelf');
      return;
    }

    markReturningBook(course.slug);
    router.prefetch('/bookshelf');
    setIsReturningToShelf(true);

    returnTimerRef.current = window.setTimeout(() => {
      router.push('/bookshelf');
    }, 220);

    fallbackTimerRef.current = window.setTimeout(() => {
      setIsReturningToShelf(false);
    }, 2000);
  };

  const allLessons = course.stages.flatMap((st) => st.lessons);
  const directLessonHref = resolveDirectLessonHref(
    course.lessonBaseHref,
    allLessons,
    progress.currentLessonNo,
  );

  return (
    <BookshelfShell
      courseTheme={course.slug}
      onBack={place.open ? closeBook : handleReturnToShelf}
      backLabel={place.open ? 'Bìa sách' : 'Tủ sách'}
      title={course.title}
      quietTitle={!place.open}
      hintText={place.open ? 'Phím mũi tên để lật trang' : undefined}
    >
      {place.open ? (
        <OpenBook
          key={place.key}
          course={course}
          completedNos={progress.completedNos}
          currentLessonNo={progress.currentLessonNo}
          directLessonHref={directLessonHref}
          initialStageIdx={place.stageIdx}
          initialLessonNo={place.lessonNo}
          focusOnOpen={place.byUser}
          onMove={keepPlace}
        />
      ) : (
        <BookCoverStage
          course={course}
          doneCount={progress.completedNos.length}
          doneStages={doneStages}
          currentLessonNo={progress.currentLessonNo}
          directLessonHref={directLessonHref}
          isExiting={isReturningToShelf}
          onOpenBook={openBook}
        />
      )}
    </BookshelfShell>
  );
}
