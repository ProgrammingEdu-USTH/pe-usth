'use client';

import { type CSSProperties, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';

import { BookLid } from './BookLid';
import type { BookshelfCourse, BookshelfLessonItem, BookshelfStage } from './bookshelf-catalog';
import { buildSpreads, findSpread, pageSize, type Spread } from './book-pages';
import { CoverDrawing } from './CoverDrawing';
import { LessonRow, lessonState } from './LessonRow';
import type { OpenBookProps } from './OpenBook';
import { StageScene } from './StageScene';
import { StageSlip } from './StageSlip';
import { slipFor } from './stage-slips';
import { useSlipPlay } from './useSlipPlay';
import styles from './book.module.css';

const onResize = (f: () => void) => {
  window.addEventListener('resize', f);
  return () => window.removeEventListener('resize', f);
};

const sizeNow = () => {
  const { rows, chars } = pageSize(window.innerWidth, window.innerHeight);
  return `${rows}/${chars}`;
};

const firstLessonNo = (s: Spread) => (s.kind === 'stage' ? ((s.left[0] ?? s.right[0])?.no ?? null) : null);

export function BookSpreads({
  course,
  completedNos,
  currentLessonNo,
  directLessonHref,
  initialStageIdx,
  initialLessonNo,
  focusOnOpen,
  turning,
  onMove,
}: OpenBookProps) {
  const size = useSyncExternalStore(onResize, sizeNow, () => '12/44');
  const spreads = useMemo(() => {
    const [rows, chars] = size.split('/').map(Number);
    return buildSpreads(course.stages, { rows, chars });
  }, [course.stages, size]);
  const [hinged] = useState(turning === 'open');
  const [anchor, setAnchor] = useState({ stageIdx: initialStageIdx, lessonNo: initialLessonNo });
  const [flip, setFlip] = useState<{ low: number; high: number; back: boolean; id: number } | null>(null);
  const { stepOf, press } = useSlipPlay();
  const headRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(focusOnOpen);

  const at = anchor.stageIdx === null ? 0 : findSpread(spreads, anchor.stageIdx, anchor.lessonNo);
  const here = spreads[at];
  const done = useMemo(() => new Set(completedNos), [completedNos]);
  const doneStages = course.stages.flatMap((s, i) => (s.lessons.every((l) => done.has(l.no)) ? [i] : []));
  const currentStage = course.stages.findIndex((s) => s.lessons.some((l) => l.no === currentLessonNo));

  const go = (to: number) => {
    const target = spreads[to];
    if (!target || to === at) return;
    moved.current = true;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlip((f) => ({ low: Math.min(at, to), high: Math.max(at, to), back: to < at, id: (f?.id ?? 0) + 1 }));
    }
    const lessonNo = firstLessonNo(target);
    setAnchor({ stageIdx: target.kind === 'stage' ? target.stageIdx : null, lessonNo });
    onMove(target.kind === 'stage' ? target.stageIdx : null, target.kind === 'stage' && target.part > 0 ? lessonNo : null);
  };
  const goStage = (idx: number) => go(findSpread(spreads, idx));

  useEffect(() => {
    if (moved.current && document.activeElement === document.body) headRef.current?.focus({ preventScroll: true });
  }, [at]);

  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') goRef.current(at + 1);
      else if (e.key === 'ArrowLeft') goRef.current(at - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [at]);

  const slipOn = (s: Spread) => (s.kind === 'stage' && s.part === 0 ? slipFor(course.stages[s.stageIdx]) : null);
  const bodyClass = (s: Spread) => `${styles.pageBody} ${slipOn(s) ? styles.scenePage : ''}`;

  const lessonList = (lessons: BookshelfLessonItem[]) => (
    <ol className={styles.lessons}>
      {lessons.map((l) => (
        <LessonRow key={l.no} lesson={l} baseHref={course.lessonBaseHref} state={lessonState(l, done, currentLessonNo)} />
      ))}
    </ol>
  );

  const runningHead = (s: Spread) => {
    if (s.kind === 'intro') return null;
    const stage = course.stages[s.stageIdx];
    return (
      <p className={styles.running}>
        {stage.shortTitle} · {stage.subtitle}
        {s.part > (slipFor(stage) ? 1 : 0) && ' (tiếp)'}
      </p>
    );
  };

  const doneIn = (stage: BookshelfStage) => stage.lessons.filter((l) => done.has(l.no)).length;

  const stageHeading = (stage: BookshelfStage, live: boolean) => (
    <>
      <p className={styles.numeral}>Chặng {stage.stageNumber}</p>
      <h2 ref={live ? headRef : undefined} tabIndex={-1} className={styles.stageName}>
        {stage.subtitle}
      </h2>
      <p className={styles.meta}>
        {stage.lessons.length} bài
        {stage.estimatedHoursLabel && `, ${stage.estimatedHoursLabel.replace('~', 'khoảng ')}`}
        {doneIn(stage) > 0 && `, đã xong ${doneIn(stage)}`}
      </p>
    </>
  );

  const startLink = (stage: BookshelfStage) => {
    const next = stage.lessons.find((l) => !done.has(l.no)) ?? stage.lessons[0];
    return (
      <Link href={`${course.lessonBaseHref}?lesson=${next.index}`} className={styles.cta}>
        {doneIn(stage) === stage.lessons.length ? 'Học lại từ' : 'Học'} bài {next.no}
      </Link>
    );
  };

  const leftPage = (s: Spread, live: boolean) => {
    if (s.kind === 'intro') {
      return (
        <IntroPage
          course={course}
          currentLessonNo={currentLessonNo}
          directLessonHref={directLessonHref}
          doneStages={doneStages}
          headRef={live ? headRef : undefined}
        />
      );
    }
    if (s.part > 0) {
      return (
        <>
          <h2 ref={live ? headRef : undefined} tabIndex={-1} className={styles.runningHead}>
            {runningHead(s)}
          </h2>
          {lessonList(s.left)}
        </>
      );
    }
    const stage = course.stages[s.stageIdx];
    const slip = slipOn(s);
    if (slip) return <StageScene key={s.stageIdx} slip={slip} step={stepOf(s.stageIdx)} sizes="546px" />;
    return (
      <div className={styles.opening}>
        <CoverDrawing
          className={styles.plate}
          slug={course.slug}
          stageCount={course.stageCount}
          doneStages={doneStages}
          spotlight={s.stageIdx}
        />
        {stageHeading(stage, live)}
        {startLink(stage)}
      </div>
    );
  };

  const rightPage = (s: Spread, live = false) => {
    const slip = slipOn(s);
    if (s.kind === 'stage' && slip) {
      const stage = course.stages[s.stageIdx];
      return (
        <div className={styles.asking}>
          <div>{stageHeading(stage, live)}</div>
          <StageSlip slip={slip} stage={stage} step={stepOf(s.stageIdx)} onPress={() => press(s.stageIdx)} />
          <div className={styles.askingEnd}>
            {startLink(stage)}
            <button type="button" className={styles.toList} onClick={() => go(spreads.indexOf(s) + 1)}>
              Xem {stage.lessons.length} bài
            </button>
          </div>
        </div>
      );
    }
    if (s.kind === 'stage') {
      return (
        <>
          <div className={styles.runningHead}>{runningHead(s)}</div>
          {s.right.length > 0 ? lessonList(s.right) : <p className={styles.pageEnd}>Hết chặng {s.stageIdx + 1}.</p>}
        </>
      );
    }
    return (
      <>
        <h2 className={styles.tocHead}>Mục lục</h2>
        <ol className={styles.toc}>
          {course.stages.map((stage, i) => {
            const doneHere = stage.lessons.filter((l) => done.has(l.no)).length;
            const all = doneHere === stage.lessons.length;
            return (
              <li key={stage.stageNumber}>
                <button
                  type="button"
                  className={styles.tocRow}
                  data-state={all ? 'done' : i === currentStage ? 'current' : 'todo'}
                  onClick={() => goStage(i)}
                >
                  <span className={styles.tocNo}>
                    <span className={styles.sr}>Chặng </span>
                    {stage.stageNumber}
                  </span>
                  <span className={styles.tocName}>{stage.subtitle}</span>
                  <span className={styles.dots} aria-hidden="true" />
                  <span className={styles.tocCount}>
                    {all ? '✓ ' : ''}
                    {doneHere > 0 && !all ? `${doneHere}/` : ''}
                    {stage.lessons.length} bài
                    {all && <span className={styles.sr}>, đã xong</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </>
    );
  };

  const low = spreads[flip?.low ?? at] ?? here;
  const high = spreads[flip?.high ?? at] ?? here;
  const last = spreads.length - 1;
  const stageHere = here.kind === 'stage' ? here.stageIdx : null;

  return (
    <div
      className={`${styles.book} ${turning ? styles.turning : ''} ${hinged ? styles.still : ''}`}
      data-cuon="hai-trang"
      role="group"
      aria-label={`Sách ${course.title}, đang mở`}
    >
      <div
        className={styles.case}
        style={{ '--anh-mo': `url(/tu-sach/mo-${course.slug}.webp)` } as CSSProperties}
        data-mo=""
        aria-hidden="true"
      />

      <section className={`${styles.page} ${styles.pageLeft}`} aria-label="Trang trái">
        <div className={bodyClass(low)}>{leftPage(low, low === here)}</div>
      </section>
      <section className={`${styles.page} ${styles.pageRight}`} aria-label="Trang phải">
        <div className={styles.pageBody}>{rightPage(high, high === here)}</div>
      </section>

      <div className={styles.foot} data-hien-sau="">
        <button type="button" className={styles.turn} disabled={at === 0} onClick={() => go(at - 1)}>
          <span aria-hidden="true">←</span> Trang trước
        </button>
        <span className={styles.folio}>{at * 2 + 1}</span>
        <span className={styles.folio}>{at * 2 + 2}</span>
        <button type="button" className={styles.turn} disabled={at === last} onClick={() => go(at + 1)}>
          Trang sau <span aria-hidden="true">→</span>
        </button>
      </div>

      {flip && (
        <div
          key={flip.id}
          className={`${styles.leaf} ${flip.back ? styles.leafBack : ''}`}
          inert
          aria-hidden="true"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setFlip(null);
          }}
        >
          <div className={`${styles.face} ${styles.pageRight}`}>
            <div className={styles.pageBody}>{rightPage(low)}</div>
          </div>
          <div className={`${styles.face} ${styles.faceBack} ${styles.pageLeft}`}>
            <div className={bodyClass(high)}>{leftPage(high, false)}</div>
          </div>
        </div>
      )}

      {turning && (
        <BookLid course={course} doneStages={doneStages}>
          <div className={`${styles.case} ${styles.caseLeft}`} style={{ '--anh-mo': `url(/tu-sach/mo-${course.slug}.webp)` } as CSSProperties} />
          <div className={`${styles.page} ${styles.lidPage}`}>
            <div className={bodyClass(here)}>{leftPage(here, false)}</div>
          </div>
        </BookLid>
      )}

      <nav className={styles.tabs} aria-label="Các chặng" data-hien-sau="">
        <button type="button" aria-current={stageHere === null ? 'page' : undefined} onClick={() => go(0)}>
          <span aria-hidden="true">≡</span>
          <span className={styles.sr}>Mục lục</span>
        </button>
        {course.stages.map((stage, i) => (
          <button
            key={stage.stageNumber}
            type="button"
            title={stage.subtitle}
            data-done={doneStages.includes(i) ? '' : undefined}
            aria-current={stageHere === i ? 'page' : undefined}
            onClick={() => goStage(i)}
          >
            <span className={styles.sr}>Chặng </span>
            {stage.stageNumber}
            <span className={styles.sr}>: {stage.subtitle}</span>
          </button>
        ))}
      </nav>

      <p className={styles.sr} aria-live="polite">
        {here.kind === 'intro' ? 'Mục lục' : `${course.stages[here.stageIdx].title}, trang ${here.part + 1}`}
      </p>
    </div>
  );
}

function IntroPage({
  course,
  currentLessonNo,
  directLessonHref,
  doneStages,
  headRef,
}: {
  course: BookshelfCourse;
  currentLessonNo: number | null;
  directLessonHref: string | null;
  doneStages: number[];
  headRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div className={styles.intro}>
      <div className={styles.introTop}>
        <div>
          <h2 ref={headRef} tabIndex={-1} className={styles.courseName}>
            {course.title}
          </h2>
          <p className={styles.lead}>{course.tagline}</p>
        </div>
        <CoverDrawing
          className={styles.introPlate}
          slug={course.slug}
          stageCount={course.stageCount}
          doneStages={doneStages}
        />
      </div>
      <h3 className={styles.smallHead}>Học xong bạn làm được</h3>
      <Outcomes course={course} />
      {directLessonHref && (
        <Link href={directLessonHref} className={styles.cta}>
          {currentLessonNo === null ? 'Vào bài 1' : `Học tiếp bài ${currentLessonNo}`}
        </Link>
      )}
      <p className={styles.meta}>
        {course.lessonCount} bài, {course.stageCount} chặng
        {course.durationLabel.startsWith('~') && `, ${course.durationLabel.replace('~', 'khoảng ')}`}
      </p>
    </div>
  );
}

export function Outcomes({ course }: { course: BookshelfCourse }) {
  return (
    <ul className={styles.outcomes}>
      {course.outcomes.map((o) => (
        <li key={o}>{o}</li>
      ))}
      {course.extras?.map((x) => (
        <li key={x.href}>
          <a href={x.href} className={styles.extra}>
            {x.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
