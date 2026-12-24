'use client';

import { toggleSnow } from '@/lib/snow/state';

import './snow.css';
import { useSnow, useSnowOffered } from './use-snow';

type Props = {
  tone?: 'toi' | 'giay' | 'trang';
  corner?: boolean;
  className?: string;
};

export default function SnowButton({ tone = 'toi', corner, className }: Props) {
  const falling = useSnow() === 'roi';
  if (!useSnowOffered()) return null;
  return (
    <button
      type="button"
      className={`tuyet-nut ${className ?? ''}`}
      data-nen={tone}
      data-goc={corner ? '' : undefined}
      role="switch"
      aria-label="Tuyết rơi"
      aria-checked={falling}
      title={falling ? 'Tắt tuyết' : 'Bật tuyết'}
      onClick={toggleSnow}
    >
      <SnowIcon />
    </button>
  );
}

export function SnowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g className="bong">
        {[0, 60, 120].map((a) => (
          <path key={a} transform={`rotate(${a} 12 12)`} d="M12 2.5v19M9.2 4.6 12 7.4l2.8-2.8M9.2 19.4 12 16.6l2.8 2.8" />
        ))}
      </g>
      <path className="gach" d="M4.5 4.5l15 15" />
    </svg>
  );
}
