import { useCallback, useEffect, useState } from 'react';

export type SlipStep = 0 | 1 | 2 | 3;

const LASTS: Record<1 | 2, number> = { 1: 1300, 2: 1450 };

export function useSlipPlay() {
  const [play, setPlay] = useState<{ stageIdx: number; step: SlipStep }>({ stageIdx: -1, step: 0 });

  useEffect(() => {
    if (play.step !== 1 && play.step !== 2) return;
    const next = (play.step + 1) as SlipStep;
    const timer = setTimeout(() => setPlay((p) => (p === play ? { ...p, step: next } : p)), LASTS[play.step]);
    return () => clearTimeout(timer);
  }, [play]);

  const stepOf = (stageIdx: number): SlipStep => (play.stageIdx === stageIdx ? play.step : 0);

  const press = useCallback((stageIdx: number) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setPlay((p) => {
      const step = p.stageIdx === stageIdx ? p.step : 0;
      if (step === 0) return { stageIdx, step: still ? 3 : 1 };
      return { stageIdx, step: step === 3 ? 0 : 3 };
    });
  }, []);

  return { stepOf, press };
}
