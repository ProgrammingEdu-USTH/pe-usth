import type {
  GameState,
  LessonDraft,
  LessonScreen,
  PlayGame,
  StudioLesson as Lesson,
} from '@/lib/studio-lesson';

import type { RunResult } from '../runner/types';
import type { ScreenVerdict } from './chrome';

export type LessonScreenProps = {
  lesson: Lesson;
  scr: LessonScreen;
  courseId: string;
  screens: LessonScreen[];
  metaLabel?: string;
  draft: LessonDraft;
  update: (changes: Partial<LessonDraft>) => void;
  clearChecked: () => void;
  checked: boolean;
  verdict: ScreenVerdict | null;

  game?: PlayGame;
  updateGame: (id: string, changes: Partial<GameState>) => void;
  flash: string;
  setFlash: (text: string) => void;
  held: string | null;
  onHold: (token: string | null) => void;
  gameRun?: RunResult;
  gradedRun?: RunResult;
  onRunGame: (grade: boolean) => void;
  onBreakCombo: () => void;

  running: boolean;
  runtimeStatus: string;
  result: RunResult | null;
  resultStale: boolean;
  ranCode: string | null;
  onRun: () => void;
  chayThu: (code: string, onDone: (data: RunResult) => void) => void;
  onStop: () => void;
  busy: boolean;
  setMessage: (text: string) => void;
  hint: {
    open: boolean;
    index: number;
    onUnlock: (index: number) => void;
    onClose: () => void;
  };
  procedure: { open: boolean; toggle: () => void };

  completed: boolean;
  xpGained: number | null;
  xpReward: number;
  onFinish: () => void;
  finishLabel: string;
  finishDisabled?: boolean;
};

export type ShellProps = Pick<LessonScreenProps, 'lesson' | 'scr' | 'metaLabel'>;
