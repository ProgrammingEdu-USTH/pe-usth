'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookshelfShell } from './BookshelfShell';
import { BookCoverStage } from './BookCoverStage';
import { type Box, boxOf, CLOSE_MS, hingeParts, OPEN_MS, playHinge, reducedMotion, whenDone, whenPainted } from './book-motion';
import { OpenBook } from './OpenBook';
import { findBookshelfCourse, type BookshelfCourse, type BookshelfSlug } from './bookshelf-catalog';
import { resolveDirectLessonHref } from './bookshelf-progress';
import { useBookshelfProgress } from './useBookshelfProgress';
import { useBookStage } from './stage-context';
import styles from './shell.module.css';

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
  /** Bìa đang lật ra hay đang gập vào. Trong lúc đó màn bìa và sách mở cùng có mặt, tấm bìa nối hai màn. */
  const [turning, setTurning] = useState<'open' | 'close' | null>(null);
  const progress = useBookshelfProgress(course);
  const { putBack, puff, setReading } = useBookStage();
  const coverRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLDivElement>(null);
  const coverBoxRef = useRef<Box | null>(null);
  const turnedRef = useRef(false);
  /** Chỗ đang đứng, cho các hàm nghe sự kiện: chúng đăng ký một lần nên không thấy state mới. */
  const nowRef = useRef({ open: false, turning: null as 'open' | 'close' | null });
  /** Mở sách bằng cú bấm thì có một mục lịch sử để lùi về bìa; mở bằng địa chỉ thì không. */
  const pushedRef = useRef(false);

  useEffect(() => {
    router.prefetch('/bookshelf');
    // Ảnh của sách mở và mặt bàn, tải lúc người học còn đọc lời mời: bìa lật ra mà ảnh chưa có thì lộ khoảng trống.
    const t = window.setTimeout(() => {
      const wide = window.matchMedia('(min-width: 701px)').matches;
      for (const src of [`/tu-sach/mo-${courseSlug}.webp`, wide ? '/tu-sach/ban.webp' : '/tu-sach/ban-900.webp']) {
        const img = new Image();
        img.src = src;
        void img.decode().catch(() => undefined);
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [router, courseSlug]);

  useEffect(() => {
    nowRef.current = { open: place.open, turning };
    setReading(place.open && turning === null);
  }, [place.open, turning, setReading]);
  useEffect(() => () => setReading(false), [setReading]);

  // Bìa lật. Chạy ngay khi cả hai màn đã có trong DOM, trước lượt vẽ đầu tiên của tấm bìa.
  useLayoutEffect(() => {
    if (!turning) return;
    const cover = coverRef.current;
    const parts = hingeParts(openRef.current);
    const closing = turning === 'close';
    const settle = () => {
      if (closing) setPlace((p) => ({ open: false, stageIdx: null, lessonNo: null, byUser: true, key: p.key + 1 }));
      setTurning(null);
    };
    if (!cover || !parts) {
      const t = window.setTimeout(settle, 0);
      return () => window.clearTimeout(t);
    }
    let gone = false;
    let list: Animation[] = [];
    const box = (!closing && coverBoxRef.current) || boxOf(cover);
    // Ảnh trên tấm bìa phải giải mã xong rồi mới thế chỗ cuốn sách thật, nếu không có vài khung hình trống.
    if (!closing) {
      cover.style.visibility = 'visible';
      parts.book.style.visibility = 'hidden';
    }
    // Mặt bàn cũng vậy: cảnh kệ tan đi mà bàn chưa có thì cả màn tối lại giữa lúc lật.
    const desk = closing ? null : document.querySelector('[data-canh="ban"]');
    void Promise.all([whenPainted(parts.lid, closing ? 60 : 260), whenPainted(desk, 260)]).then(async () => {
      if (gone) return;
      cover.style.visibility = '';
      parts.book.style.visibility = '';
      list = playHinge(turning, parts, box);
      if (!closing) puff({ ...box, height: 0 }, 22);
      await whenDone(list, closing ? CLOSE_MS : OPEN_MS);
      if (gone) return;
      turnedRef.current = true;
      settle();
    });
    return () => {
      gone = true;
      list.forEach((a) => a.cancel());
      parts.book.style.cssText = '';
      cover.style.visibility = '';
    };
  }, [turning, puff]);

  // Nút vừa bấm đã biến mất theo màn cũ: đưa tiêu điểm tới tiêu đề của sách, hoặc về cuốn sách khi gập lại.
  useEffect(() => {
    if (turning || !turnedRef.current) return;
    turnedRef.current = false;
    if (document.activeElement !== document.body) return;
    const target = place.open ? openRef.current?.querySelector<HTMLElement>('h2') : coverRef.current;
    target?.focus({ preventScroll: true });
  }, [turning, place.open]);

  // Đọc địa chỉ sau khi hydrate (trang này dựng tĩnh, máy chủ luôn vẽ bìa), và đọc lại khi bấm Quay lại / Tiến tới.
  useEffect(() => {
    if (!course) return;
    const read = (byUser: boolean) => setPlace((p) => ({ ...readPlace(course), byUser, key: p.key + 1 }));
    const t = window.setTimeout(() => {
      if (window.location.search) read(false);
    }, 0);
    const onPop = () => {
      pushedRef.current = false;
      const now = nowRef.current;
      if (now.turning === null && now.open && !readPlace(course).open && !reducedMotion()) {
        window.scrollTo(0, 0);
        setTurning('close');
        return;
      }
      setTurning(null);
      read(true);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('popstate', onPop);
    };
  }, [course]);

  const openBook = () => {
    if (turning) return;
    coverBoxRef.current = coverRef.current && boxOf(coverRef.current);
    coverRef.current?.parentElement?.style.setProperty('--cuon', `${-window.scrollY}px`);
    if (!reducedMotion()) setTurning('open');
    window.history.pushState(null, '', '?step=syllabus');
    pushedRef.current = true;
    setPlace((p) => ({ open: true, stageIdx: null, lessonNo: null, byUser: true, key: p.key + 1 }));
    window.scrollTo(0, 0);
  };

  const closeBook = useCallback(() => {
    if (nowRef.current.turning) return;
    if (pushedRef.current) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    if (!reducedMotion()) {
      window.scrollTo(0, 0);
      setTurning('close');
      return;
    }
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
    const go = () => router.push('/bookshelf');
    if (!putBack(course, doneStages, go)) go();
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
      cover={!place.open}
      turning={turning !== null}
      hintText={place.open ? 'Phím mũi tên để lật trang' : undefined}
    >
      {(!place.open || turning) && (
        <BookCoverStage
          course={course}
          doneCount={progress.completedNos.length}
          doneStages={doneStages}
          currentLessonNo={progress.currentLessonNo}
          directLessonHref={directLessonHref}
          turning={turning}
          bookRef={coverRef}
          onOpenBook={openBook}
        />
      )}
      {place.open && (
        <div ref={openRef} className={styles.openWrap}>
          <OpenBook
            key={place.key}
            course={course}
            completedNos={progress.completedNos}
            currentLessonNo={progress.currentLessonNo}
            directLessonHref={directLessonHref}
            initialStageIdx={place.stageIdx}
            initialLessonNo={place.lessonNo}
            focusOnOpen={place.byUser}
            turning={turning}
            onMove={keepPlace}
          />
        </div>
      )}
    </BookshelfShell>
  );
}
