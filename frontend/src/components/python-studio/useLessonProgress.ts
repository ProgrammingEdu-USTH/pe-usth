'use client';

import { useCallback, useState } from 'react';

import {
  EMPTY_SCORE,
  scoreCheck,
  type GameState,
  type LessonDraft,
  type LessonScreen,
} from '@/lib/studio-lesson';

import type { RunResult } from './runner/types';

export type RunVerdict = { correct: boolean; explain: string; result: RunResult };

export function useLessonProgress({
  screens,
  draft,
  setDraft,
  update,
  scored,
  clearMessage,
}: {
  screens: LessonScreen[];
  draft: LessonDraft;
  setDraft: React.Dispatch<React.SetStateAction<LessonDraft>>;
  update: (changes: Partial<LessonDraft>) => void;
  scored: boolean;
  clearMessage: () => void;
}) {
  const [checkedKey, setCheckedKey] = useState('');
  const [runVerdicts, setRunVerdicts] = useState<Record<string, RunVerdict>>({});
  const [gameRuns, setGameRuns] = useState<Record<string, RunResult>>({});
  const [pop, setPop] = useState<{ id: number; text: string } | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const [flash, setFlash] = useState('');
  const [held, setHeld] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [procedureOpen, setProcedureOpen] = useState(false);
  const [answerOpen, setAnswerOpen] = useState(false);

  const clearChecked = useCallback(() => setCheckedKey(''), []);

  const markDone = useCallback(
    (key: string) => setDraft((prev) => ({ ...prev, done: { ...prev.done, [key]: true } })),
    [setDraft],
  );

  const updateGame = useCallback(
    (id: string, changes: Partial<GameState>) => {
      setCheckedKey('');
      setDraft((prev) => ({
        ...prev,
        games: { ...prev.games, [id]: { ...(prev.games?.[id] ?? {}), ...changes } },
      }));
    },
    [setDraft],
  );

  const goTo = useCallback(
    (step: number) => {
      setCheckedKey('');
      setHintOpen(false);
      clearMessage();
      setDraft((prev) => ({ ...prev, step: Math.min(screens.length, Math.max(1, step)) }));
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [clearMessage, screens.length, setDraft],
  );

  const award = useCallback(
    (key: string, correct: boolean, clean = correct) => {
      let s = draft.score ?? EMPTY_SCORE;
      if (correct && !clean) s = scoreCheck(s, key, false).score;
      const r = scoreCheck(s, key, correct);
      update({ score: r.score });
      if (scored && r.gained > 0)
        setPop((prev) => ({
          id: (prev?.id ?? 0) + 1,
          text: `+${r.gained} điểm${r.score.combo >= 3 ? ` · Combo x${r.score.combo} 🔥` : ''}`,
        }));
    },
    [draft.score, scored, update],
  );

  return {
    checkedKey,
    setCheckedKey,
    clearChecked,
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
  };
}
