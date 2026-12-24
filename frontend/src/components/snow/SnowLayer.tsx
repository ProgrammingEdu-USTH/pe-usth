'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { startSnow, type SnowOptions } from '@/lib/snow/engine';
import { snowTired } from '@/lib/snow/state';
import { whileTyping } from '@/lib/snow/typing';

import './snow.css';
import { useSnow } from './use-snow';

type Props = Pick<SnowOptions, 'amount' | 'size'> & {
  tone?: SnowOptions['tone'] | 'trang';
  above?: boolean;
  from?: number;
  avoid?: string;
};

const onResize = (tell: () => void) => {
  window.addEventListener('resize', tell);
  return () => window.removeEventListener('resize', tell);
};
const onPageTone = (tell: () => void) => {
  const watch = new MutationObserver(tell);
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return () => watch.disconnect();
};

export default function SnowLayer({ tone, amount, size, above, from = 0, avoid }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const melt = useRef<(() => void) | null>(null);
  const wide = useSyncExternalStore(onResize, () => window.innerWidth >= from, () => false);
  const dark = useSyncExternalStore(onPageTone, () => document.body.classList.contains('dark'), () => false);
  const falling = useSnow() === 'roi' && wide;
  const paint = tone === 'trang' ? (dark ? 'toi' : 'giay') : tone;

  useEffect(() => {
    const canvas = ref.current;
    if (!falling || !canvas) return;
    melt.current?.();
    const snow = startSnow(canvas, snowTired, { tone: paint, amount, size });

    let queued = 0;
    const look = () => {
      queued = 0;
      if (!avoid) return;
      const rects = [...document.querySelectorAll(avoid)].map((e) => e.getBoundingClientRect());
      snow.keepOff(rects.filter((r) => r.width > 0 && r.bottom > -30 && r.top < window.innerHeight + 30));
    };
    const ask = () => {
      queued ||= requestAnimationFrame(look);
    };
    ask();
    const settle = window.setTimeout(ask, 1200);
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    const untype = whileTyping(snow.rest);

    return () => {
      window.clearTimeout(settle);
      cancelAnimationFrame(queued);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      untype();
      const t = window.setTimeout(snow.stop, 650);
      melt.current = () => {
        window.clearTimeout(t);
        snow.stop();
        melt.current = null;
      };
    };
  }, [falling, paint, amount, size, avoid]);

  return (
    <canvas ref={ref} className="tuyet-lop" data-tren={above ? '' : undefined} data-roi={falling ? '' : undefined} aria-hidden="true" />
  );
}
