'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SnowLayer from '@/components/snow/SnowLayer';
import { LofiProgressBar } from '@/components/ui';
import { BookCoverArt } from './BookCoverArt';
import {
  BOOKSHELF_COURSES,
  COMING_SOON_BOOKS,
  type BookshelfCourse,
  type BookshelfSlug,
} from './bookshelf-catalog';
import { SceneImage, preloadCoverScene } from './SceneImage';
import { coverVars, shelfVars, slotVars } from './scene-place';
import { useBookshelfProgress } from './useBookshelfProgress';
import { consumeReturningBook } from './bookshelf-transition';
import styles from './bookshelf.module.css';

type BookMotionState = {
  mode: 'pull' | 'return';
  course: BookshelfCourse;
  dx: number;
  dy: number;
  scale: number;
};

/**
 * Đường bay giữa cuốn sách trên kệ và chỗ nó đứng ở màn bìa. `target` là chính ô mà cuốn đang bay sẽ chiếm (CSS đặt nó
 * đúng chỗ của màn bìa), nên lúc đổi trang cuốn sách không nhảy.
 */
function flightFrom(cover: Element, target: Element): Pick<BookMotionState, 'dx' | 'dy' | 'scale'> {
  const from = cover.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  return {
    dx: Math.round(from.left - to.left),
    dy: Math.round(from.bottom - to.bottom),
    scale: from.width / to.width,
  };
}

function BookSlot({
  course,
  featured,
  isPulled,
  isSettled,
  onSelect,
}: {
  course: BookshelfCourse;
  featured: boolean;
  isPulled: boolean;
  isSettled: boolean;
  onSelect: (course: BookshelfCourse, e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const progress = useBookshelfProgress(course);
  const done = progress.completedNos.length;
  const doneNos = new Set(progress.completedNos);
  const doneStages = course.stages.flatMap((s, i) => (s.lessons.every((l) => doneNos.has(l.no)) ? [i] : []));
  const cta = done > 0 ? 'Học tiếp' : featured ? 'Bắt đầu học' : 'Mở sách';

  return (
    <li
      className={`${styles.slot} ${featured ? styles.slotFeatured : ''} ${
        isPulled ? styles.slotPulled : ''
      } ${isSettled ? styles.slotSettled : ''}`}
      data-course={course.slug}
      style={slotVars(course.slug)}
    >
      <Link
        href={`/bookshelf/${course.slug}`}
        className={styles.bookLink}
        data-sach=""
        onClick={(e) => onSelect(course, e)}
      >
        <span className={styles.stand}>
          <BookCoverArt
            slug={course.slug}
            title={course.title}
            lessonCount={course.lessonCount}
            stageCount={course.stageCount}
            doneStages={doneStages}
            sizes={featured ? '(min-width: 1024px) 17vw, 46vw' : '(min-width: 1024px) 15vw, 30vw'}
          />
        </span>
        <span className={styles.bookLabel}>
          {/* Tên đã được đọc từ bìa: dòng này chỉ cho mắt, vì chữ trong ảnh không phóng to theo cỡ chữ của trình duyệt. */}
          <strong className={styles.bookName} aria-hidden="true">
            {course.title}
          </strong>
          <span className={styles.shelfLine}>{course.shelfLine}</span>
          {done > 0 && (
            <span className={styles.bookProgress}>
              <LofiProgressBar value={done} max={Math.max(1, course.lessonCount)} variant="amber" />
              Đã học {done}/{course.lessonCount} bài
            </span>
          )}
          <span className={featured ? styles.bookCta : styles.bookCtaQuiet}>
            {cta}
            {!featured && <span aria-hidden="true"> →</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Tủ sách: bốn khoá là bốn cuốn sách đứng trên kệ của cảnh nền, mỗi cuốn cùng nhãn dưới kệ là một liên kết. Bấm thì sách
 * bay tới chỗ của nó ở màn bìa, và "Tủ sách" đưa nó bay ngược về đúng chỗ.
 */
export function BookshelfCabinet() {
  const router = useRouter();
  const cabinetRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const [bookMotion, setBookMotion] = useState<BookMotionState | null>(null);
  const [settledSlug, setSettledSlug] = useState<BookshelfSlug | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const returnFinishTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    BOOKSHELF_COURSES.forEach((course) => {
      router.prefetch(`/bookshelf/${course.slug}`);
    });

    // Sau khi ảnh của chính màn này đã xong phần việc gấp.
    const preloadId = window.setTimeout(preloadCoverScene, 1200);

    const rafId = window.requestAnimationFrame(() => {
      const returningSlug = consumeReturningBook();
      if (!returningSlug) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) return;

      const course = BOOKSHELF_COURSES.find((c) => c.slug === returningSlug);
      if (!course) return;

      const cover = cabinetRef.current?.querySelector(`[data-course="${returningSlug}"] [data-bia]`);
      if (!cover || !targetRef.current) return;

      setBookMotion({ mode: 'return', course, ...flightFrom(cover, targetRef.current) });

      returnFinishTimerRef.current = window.setTimeout(() => {
        setBookMotion(null);
        setSettledSlug(course.slug);
        settleTimerRef.current = window.setTimeout(() => {
          setSettledSlug(null);
        }, 280);
      }, 580);
    });

    return () => {
      window.clearTimeout(preloadId);
      window.cancelAnimationFrame(rafId);
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      if (returnFinishTimerRef.current !== null) {
        window.clearTimeout(returnFinishTimerRef.current);
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, [router]);

  const handleSelectCourse = (
    course: BookshelfCourse,
    e: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    if (bookMotion) {
      e.preventDefault();
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !targetRef.current) {
      return;
    }

    e.preventDefault();
    router.prefetch(`/bookshelf/${course.slug}`);

    const cover = e.currentTarget.querySelector('[data-bia]') ?? e.currentTarget;
    setSettledSlug(null);
    setBookMotion({ mode: 'pull', course, ...flightFrom(cover, targetRef.current) });

    navTimerRef.current = window.setTimeout(() => {
      router.push(`/bookshelf/${course.slug}`);
    }, 580);

    fallbackTimerRef.current = window.setTimeout(() => {
      setBookMotion(null);
    }, 2500);
  };

  return (
    <div
      ref={cabinetRef}
      className={`${styles.cabinet} ${bookMotion?.mode === 'pull' ? styles.cabinetPulling : ''} ${
        bookMotion?.mode === 'return' ? styles.cabinetReturning : ''
      }`}
      style={shelfVars}
    >
      <SceneImage name="ke" />
      <SnowLayer above avoid={`.${styles.cabinetHead}, .${styles.bookLabel}, .${styles.soon}`} />
      {/* Kệ của "Đài thiên văn": theme ẩn cảnh 3D nên sách cần ván để đứng. Lofi không hiện. */}
      <span className={styles.board} data-ke="" aria-hidden="true" />
      <span className={styles.board} data-ke="" aria-hidden="true" />

      <div className={styles.cabinetHead}>
        <h1 className={styles.cabinetTitle}>Khoá học</h1>
        <p className={styles.cabinetSub}>Chọn một cuốn để xem mục lục và vào bài.</p>
      </div>

      <section aria-label="Tủ sách khoá học">
        <ul className={styles.shelf}>
          {BOOKSHELF_COURSES.map((course, index) => (
            <BookSlot
              key={course.slug}
              course={course}
              featured={index === 0}
              isPulled={bookMotion?.course.slug === course.slug}
              isSettled={settledSlug === course.slug}
              onSelect={handleSelectCourse}
            />
          ))}
        </ul>

        {/* Ba cuốn này nằm chồng trong cảnh nền, nên tên của chúng phải có ở đây bằng chữ thật. */}
        <div className={styles.soon}>
          <h2 className={styles.soonHead}>Sắp ra mắt</h2>
          <ul className={styles.soonList}>
            {COMING_SOON_BOOKS.map((book) => (
              <li key={book.title}>{book.title}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Ô vô hình ở đúng chỗ cuốn sách sẽ đứng tại màn bìa: đo nó thay vì tính lại CSS bằng JavaScript. */}
      <div ref={targetRef} className={styles.landing} style={coverVars} aria-hidden="true" />

      {bookMotion &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${styles.pullOverlay} ${
              bookMotion.mode === 'return' ? styles.pullOverlayReturn : ''
            }`}
            data-course={bookMotion.course.slug}
            aria-hidden="true"
          >
            <div
              className={`${styles.landing} ${styles.pullBook} ${
                bookMotion.mode === 'return' ? styles.pullBookReturn : ''
              }`}
              style={
                {
                  ...coverVars,
                  '--pull-dx': `${bookMotion.dx}px`,
                  '--pull-dy': `${bookMotion.dy}px`,
                  '--pull-scale': bookMotion.scale,
                } as React.CSSProperties
              }
            >
              <BookCoverArt
                slug={bookMotion.course.slug}
                title={bookMotion.course.title}
                lessonCount={bookMotion.course.lessonCount}
                stageCount={bookMotion.course.stageCount}
                sizes="(min-width: 1024px) 26vw, 67vw"
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
