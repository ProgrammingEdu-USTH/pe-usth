import type { CSSProperties } from 'react';

import './snow.css';

type Props = {
  shift?: number;
  inset?: number;
  height?: number;
  border?: number;
  className?: string;
};

export default function SnowCap({ shift = 0, inset = 0, height, border, className }: Props) {
  return (
    <span
      className={`tuyet-mu ${className ?? ''}`}
      aria-hidden="true"
      style={{
        '--mu-lech': `${-shift}px`,
        '--mu-lui': `${inset}px`,
        ...(height ? { '--mu-cao': `${height}px` } : null),
        ...(border ? { '--mu-vien': `${border}px` } : null),
      } as CSSProperties}
    />
  );
}
