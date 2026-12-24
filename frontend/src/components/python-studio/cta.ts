import {
  firstUnfinished,
  gameAnswered,
  isChoiceScreen,
  isGraded,
  isRunnableGame,
  type LessonDraft,
  type LessonScreen,
  type PlayGame,
  type StudioLesson as Lesson,
} from '@/lib/studio-lesson';

import { phimCua } from '@/lib/phim';

import type { RunResult } from './runner/types';
import { eyebrowOf, type ScreenVerdict } from './screens/chrome';

export type Action =
  | 'leave'
  | 'nextLesson'
  | 'toSandbox'
  | 'toBlocked'
  | 'complete'
  | 'submit'
  | 'check'
  | 'retry'
  | 'canhSau'
  | 'next';

export type Cta = {
  label: string;
  tone: 'accent' | 'ok' | 'err';
  disabled?: boolean;
  busy?: boolean;
  action: Action;
};

export type CtaContext = {
  lesson: Lesson | null;
  scr?: LessonScreen;
  screens: LessonScreen[];
  draft: LessonDraft;
  game?: PlayGame;
  checked: boolean;
  verdict: ScreenVerdict | null;
  completed: boolean;
  hasNextLesson: boolean;
  lessonNo: number;
  running: boolean;
  busy: boolean;
  result: RunResult | null;
};

export function isAnswered({ lesson, scr, draft, game }: CtaContext): boolean {
  if (!scr || !lesson) return false;
  if (scr.kind === 'predict') return Boolean(draft.predict);
  if (scr.kind === 'mcq') return draft.mcq[scr.index ?? 0] !== undefined;
  if (scr.kind === 'classify')
    return (lesson.step_2?.classify?.tokens ?? []).every((t) => draft.bins[t.label]);
  if (scr.kind === 'selfExplain') return draft.explanation.trim().length > 0;
  if (scr.kind === 'scaffold')
    return (lesson.step_3?.scaffold?.slots ?? []).every((slot) => draft.slots[slot.n]);
  if (scr.kind === 'counter') return Boolean(draft.counter);
  if (scr.kind === 'game') return game ? gameAnswered(lesson, game, draft) : false;
  return true;
}

export function primaryCta(ctx: CtaContext): Cta {
  const { scr, screens, draft, game, checked, verdict, completed, busy, running, result } = ctx;
  const tests = ctx.lesson?.step_4?.tests ?? [];

  if (!scr) return { label: 'Về khóa học', tone: 'accent', action: 'leave' };

  if (scr.kind === 'phim') {
    const canh = phimCua(ctx.lesson)?.canh ?? [];
    const at = draft.phim?.canh ?? 0;
    if (canh[at]?.hoi)
      return { label: 'Bạn đoán xem', tone: 'accent', disabled: true, action: 'canhSau' };
    return at < canh.length - 1
      ? { label: 'Xem tiếp →', tone: 'accent', action: 'canhSau' }
      : { label: 'Viết lại dòng đó →', tone: 'accent', action: 'next' };
  }

  if (scr.kind === 'recap') {
    if (completed)
      return ctx.hasNextLesson
        ? { label: `Bài ${ctx.lessonNo + 1} →`, tone: 'ok', action: 'nextLesson' }
        : { label: 'Về khóa học →', tone: 'ok', action: 'leave' };
    const missing = firstUnfinished(screens, draft);
    if (missing)
      return {
        label: `Còn phải làm: ${eyebrowOf(missing).label}`,
        tone: 'err',
        action: 'toBlocked',
      };
    const baiTap = tests.length ? screens.find((x) => x.kind === 'sandbox') : undefined;
    if (baiTap && !draft.done[baiTap.key])
      return {
        label: screens.indexOf(baiTap) === screens.length - 2 ? 'Nộp bài ở màn trước' : 'Quay lại viết mã',
        tone: 'accent',
        action: 'toSandbox',
      };
    if (baiTap)
      return {
        label: busy ? 'Đang lưu…' : 'Lưu lại kết quả',
        tone: 'accent',
        disabled: busy,
        busy,
        action: 'complete',
      };
    return {
      label: busy ? 'Đang lưu…' : 'Đánh dấu đã hoàn thành\u00a0✓',
      tone: 'accent',
      disabled: busy,
      action: 'complete',
    };
  }

  if (scr.kind === 'sandbox') {
    if (!tests.length) return { label: 'Xong — tiếp tục →', tone: 'accent', action: 'next' };
    if (draft.done[scr.key]) return { label: 'Tiếp tục →', tone: 'ok', action: 'next' };
    return {
      label: running ? 'Đang chấm…' : 'Nộp & Chấm điểm',
      tone: result && result.tests.some((t) => !t.passed) ? 'err' : 'accent',
      disabled: running || busy,
      busy: running || busy,
      action: 'submit',
    };
  }

  if (isGraded(scr.kind)) {
    if (isRunnableGame(game) && running)
      return { label: 'Đang chạy code…', tone: 'accent', disabled: true, busy: true, action: 'check' };
    if (!checked)
      return {
        label: isRunnableGame(game) ? '▶ Chạy & kiểm tra' : 'Kiểm tra',
        tone: 'accent',
        disabled: !isAnswered(ctx),
        action: 'check',
      };
    if (verdict && !verdict.correct) {
      if (isChoiceScreen(scr.kind))
        return { label: 'Đã xem đáp án →', tone: 'err', action: 'next' };
      return { label: 'Thử lại', tone: 'err', action: 'retry' };
    }
    return { label: 'Tiếp tục →', tone: 'ok', action: 'next' };
  }

  return { label: 'Tiếp tục →', tone: 'accent', action: 'next' };
}

export function secondaryCta(ctx: CtaContext): { label: string; action: Action } | null {
  const { scr, checked, verdict } = ctx;
  if (scr?.kind === 'phim' && (ctx.draft.phim?.canh ?? 0) < (phimCua(ctx.lesson)?.canh.length ?? 0) - 1)
    return { label: 'Bỏ qua phim', action: 'next' };
  if (!scr || !checked || !verdict || verdict.correct) return null;
  if (!isChoiceScreen(scr.kind)) return null;
  return { label: 'Chọn lại', action: 'retry' };
}
