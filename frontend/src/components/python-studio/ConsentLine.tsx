'use client';

import { useEffect, useRef } from 'react';

import c from './consent-banner.module.css';

export default function ConsentLine({
  granted,
  open,
  onToggle,
}: {
  granted: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const nut = useRef<HTMLButtonElement>(null);
  const vuaMo = useRef(false);
  useEffect(() => {
    if (vuaMo.current && !open) nut.current?.focus({ preventScroll: true });
    vuaMo.current = open;
  }, [open]);

  return (
    <p className={c.dong}>
      <button ref={nut} type="button" className={c.dongNut} aria-expanded={open} onClick={onToggle}>
        <span aria-live="polite">Ghi lại quá trình học: {granted ? 'đang bật' : 'đang tắt'}</span>{' '}
        <span className={c.dongDoi}>{open ? 'Đóng lại' : 'Thay đổi'}</span>
      </button>
    </p>
  );
}
