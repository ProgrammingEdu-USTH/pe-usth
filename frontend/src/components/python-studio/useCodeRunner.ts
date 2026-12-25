'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ghiBamDung, ghiLuotChay } from '@/lib/learning-events';
import { phimCua } from '@/lib/phim';
import {
  firstUnfinished,
  manChanNopBai,
  parsonsCode,
  type LessonDraft,
  type LessonScreen,
  type PlayGame,
  type StudioLesson as Lesson,
  type StudioPackage,
} from '@/lib/studio-lesson';

import { PyodideRunner } from './runner/pyodide-runner';
import { shouldPrewarm } from './prewarm-gate';
import type { RunRequest, RunResult, Runner, TestResult } from './runner/types';
import type { RunVerdict } from './useLessonProgress';

export type CodeRunner = {
  running: boolean;
  runtimeStatus: string;
  run: (request: RunRequest) => Promise<RunResult | null>;
  cancel: () => void;
};

export function useCodeRunner({
  enabled,
  packages,
}: {
  enabled: boolean;
  packages?: StudioPackage[];
}): CodeRunner {
  const [running, setRunning] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState('');
  const runnerRef = useRef<Runner | null>(null);
  const aliveRef = useRef(true);
  const grab = useCallback(() => (runnerRef.current ??= new PyodideRunner()), []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      runnerRef.current?.dispose();
      runnerRef.current = null;
    };
  }, []);

  const packageKey = (packages ?? []).join(',');
  useEffect(() => {
    if (!enabled) return;
    const list = packageKey ? (packageKey.split(',') as StudioPackage[]) : [];
    const warm = setTimeout(() => grab().prewarm(list), 0);
    return () => clearTimeout(warm);
  }, [enabled, grab, packageKey]);

  const run = useCallback(
    async (request: RunRequest) => {
      setRunning(true);
      const result = await grab().run(request, (status) => {
        if (aliveRef.current) setRuntimeStatus(status);
      });
      if (aliveRef.current) setRunning(false);
      return result;
    },
    [grab],
  );

  const cancel = useCallback(() => {
    runnerRef.current?.cancel();
    setRunning(false);
    setRuntimeStatus('');
  }, []);

  return { running, runtimeStatus, run, cancel };
}

export function useLessonRun({
  lesson,
  screens,
  draft,
  busy,
  scored,
  update,
  markDone,
  goTo,
  award,
  setCheckedKey,
  setRunVerdicts,
  setGameRuns,
  setMessage,
  setCelebrate,
  saveCompletion,
  waitForContent = false,
}: {
  waitForContent?: boolean;
  lesson: Lesson | null;
  screens: LessonScreen[];
  draft: LessonDraft;
  busy: boolean;
  scored: boolean;
  update: (changes: Partial<LessonDraft>) => void;
  markDone: (key: string) => void;
  goTo: (step: number) => void;
  award: (key: string, correct: boolean, clean?: boolean) => void;
  setCheckedKey: (key: string) => void;
  setRunVerdicts: React.Dispatch<React.SetStateAction<Record<string, RunVerdict>>>;
  setGameRuns: React.Dispatch<React.SetStateAction<Record<string, RunResult>>>;
  setMessage: (text: string) => void;
  setCelebrate: React.Dispatch<React.SetStateAction<number>>;
  saveCompletion: () => Promise<void> | void;
}) {
  const [result, setResult] = useState<RunResult | null>(null);
  const [ranCode, setRanCode] = useState<string | null>(null);
  const runner = useCodeRunner({
    enabled: shouldPrewarm(lesson, waitForContent),
    packages: lesson?.step_4?.packages,
  });
  const { running, runtimeStatus } = runner;

  function execute(
    code: string,
    onDone: (data: RunResult) => void,
    ghi?: { submit: boolean; screenKey?: string },
  ) {
    const four = lesson?.step_4;
    if (!four) return;
    setMessage('');
    void runner
      .run({
        code,
        tests: four.tests ?? [],
        forbid: four.forbid ?? [],
        files: four.files ?? [],
        dataFiles: four.dataFiles ?? [],
        stdin: [],
        packages: four.packages ?? [],
        contract: four.contract,
      })
      .then((data) => {
        if (ghi) {
          if (!data) ghiBamDung(ghi.screenKey);
          else
            ghiLuotChay(
              {
                submit: ghi.submit,
                code,
                tests: data.tests ?? [],
                total: four.tests?.length ?? 0,
                error: data.error,
                machineMs: data.duration,
              },
              ghi.screenKey,
            );
        }
        if (data) onDone(data);
      });
  }

  function chayThu(code: string, onDone: (data: RunResult) => void) {
    const four = lesson?.step_4;
    setMessage('');
    void runner
      .run({
        code,
        tests: [],
        forbid: four?.forbid ?? [],
        files: four?.files ?? [],
        dataFiles: four?.dataFiles ?? [],
        stdin: [],
        packages: four?.packages ?? [],
      })
      .then((data) => {
        if (data) onDone(data);
      });
  }

  function passedAll(data: RunResult): boolean {
    const total = lesson?.step_4?.tests?.length ?? 0;
    return (
      !data.error &&
      total > 0 &&
      data.tests.length === total &&
      data.tests.every((t: TestResult) => t.passed)
    );
  }

  function run(submit: boolean) {
    if (running || busy) return;
    if (!lesson?.step_4) return;
    const sandboxAt = screens.findIndex((x) => x.kind === 'sandbox');
    const chan = submit ? manChanNopBai(screens, draft) : 0;
    if (chan) {
      setMessage(`Màn ${chan} chưa làm xong. Quay lại màn đó rồi nộp bài.`);
      return;
    }
    setResult(null);
    if (submit && !draft.submitted) update({ submitted: true });
    const sandboxKey = screens[sandboxAt < 0 ? 0 : sandboxAt]?.key;
    const maDaGui = draft.code;
    execute(maDaGui, (data) => {
      setResult(data);
      setRanCode(maDaGui);
      if (submit && passedAll(data)) {
        markDone('s4-sandbox');
        if (scored) setCelebrate((n) => n + 1);
        if (phimCua(lesson) && firstUnfinished(screens, draft)) return;
        void saveCompletion();
        const recapAt = screens.findIndex((x) => x.kind === 'recap');
        if (recapAt >= 0) goTo(recapAt + 1);
      }
    }, { submit, screenKey: sandboxKey });
  }

  function gameCode(g: PlayGame): string {
    const st = draft.games?.[g.id] ?? {};
    if (g.type === 'parsons') return parsonsCode(g, st.picked ?? []);
    if (g.type === 'debug') return st.code ?? g.code;
    return '';
  }

  function runGame(key: string, g: PlayGame, grade: boolean) {
    if (running || busy) return;
    setGameRuns((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    execute(gameCode(g), (data) => {
      setGameRuns((prev) => ({ ...prev, [key]: data }));
      if (!grade) return;
      const correct = passedAll(data);
      const failed = data.tests.filter((t) => !t.passed);
      setRunVerdicts((prev) => ({
        ...prev,
        [key]: {
          correct,
          result: data,
          explain: correct
            ? `Chương trình chạy đúng — đạt cả ${data.tests.length} ca kiểm thử.`
            : data.error
              ? `Python báo lỗi khi chạy: ${data.error.trim().split('\n').slice(-1)[0]}`
              : `Trượt ${failed.length}/${data.tests.length} ca: ${failed
                  .slice(0, 2)
                  .map((t) => t.name)
                  .join('; ')}.`,
        },
      }));
      setCheckedKey(key);
      award(key, correct);
      if (correct) {
        markDone(key);
        setCelebrate((n) => n + 1);
      }
    });
  }

  return {
    running,
    runtimeStatus,
    result,
    ranCode,
    run,
    runGame,
    chayThu,
    cancel: runner.cancel,
  };
}
