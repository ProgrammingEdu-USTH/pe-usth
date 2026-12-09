'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LofiProgressBar } from '@/components/ui';
import { dongSo, dungBia, nhanBia, nutChinh, soXong } from '@/lib/dai-thien-van/bia-chom';
import { GOC_VU_TRU } from '@/lib/dai-thien-van/vu-tru';
import { dangKyGiaoDien, docDotTv } from '@/lib/giao-dien';
import { BookCoverArt } from './BookCoverArt';
import {
  BOOKSHELF_COURSES,
  COMING_SOON_BOOKS,
  type BookshelfCourse,
  type BookshelfSlug,
} from './bookshelf-catalog';
import { useBookshelfProgress } from './useBookshelfProgress';
import type { CourseProgressSnapshot } from './bookshelf-progress';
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
  /** Tiến độ lúc bấm, để cuốn bay ra giữa màn vẽ cùng chấm vàng với cuốn trên kệ. Chuyến về không có. */
  progress?: CourseProgressSnapshot;
};

const facts = (course: BookshelfCourse) =>
  `${course.lessonCount} bài · ${course.stageCount} chặng`;

/**
 * Người xem đang ở "Đài thiên văn" đợt 2 (cổng `data-tv-dot="2"` trên <html>) không.
 *
 * Máy chủ và lượt vẽ đầu của trình duyệt LUÔN là false: HTML của Tủ sách là tĩnh nên không biết người xem chọn giao
 * diện nào, và lofi (cùng người chưa bật xem trước) phải nhận đúng markup cũ. Người xem đài được đổi sang bìa SVG ngay
 * sau khi trang gắn kết; trong lúc đó bìa là màu da thuộc của chính khoá (bookshelf-thien-van.css), không phải ảnh lofi.
 */
function useDaiThienVan(): boolean {
  return useSyncExternalStore(dangKyGiaoDien, docDotTv, () => false);
}

/** Bìa SVG của một khoá cho người xem đài; lofi nhận `undefined` và vẽ ảnh như cũ. */
function biaCua(course: BookshelfCourse, dai: boolean, tienDo: CourseProgressSnapshot | undefined) {
  if (!dai) return undefined;
  const daXong = tienDo && tienDo.source === 'api' ? new Set(tienDo.completedNos) : null;
  return dungBia(course.slug, course.stages, daXong);
}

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
  dai,
  onSelect,
}: {
  course: BookshelfCourse;
  featured: boolean;
  isPulled: boolean;
  isSettled: boolean;
  dai: boolean;
  onSelect: (
    course: BookshelfCourse,
    e: React.MouseEvent<HTMLAnchorElement>,
    progress: CourseProgressSnapshot,
  ) => void;
}) {
  const progress = useBookshelfProgress(course);
  const done = progress.completedNos.length;
  const cta = done > 0 ? 'Học tiếp' : featured ? 'Bắt đầu học' : 'Mở sách';
  const lopLi = `${styles.slot} ${featured ? styles.slotFeatured : ''} ${isPulled ? styles.slotPulled : ''} ${
    isSettled ? styles.slotSettled : ''
  }`;

  if (dai) {
    // Số "đã xong" chỉ in khi tiến độ ĐÃ đọc được; chưa biết thì "—" và không vẽ thanh (xem bia-chom.ts).
    const xong = soXong(progress);
    const nut = nutChinh(course, progress);
    return (
      <li className={lopLi} data-course={course.slug}>
        <Link
          href={`/bookshelf/${course.slug}`}
          className={styles.bookLink}
          data-sach=""
          onClick={(e) => onSelect(course, e, progress)}
        >
          <span className={styles.stand}>
            <BookCoverArt
              slug={course.slug}
              title={course.title}
              facts={nhanBia(course.slug, course.stageCount)}
              bia={biaCua(course, dai, progress)}
            />
          </span>
          <span className={styles.plank} aria-hidden="true" data-ke="" />
          <span className={styles.bookLabel}>
            <span>{dongSo(course.stageCount, course.lessonCount, xong)}</span>
            {xong !== null && (
              <span className={styles.bookProgress}>
                <LofiProgressBar value={xong} max={Math.max(1, course.lessonCount)} variant="amber" />
              </span>
            )}
          </span>
        </Link>
        {/* Hai nút nằm NGOÀI liên kết của cuốn sách: một liên kết không chứa được liên kết khác. */}
        <span data-hang-nut="">
          <Link href={nut.href} className={styles.bookCta}>
            {nut.nhan}
          </Link>
          <Link href={`/bookshelf/${course.slug}`} className={styles.bookCtaQuiet}>
            Xem khoá
          </Link>
        </span>
      </li>
    );
  }

  return (
    <li
      className={lopLi}
      data-course={course.slug}
    >
      <Link
        href={`/bookshelf/${course.slug}`}
        className={styles.bookLink}
        data-sach=""
        onClick={(e) => onSelect(course, e, progress)}
      >
        <span className={styles.stand}>
          <BookCoverArt slug={course.slug} title={course.title} facts={facts(course)} />
        </span>
        <span className={styles.plank} aria-hidden="true" data-ke="" />
        <span className={styles.bookLabel}>
          <span>{course.shelfLine}</span>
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
  const dai = useDaiThienVan();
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

      const cover = cabinetRef.current?.querySelector(
        `[data-course="${returningSlug}"] .${styles.cover}`,
      );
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
    progress: CourseProgressSnapshot,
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

    const cover = e.currentTarget.querySelector(`.${styles.cover}`) ?? e.currentTarget;
    setSettledSlug(null);
    setBookMotion({ mode: 'pull', course, progress, ...flightFrom(cover) });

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
        <p className={styles.cabinetSub}>Chọn một cuốn sách để xem chương trình và từng bài.</p>
        {dai && (
          // Đường vũ trụ chỉ mở cho người đã bật đợt 2, cũng là người duy nhất `dai` đúng.
          <Link href={GOC_VU_TRU} className={styles.bookCtaQuiet} data-vu-tru-lien-ket="">
            Xem cả bốn trong vũ trụ 3D
          </Link>
        )}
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
              dai={dai}
              onSelect={handleSelectCourse}
            />
          ))}
        </ul>

        <h2 className={styles.soonHead}>Sắp ra mắt</h2>
        <ul className={styles.soonShelf}>
          {COMING_SOON_BOOKS.map((book) => (
            <li key={book.title} className={styles.soonBook}>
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
                facts={
                  dai
                    ? nhanBia(bookMotion.course.slug, bookMotion.course.stageCount)
                    : facts(bookMotion.course)
                }
                bia={biaCua(bookMotion.course, dai, bookMotion.progress)}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
