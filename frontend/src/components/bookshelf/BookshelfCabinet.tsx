'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LofiProgressBar } from '@/components/ui';
import { BookCoverArt, BookShadow, warmCovers } from './BookCoverArt';
import {
  BOOKSHELF_COURSES,
  COMING_SOON_BOOKS,
  type BookshelfCourse,
} from './bookshelf-catalog';
import { SceneImage } from './SceneImage';
import { shelfVars, slotVars } from './scene-place';
import { useBookshelfProgress } from './useBookshelfProgress';
import { useBookStage } from './stage-context';
import styles from './bookshelf.module.css';

function BookSlot({
  course,
  featured,
  isAway,
  onSelect,
}: {
  course: BookshelfCourse;
  featured: boolean;
  /** Cuốn này đang bay: chỗ của nó trên kệ để trống. */
  isAway: boolean;
  onSelect: (course: BookshelfCourse, doneStages: number[], e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const progress = useBookshelfProgress(course);
  const done = progress.completedNos.length;
  const doneNos = new Set(progress.completedNos);
  const doneStages = course.stages.flatMap((s, i) => (s.lessons.every((l) => doneNos.has(l.no)) ? [i] : []));
  const cta = done > 0 ? 'Học tiếp' : featured ? 'Bắt đầu học' : 'Mở sách';

  return (
    <li
      className={`${styles.slot} ${featured ? styles.slotFeatured : ''} ${isAway ? styles.slotAway : ''}`}
      data-course={course.slug}
      style={slotVars(course.slug)}
    >
      <Link
        href={`/bookshelf/${course.slug}`}
        className={styles.bookLink}
        data-sach=""
        onClick={(e) => onSelect(course, doneStages, e)}
      >
        <span className={styles.stand}>
          <BookShadow />
          <BookCoverArt
            slug={course.slug}
            title={course.title}
            lessonCount={course.lessonCount}
            stageCount={course.stageCount}
            doneStages={doneStages}
            sizes={featured ? '(min-width: 1024px) 17vw, 46vw' : '(min-width: 1024px) 15vw, 30vw'}
          />
        </span>
        <span className={styles.bookLabel} data-yen="">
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
 * Tủ sách: bốn khoá là bốn cuốn sách đứng trên kệ của cảnh nền, mỗi cuốn cùng nhãn dưới kệ là một liên kết. Bấm thì cuốn sách
 * nhấc khỏi kệ rồi trượt vào chỗ của nó ở màn bìa; "Tủ sách" thì đi ngược lại (BookStage.tsx).
 */
export function BookshelfCabinet() {
  const router = useRouter();
  const cabinetRef = useRef<HTMLDivElement>(null);
  const { flying, pull, shelfReady } = useBookStage();

  useEffect(() => {
    BOOKSHELF_COURSES.forEach((course) => {
      router.prefetch(`/bookshelf/${course.slug}`);
    });
    // Sau khi ảnh của chính màn này đã xong phần việc gấp.
    const t = window.setTimeout(() => warmCovers(BOOKSHELF_COURSES.map((course) => course.slug)), 1200);
    return () => window.clearTimeout(t);
  }, [router]);

  // Một lần lúc vào trang: nếu có cuốn sách đang được cất, kệ báo mình đã có mặt để nó bay về.
  useLayoutEffect(() => {
    if (cabinetRef.current) shelfReady(cabinetRef.current);
  }, [shelfReady]);

  const handleSelectCourse = (course: BookshelfCourse, doneStages: number[], e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !cabinetRef.current) return;
    if (pull(course, doneStages, cabinetRef.current, () => router.push(`/bookshelf/${course.slug}`))) e.preventDefault();
  };

  return (
    <div ref={cabinetRef} className={styles.cabinet} style={shelfVars}>
      <SceneImage name="ke" />
      {/* Kệ của "Đài thiên văn": theme ẩn cảnh vẽ nên sách cần ván để đứng. Lofi không hiện. */}
      <span className={styles.board} data-ke="" aria-hidden="true" />
      <span className={styles.board} data-ke="" aria-hidden="true" />

      <div className={styles.cabinetHead} data-yen="">
        <h1 className={styles.cabinetTitle}>Khoá học</h1>
        <p className={styles.cabinetSub}>Chọn một cuốn để xem mục lục và vào bài.</p>
      </div>

      <section aria-label="Tủ sách khoá học" data-lop="sach">
        <ul className={styles.shelf}>
          {BOOKSHELF_COURSES.map((course, index) => (
            <BookSlot
              key={course.slug}
              course={course}
              featured={index === 0}
              isAway={flying?.slug === course.slug}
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
    </div>
  );
}
