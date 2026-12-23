'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { startSnow, type SnowOptions } from '@/lib/snow/engine';
import { snowTired } from '@/lib/snow/state';
import { whileTyping } from '@/lib/snow/typing';

import './snow.css';
import { useSnow } from './use-snow';

type Props = Pick<SnowOptions, 'amount' | 'size'> & {
  /** 'trang': trang có chế độ sáng/tối, hạt đổi theo lớp `dark` của <body>. */
  tone?: SnowOptions['tone'] | 'trang';
  /** Khung cha chỉ gồm ảnh nền và lớp phủ: tuyết đứng trên cả hai thay vì ngay trên nền. */
  above?: boolean;
  /** Bề ngang nhỏ nhất để có tuyết rơi. Màn mà chữ phủ kín điện thoại thì ở đó chỉ còn tuyết đọng. */
  from?: number;
  /** Những phần tử có chữ nằm thẳng trên nền: hạt tuyết tan trước khi chạm tới. */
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

/** Tuyết rơi phủ cửa sổ, đứng ngay trên nền của khung cha: nội dung che tuyết chứ không phải ngược lại. */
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
    // Chữ đổi chỗ sau khi phông về, sau khi cuộn và khi đổi cỡ cửa sổ.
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
      // Canvas mờ dần bằng CSS trong 0,6 giây rồi máy tuyết mới nghỉ; bật lại sớm hơn thì nghỉ ngay để không có hai máy.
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
