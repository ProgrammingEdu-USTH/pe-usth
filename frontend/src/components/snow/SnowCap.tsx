import type { CSSProperties } from 'react';

import './snow.css';

type Props = {
  shift?: number;
  /** Thụt vào ở hai đầu, cho thẻ bo góc lớn. */
  inset?: number;
  /** Phần tuyết nhô lên khỏi mép. */
  height?: number;
  /** Độ dày viền của cha: ô định vị nằm BÊN TRONG viền, mà tuyết phải nằm trên mép ngoài. */
  border?: number;
  className?: string;
};

/** Tuyết đọng trên mép trên của phần tử cha (cha phải `position: relative`). `shift` để hai thẻ cạnh nhau không giống hệt. */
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
