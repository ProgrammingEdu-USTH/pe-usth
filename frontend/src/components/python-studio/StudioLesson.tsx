'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import LoiMoiDangNhap from '@/components/auth/LoiMoiDangNhap';
import LessonChrome from '@/components/lesson-chrome/LessonChrome';
import ShellB from '@/components/lesson-chrome/ShellB';
import c from './studio-chrome.module.css';
import AdminAnswerKey from './AdminAnswerKey';
import LessonOverlays, { LessonMessage } from './LessonOverlays';
import { answerKeyFor } from './answer-key';
import { primaryCta, secondaryCta, type Action, type Cta } from './cta';
import { useLessonRun } from './useCodeRunner';
import { useLessonData } from './useLessonData';
import { useLessonDraft } from './useLessonDraft';
import { useLessonProgress } from './useLessonProgress';
import LessonScreenView from './screens';
import { ICON } from './screens/chrome';
import { datBoiCanhBai, dayNgay, ghiSuKien } from '@/lib/learning-events';
import { lessonFeedbackHref } from '@/lib/feedback-link';
import { ketQuaLaCu } from '@/lib/run-freshness';
import { isStaticCourse, STATIC_COURSES } from '@/lib/static-courses';
import { datLaiCauOn, layCauOn, themCauSai, xoaCauOn, type CauOn } from '@/lib/spaced-review';

import ConsentBanner from './ConsentBanner';
import ConsentLine from './ConsentLine';
import OnGianCach from './OnGianCach';
import {
  buildScreens,
  EMPTY_SCORE,
  firstUnfinished,
  gameOf,
  isRunnableGame,
  markDoneOnNext,
  gioiHanXemLai,
  maxReachedStep,
  nhomMan,
  optionDetail,
  optionText,
  quizPercent,
  screenVerdict,
  type LessonScreen,
} from '@/lib/studio-lesson';

const maBaiCua = (title: string | undefined, lessonNo: number) =>
  (title?.split('·')[0] ?? '').trim() || `bài ${lessonNo}`;

export default function StudioLesson({
  courseId,
  lessonNo,
  courseName = 'Python',
}: {
  courseId: string;
  lessonNo: number;
  courseName?: string;
}) {
  const local = isStaticCourse(courseId);
  const book = isStaticCourse(courseId)
    ? STATIC_COURSES[courseId].slug
    : courseId === 'python_advanced'
      ? 'python'
      : null;
  const draftState = useLessonDraft({ courseId, lessonNo });
  const data = useLessonData({ courseId, lessonNo, onDraftReady: draftState.restore });
  const {
    lesson,
    meta,
    user,
    streak,
    totalLessons,
    enrolled,
    completed,
    loading,
    loadError,
    gate: khoaKhach,
    hocThu,
    empty,
    busy,
    message,
    setMessage,
    xpGained,
    awards,
    setAwards,
    enroll,
    consent,
    decideConsent,
    consentBox,
    toggleConsentBox,
  } = data;
  const load = data.reload;
  const d = draftState.draft;
  const update = draftState.update;
  const saveStatus = draftState.saveStatus;
  const nhapHong = saveStatus.startsWith('Không');
  const [daDocNhapHong, setDaDocNhapHong] = useState(false);

  const screens = useMemo(() => (lesson ? buildScreens(lesson) : []), [lesson]);

  const [choLau, setChoLau] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const hen = setTimeout(() => setChoLau(true), 6000);
    return () => {
      clearTimeout(hen);
      setChoLau(false);
    };
  }, [loading]);
  const scr: LessonScreen | undefined = screens[d.step - 1];

  const [cauOn, setCauOn] = useState<CauOn | null | undefined>(null);
  useEffect(() => {
    const hen = setTimeout(() => setCauOn(layCauOn(courseId, lessonNo) ?? undefined), 0);
    return () => clearTimeout(hen);
  }, [courseId, lessonNo]);

  const trangThaiRef = useRef<{ screenKey?: string; completed: boolean; step: number }>({
    completed: false,
    step: 1,
  });
  useEffect(() => {
    trangThaiRef.current = { screenKey: scr?.key, completed, step: d.step };
  });

  const khoaMan = scr?.key;
  const loaiMan = scr?.kind;
  const buocMan = d.step;
  useEffect(() => {
    if (!khoaMan) return;
    ghiSuKien('X-Screen.View', { screenKey: khoaMan, payload: { step: buocMan, kind: loaiMan } });
  }, [khoaMan, loaiMan, buocMan, lessonNo]);

  useEffect(() => {
    if (loading || !lesson) return;
    const nhip = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const t = trangThaiRef.current;
      ghiSuKien('X-Lesson.Heartbeat', {
        screenKey: t.screenKey,
        payload: { step: t.step, completed: t.completed },
      });
    }, 30_000);

    const boDo = (vi_sao: 'hidden' | 'unmount') => {
      const t = trangThaiRef.current;
      if (t.completed) return;
      ghiSuKien('X-Lesson.Abandon', {
        screenKey: t.screenKey,
        payload: { step: t.step, totalSteps: screens.length, reason: vi_sao },
      });
    };
    const khiAn = () => {
      if (document.visibilityState === 'hidden') boDo('hidden');
    };
    document.addEventListener('visibilitychange', khiAn);

    return () => {
      clearInterval(nhip);
      document.removeEventListener('visibilitychange', khiAn);
      boDo('unmount');
      datBoiCanhBai(null);
      dayNgay();
    };
  }, [loading, lesson, screens.length]);
  const play = lesson?.play;
  const boss = Boolean(play?.boss);
  const game = lesson ? gameOf(lesson, scr) : undefined;
  const score = d.score ?? EMPTY_SCORE;

  const progress = useLessonProgress({
    screens,
    draft: d,
    setDraft: draftState.setDraft,
    update,
    scored: Boolean(play),
    clearMessage: () => setMessage(''),
  });
  const {
    checkedKey,
    setCheckedKey,
    runVerdicts,
    setRunVerdicts,
    gameRuns,
    setGameRuns,
    pop,
    setPop,
    celebrate,
    setCelebrate,
    flash,
    setFlash,
    held,
    setHeld,
    hintOpen,
    setHintOpen,
    hintIndex,
    setHintIndex,
    procedureOpen,
    setProcedureOpen,
    answerOpen,
    setAnswerOpen,
    markDone,
    updateGame,
    goTo,
    award,
  } = progress;

  const lessonRun = useLessonRun({
    lesson,
    waitForContent: local,
    screens,
    draft: d,
    busy,
    scored: Boolean(play),
    update,
    markDone,
    goTo,
    award,
    setCheckedKey,
    setRunVerdicts,
    setGameRuns,
    setMessage,
    setCelebrate,
    saveCompletion: () => data.complete(diemBai()),
  });
  const { running, runtimeStatus, result, run, runGame, chayThu } = lessonRun;
  const cancelRun = lessonRun.cancel;
  const resultStale = ketQuaLaCu({
    daChay: lessonRun.ranCode,
    dangGo: d.code,
    coKetQua: result !== null,
  });
  function diemBai(): number {
    return quizPercent(screens, d, boss);
  }
  const complete = () => data.complete(diemBai());

  const checked = Boolean(scr && checkedKey === scr.key);
  const verdict =
    lesson && scr && checked
      ? isRunnableGame(game)
        ? (runVerdicts[scr.key] ?? null)
        : screenVerdict(lesson, scr, d)
      : null;
  const hints = lesson?.step_4?.hints ?? [];
  const gate = Boolean(lesson?.step_4?.gate);

  const hasNextLesson = totalLessons > 0 && lessonNo < totalLessons;

  function primary(): Cta {
    return primaryCta({
      lesson,
      scr,
      screens,
      draft: d,
      game,
      checked,
      verdict,
      completed,
      hasNextLesson,
      lessonNo,
      running,
      busy,
      result,
    });
  }

  function doAction(action: Action) {
    if (action === 'leave') return leave();
    if (action === 'nextLesson')
      return window.location.assign(`/lesson/${courseId}?lesson=${lessonNo}`);
    if (action === 'toSandbox')
      return goTo(screens.findIndex((x) => x.kind === 'sandbox') + 1);
    if (action === 'toBlocked') {
      const missing = firstUnfinished(screens, d);
      if (missing) goTo(screens.indexOf(missing) + 1);
      return;
    }
    if (action === 'complete') return void complete().then(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    if (action === 'submit') return run(true);
    if (action === 'check') {
      if (!scr || !lesson) return;
      setFlash('');
      if (game && isRunnableGame(game)) return runGame(scr.key, game, true);
      setCheckedKey(scr.key);
      const v = screenVerdict(lesson, scr, d);
      if (v) {
        const misses = game?.type === 'match' ? (d.games?.[game.id]?.misses ?? 0) : 0;
        award(scr.key, v.correct, v.correct && !misses);
        const mcq = scr.kind === 'mcq' ? lesson.step_2?.mcq?.[scr.index ?? 0] : null;
        if (mcq && !v.correct && d.score?.firstTry?.[scr.key] === undefined)
          themCauSai(courseId, {
            maBai: maBaiCua(lesson.title, lessonNo),
            lessonNo,
            key: scr.key,
            question: mcq.question,
            options: mcq.options.map((o, i) => ({
              text: optionText(o),
              detail: optionDetail(o),
              correct: typeof o === 'string' ? mcq.correct === i : Boolean(o.correct),
            })),
          });
      }
      if (v?.correct) markDone(scr.key);
      if (v && (scr.kind === 'mcq' || scr.kind === 'predict')) {
        ghiSuKien('X-Quiz.Answer', {
          screenKey: scr.key,
          payload: {
            screenKind: scr.kind,
            index: scr.index ?? 0,
            picked: scr.kind === 'mcq' ? (d.mcq[scr.index ?? 0] ?? '') : d.predict,
            correct: v.correct,
            firstTry: d.score?.firstTry?.[scr.key] === undefined,
            assisted: Boolean(d.assisted),
          },
        });
      }
      return;
    }
    if (action === 'retry') return setCheckedKey('');
    if (scr && markDoneOnNext(scr, verdict)) markDone(scr.key);
    goTo(d.step + 1);
  }

  function leave() {
    window.location.assign(
      book
        ? `/bookshelf/${book}?lesson=${lessonNo - 1}`
        : '/bookshelf',
    );
  }

  const cta = primary();
  const phu = secondaryCta({
    lesson,
    scr,
    screens,
    draft: d,
    game,
    checked,
    verdict,
    completed,
    hasNextLesson,
    lessonNo,
    running,
    busy,
    result,
  });
  const adminKey = user?.role === 'admin' ? answerKeyFor({ lesson, scr, game, draft: d }) : null;
  const reached = maxReachedStep(screens, d);
  function frame(children: React.ReactNode, over?: Partial<React.ComponentProps<typeof LessonChrome>>) {
    return (
      <LessonChrome
        khoa={book ?? undefined}
        step={Math.min(d.step, Math.max(1, screens.length || 1))}
        totalSteps={Math.max(1, screens.length || 1)}
        streak={local ? undefined : streak}
        points={play ? score.points : undefined}
        courseLabel={
          (boss ? '⚔️ BOSS · ' : '') +
          (lesson?.step_1?.brief?.title || meta?.title
            ? `${courseName} · ` + (lesson?.step_1?.brief?.title || meta?.title)
            : `${courseName} Studio`)
        }
        saveLabel={khoaKhach || hocThu ? 'Học thử, không lưu' : nhapHong ? 'Chưa lưu được' : '✓ Tiến độ tự lưu'}
        onClose={leave}
        gopY={lesson ? lessonFeedbackHref(`${courseId} ${maBaiCua(lesson.title, lessonNo)}`) : null}
        primaryLabel={cta.label}
        primaryTone={cta.tone}
        primaryDisabled={cta.disabled}
        primaryBusy={cta.busy}
        onPrimaryClick={() => doAction(cta.action)}
        onBack={() => goTo(d.step - 1)}
        onSeek={screens.length > 1 ? goTo : undefined}
        seekMax={gioiHanXemLai(screens.length, d.step, reached, completed)}
        doneSteps={screens.map((x) => completed || Boolean(d.done[x.key]))}
        mocPhan={nhomMan(screens).map((g) => g.tu)}
        wide={scr?.kind === 'theory' || scr?.kind === 'read'}
        secondaryLabel={
          phu
            ? phu.label
            : hints.length && scr?.kind === 'sandbox' && !boss
              ? hintOpen
                ? '💡 Ẩn gợi ý'
                : gate && !d.assisted
                  ? '💡 Gợi ý (tính là có hỗ trợ)'
                  : '💡 Gợi ý'
              : undefined
        }
        onSecondaryClick={() => {
          if (phu) return doAction(phu.action);
          if (!hintOpen && !d.assisted) update({ assisted: true });
          if (!hintOpen) {
            ghiSuKien('Resource.View', {
              screenKey: scr?.key,
              payload: { resource: 'hint', level: hintIndex, gate, boss },
            });
          }
          setHintOpen((o) => !o);
        }}
        {...over}
        notice={
          consentBox ? (
            <ConsentBanner
              onDecide={decideConsent}
              version={consent?.version ?? ''}
              focus={consentBox === 'opened'}
              onClose={toggleConsentBox}
            />
          ) : null
        }
        pageFoot={
          consent?.version && consentBox !== 'asked' ? (
            <ConsentLine granted={consent.granted} open={consentBox === 'opened'} onToggle={toggleConsentBox} />
          ) : null
        }
        message={
          <LessonMessage
            text={message || (nhapHong && !daDocNhapHong && !consentBox ? `${saveStatus}: tải lại trang là mất phần đang làm.` : '')}
            onDismiss={() => (message ? setMessage('') : setDaDocNhapHong(true))}
          />
        }
      >
        {d.step === 1 && cauOn ? (
          <OnGianCach
            cau={cauOn}
            onXong={(dung) => {
              ghiSuKien('X-Review.Answer', {
                screenKey: scr?.key,
                payload: { fromKey: cauOn.key, fromLesson: cauOn.lessonNo, correct: dung, miss: cauOn.lan ?? 0 },
              });
              if (dung) xoaCauOn(courseId, cauOn.key);
              else datLaiCauOn(courseId, cauOn.key);
              setCauOn(undefined);
            }}
          />
        ) : null}
        {children}
        <LessonOverlays
          pop={pop}
          onPopEnd={() => setPop(null)}
          celebrate={celebrate}
          onCelebrateEnd={() => setCelebrate(0)}
          awards={awards}
          onDismissAwards={() => setAwards([])}
        />
      </LessonChrome>
    );
  }

  const info = (title: string, body: React.ReactNode, eyebrow = 'Python Studio') => (
    <ShellB eyebrowIcon={ICON.book} eyebrowLabel={eyebrow} title={title} description={body} centered />
  );

  if (loading)
    return frame(info('Đang tải bài học…', choLau && !local
      ? 'Máy chủ đang khởi động lại sau một lúc không có ai học — lần đầu trong '
        + 'ngày có thể mất khoảng nửa phút. Tiến độ của bạn vẫn còn, không cần '
        + 'tải lại trang.'
      : local
        ? 'Chờ một chút, nội dung đang được tải về.'
        : 'Chờ một chút, nội dung đang được lấy từ máy chủ.'), {
      primaryLabel: 'Đang tải…',
      primaryDisabled: true,
      primaryBusy: true,
      onPrimaryClick: () => undefined,
      onSeek: undefined,
      onBack: undefined,
    });

  if (loadError)
    return frame(info('Chưa kết nối được bài học', loadError), {
      primaryLabel: 'Thử lại',
      onPrimaryClick: () => void load(),
      onSeek: undefined,
      onBack: undefined,
    });

  if (khoaKhach)
    return frame(<LoiMoiDangNhap tinhNang={khoaKhach} />, {
      primaryLabel: 'Về khoá học →',
      onPrimaryClick: leave,
      onSeek: undefined,
      onBack: undefined,
    });

  if (!enrolled && user?.role !== 'admin')
    return frame(
      info(
        meta?.title || `Bài học ${courseName}`,
        'Đăng ký khóa học miễn phí để mở bài học và lưu tiến độ.',
      ),
      {
        primaryLabel: busy ? 'Đang đăng ký…' : `Đăng ký khóa ${courseName} & bắt đầu`,
        primaryDisabled: busy,
        primaryBusy: busy,
        onPrimaryClick: () => void enroll(),
        onSeek: undefined,
        onBack: undefined,
      },
    );

  if (empty)
    return frame(
      info(
        meta?.title || `Bài ${lessonNo}`,
        local
          ? `Khoá ${courseName} không có bài số ${lessonNo}.`
          : 'Bài học này chưa có nội dung Studio. Quản trị viên có thể nhập nội dung từ file PDF hoặc Markdown trong trang quản trị.',
        local ? 'Không tìm thấy bài' : 'Đang biên soạn',
      ),
      { primaryLabel: 'Về khóa học →', onPrimaryClick: leave, onSeek: undefined, onBack: undefined },
    );

  return frame(
    <>
      {hocThu && (
        <div className={c.note} role="status" data-hoc-thu="">
          <strong>Bạn đang học thử.</strong> Tiến độ và bài làm không được lưu; tải lại trang là làm lại từ đầu.
          Đăng nhập để lưu tiến độ và mở toàn bộ khoá.
        </div>
      )}
      {user?.role === 'admin' && !enrolled && (
        <div className={c.note} role="status">
          <strong>Chế độ xem trước của quản trị viên.</strong> Bạn chưa ghi danh khoá này nên
          tiến độ và XP sẽ không được lưu.
        </div>
      )}
      {completed && scr?.kind !== 'recap' && (
        <div className={`${c.note} ${c.noteOk}`} role="status">
          ✓ Bài này đã hoàn thành{hocThu ? '' : local ? ' và được lưu trên máy này' : ' và được lưu trên hệ thống'}. Bạn có thể
          luyện tập lại.
        </div>
      )}
      {lesson && scr && (
        <LessonScreenView
          lesson={lesson}
          scr={scr}
          screens={screens}
          courseId={courseId}
          metaLabel={meta?.title}
          draft={d}
          update={update}
          clearChecked={() => setCheckedKey('')}
          checked={checked}
          verdict={checked ? verdict : null}
          game={game}
          updateGame={updateGame}
          flash={flash}
          setFlash={setFlash}
          held={held}
          onHold={setHeld}
          gameRun={scr ? gameRuns[scr.key] : undefined}
          gradedRun={scr ? runVerdicts[scr.key]?.result : undefined}
          onRunGame={(grade) => {
            if (game) runGame(scr.key, game, grade);
          }}
          onBreakCombo={() => {
            if (play) update({ score: { ...score, combo: 0 } });
          }}
          running={running}
          runtimeStatus={runtimeStatus}
          result={result}
          resultStale={resultStale}
          onRun={() => run(false)}
          chayThu={chayThu}
          onStop={cancelRun}
          busy={busy}
          setMessage={setMessage}
          hint={{
            open: hintOpen,
            index: hintIndex,
            onUnlock: setHintIndex,
            onClose: () => setHintOpen(false),
          }}
          procedure={{ open: procedureOpen, toggle: () => setProcedureOpen((o) => !o) }}
          completed={completed}
          xpGained={xpGained}
          xpReward={meta?.xpReward ?? 0}
          onFinish={() => doAction(primary().action)}
          finishLabel={primary().label}
          finishDisabled={primary().disabled}
        />
      )}
      {adminKey && (
        <AdminAnswerKey
          answerKey={adminKey}
          open={answerOpen}
          onToggle={() => setAnswerOpen((o) => !o)}
          onFill={() => {
            setCheckedKey('');
            setHeld(null);
            if (adminKey.fill) update(adminKey.fill);
          }}
        />
      )}
    </>,
  );
}
