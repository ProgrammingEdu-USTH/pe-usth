'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

import { BookLid } from './BookLid';
import { Outcomes } from './BookSpreads';
import { CoverDrawing } from './CoverDrawing';
import { LessonRow, lessonState } from './LessonRow';
import type { OpenBookProps } from './OpenBook';
import { StageScene } from './StageScene';
import { StageSlip } from './StageSlip';
import { slipFor } from './stage-slips';
import { useSlipPlay } from './useSlipPlay';
import styles from './book.module.css';

export function BookScroll({
  course,
  completedNos,
  currentLessonNo,
  directLessonHref,
  initialStageIdx,
  initialLessonNo,
  turning,
  onMove,
}: OpenBookProps) {
  const done = useMemo(() => new Set(completedNos), [completedNos]);
  const doneStages = course.stages.flatMap((s, i) => (s.lessons.every((l) => done.has(l.no)) ? [i] : []));
  const currentStage = course.stages.findIndex((s) => s.lessons.some((l) => l.no === currentLessonNo));
  const [hinged] = useState(turning === 'open');
  const { stepOf, press } = useSlipPlay();
  const [picked, setPicked] = useState<number | null>(initialStageIdx);
  const open = picked ?? Math.max(0, currentStage);

  const stageRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const fromRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (initialStageIdx === null) return;
    const target = fromRef.current ?? stageRefs.current[initialStageIdx];
    target?.scrollIntoView({ block: fromRef.current ? 'center' : 'start' });
  }, [initialStageIdx]);

  const toggle = (i: number) => {
    const next = i === open ? -1 : i;
    setPicked(next);
    onMove(next < 0 ? null : next, null);
    if (next >= 0) {
      requestAnimationFrame(() => {
        const el = stageRefs.current[i];
        if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
      });
    }
  };

  const next = directLessonHref
    ? course.stages.flatMap((s) => s.lessons).find((l) => l.no === (currentLessonNo ?? 1))
    : undefined;

  return (
    <div className={`${styles.sheet} ${turning ? styles.turning : ''} ${hinged ? styles.still : ''}`} data-cuon="to">
      {turning && <BookLid course={course} doneStages={doneStages} />}
      <div className={styles.sheetPaper} data-trang-giay="">
        <div className={styles.sheetTop}>
          <div>
            <h2 className={styles.sheetName}>{course.title}</h2>
            <p className={styles.sheetLead}>{course.tagline}</p>
          </div>
          <CoverDrawing
            className={styles.sheetPlate}
            slug={course.slug}
            stageCount={course.stageCount}
            doneStages={doneStages}
          />
        </div>
        <details className={styles.more}>
          <summary>Học xong bạn làm được gì</summary>
          <Outcomes course={course} />
        </details>

        <h3 className={styles.sheetToc}>Mục lục</h3>
        <ol className={styles.stages}>
          {course.stages.map((stage, i) => {
            const isOpen = open === i;
            const doneHere = stage.lessons.filter((l) => done.has(l.no)).length;
            const all = doneHere === stage.lessons.length;
            const slip = isOpen ? slipFor(stage) : null;
            return (
              <li key={stage.stageNumber} data-open={isOpen ? '' : undefined}>
                <h4
                  className={styles.stageHead}
                  data-thanh-tren={isOpen ? '' : undefined}
                  ref={(el) => {
                    stageRefs.current[i] = el;
                  }}
                >
                  <button
                    type="button"
                    className={styles.stageBtn}
                    data-state={all ? 'done' : i === currentStage ? 'current' : 'todo'}
                    aria-expanded={isOpen}
                    onClick={() => toggle(i)}
                  >
                    <span className={styles.stageNo}>
                      <span className={styles.sr}>Chặng </span>
                      {stage.stageNumber}
                    </span>
                    <span className={styles.stageText}>
                      <span className={styles.stageTitle}>{stage.subtitle}</span>
                      <span className={styles.stageMeta}>
                        {all
                          ? `✓ Đã xong ${stage.lessons.length} bài`
                          : doneHere > 0
                            ? `Đã xong ${doneHere}/${stage.lessons.length} bài`
                            : `${stage.lessons.length} bài`}
                        {!all && stage.estimatedHoursLabel && `, ${stage.estimatedHoursLabel.replace('~', 'khoảng ')}`}
                      </span>
                    </span>
                    <span className={styles.chevron} aria-hidden="true" />
                  </button>
                </h4>
                {slip && (
                  <div className={styles.slipWrap}>
                    <StageScene slip={slip} step={stepOf(i)} sizes="(max-width: 720px) calc(100vw - 42px), 680px" />
                    <StageSlip slip={slip} stage={stage} step={stepOf(i)} onPress={() => press(i)} />
                  </div>
                )}
                {isOpen && (
                  <ol className={styles.lessons}>
                    {stage.lessons.map((l) => (
                      <LessonRow
                        key={l.no}
                        lesson={l}
                        baseHref={course.lessonBaseHref}
                        state={lessonState(l, done, currentLessonNo)}
                        rowRef={l.no === initialLessonNo ? fromRef : undefined}
                      />
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {directLessonHref && next && (
        <div className={styles.dock} data-thanh-duoi="">
          <Link href={directLessonHref} className={styles.dockCta}>
            <strong>{currentLessonNo === null ? 'Vào bài 1' : `Học tiếp bài ${currentLessonNo}`}</strong>
            <span>{next.title}</span>
          </Link>
        </div>
      )}
    </div>
  );
}
