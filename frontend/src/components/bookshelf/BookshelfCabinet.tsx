'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LofiProgressBar } from '@/components/ui';
import { BookCoverArt } from './BookCoverArt';
import {
  BOOKSHELF_COURSES,
  COMING_SOON_BOOKS,
  type BookshelfCourse,
  type BookshelfSlug,
} from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import { consumeReturningBook } from './bookshelf-transition';
import styles from './bookshelf.module.css';

export interface BookshelfCabinetProps {
  inStudyRoom?: boolean;
}

type BookMotionState = {
  mode: 'pull' | 'return';
  course: BookshelfCourse;
  dx: number;
  dy: number;
  scale: number;
};

/** Đường bay giữa cuốn sách trên kệ và cuốn phóng to ở giữa màn hình. */
function flightFrom(cover: Element): Pick<BookMotionState, 'dx' | 'dy' | 'scale'> {
  const rect = cover.getBoundingClientRect();
  return {
    dx: Math.round(rect.left + rect.width / 2 - window.innerWidth / 2),
    dy: Math.round(rect.top + rect.height / 2 - window.innerHeight / 2),
    /* cùng bề rộng với `.pullBook` trong CSS */
    scale: rect.width / Math.min(340, window.innerWidth - 64),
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
          />
        </span>
        <span className={styles.plank} aria-hidden="true" data-ke="" />
        <span className={styles.bookLabel}>
          <span className={styles.shelfLine}>{course.shelfLine}</span>
          {done > 0 && (
            <span className={styles.bookProgress}>
              <LofiProgressBar value={done} max={Math.max(1, course.lessonCount)} variant="amber" />
              Đã học {done}/{course.lessonCount} bài
            </span>
          )}
          <span className={featured || done > 0 ? styles.bookCta : styles.bookCtaQuiet}>{cta}</span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Tủ sách dùng chung cho màn Khoá học trong Góc học (/#courses) và route /bookshelf.
 * Mỗi khoá là một cuốn sách quay bìa ra đứng trên thanh kệ vẽ tay; cả cuốn, kệ và
 * nhãn là một liên kết. Bấm thì sách bay ra giữa màn rồi mở trang bìa khoá học, và
 * "Về tủ sách" đưa nó bay ngược về đúng chỗ.
 */
export function BookshelfCabinet({ inStudyRoom = false }: BookshelfCabinetProps) {
  const router = useRouter();
  const cabinetRef = useRef<HTMLDivElement>(null);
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

    const rafId = window.requestAnimationFrame(() => {
      const returningSlug = consumeReturningBook();
      if (!returningSlug) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) return;

      const course = BOOKSHELF_COURSES.find((c) => c.slug === returningSlug);
      if (!course) return;

      const cover = cabinetRef.current?.querySelector(`[data-course="${returningSlug}"] [data-bia]`);
      if (!cover) return;

      setBookMotion({ mode: 'return', course, ...flightFrom(cover) });

      returnFinishTimerRef.current = window.setTimeout(() => {
        setBookMotion(null);
        setSettledSlug(course.slug);
        settleTimerRef.current = window.setTimeout(() => {
          setSettledSlug(null);
        }, 280);
      }, 580);
    });

    return () => {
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
    if (reducedMotion) {
      return;
    }

    e.preventDefault();
    router.prefetch(`/bookshelf/${course.slug}`);

    const cover = e.currentTarget.querySelector('[data-bia]') ?? e.currentTarget;
    setSettledSlug(null);
    setBookMotion({ mode: 'pull', course, ...flightFrom(cover) });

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
      className={`${styles.cabinetCenterWrap} ${
        inStudyRoom ? styles.cabinetInRoom : ''
      } ${bookMotion?.mode === 'pull' ? styles.cabinetPulling : ''} ${
        bookMotion?.mode === 'return' ? styles.cabinetReturning : ''
      }`}
    >
      <div className={styles.cabinetHead}>
        <h1 className={styles.cabinetTitle}>Khoá học</h1>
        <p className={styles.cabinetSub}>Chọn một cuốn để xem mục lục và vào bài.</p>
      </div>

      <section className={styles.shelves} aria-label="Tủ sách khoá học">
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

        <h2 className={styles.soonHead}>Sắp ra mắt</h2>
        <ul className={styles.soonShelf}>
          {COMING_SOON_BOOKS.map((book) => (
            <li key={book.title}>
              <BookCoverArt slug="soon" title={book.title} />
            </li>
          ))}
        </ul>
        <div className={styles.plankLong} aria-hidden="true" data-ke="" />
      </section>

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
              className={`${styles.pullBook} ${
                bookMotion.mode === 'return' ? styles.pullBookReturn : ''
              }`}
              style={
                {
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
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
