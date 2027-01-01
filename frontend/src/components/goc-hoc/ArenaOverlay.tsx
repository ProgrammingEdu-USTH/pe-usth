'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './arena-overlay.module.css';

const ARENA_URL = '/goc-hoc/may-tinh/arena.html';

type Props = {
  originRef: React.RefObject<HTMLElement | null>;
};

function giamChuyenDong(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

type CuaSoArena = Window & { peRoiDuoc?: () => boolean };

function veManLaptop(origin: HTMLElement | null): string | null {
  const r = origin?.getBoundingClientRect();
  if (!r || !r.width || !r.height) return null;
  return `translate(${r.left}px, ${r.top}px) scale(${r.width / window.innerWidth}, ${r.height / window.innerHeight})`;
}

export default function ArenaOverlay({ originRef }: Props) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const closingRef = useRef(false);
  const coMucRef = useRef(false);

  const thuVe = useCallback(async () => {
    const box = boxRef.current;
    if (!box || closingRef.current) return;
    closingRef.current = true;
    const to = veManLaptop(originRef.current);
    if (to && !giamChuyenDong()) {
      await box
        .animate([{ transform: 'none', opacity: 1 }, { transform: to, opacity: 0.2 }], {
          duration: 320,
          easing: 'cubic-bezier(.55,.05,.6,.9)',
          fill: 'forwards',
        })
        .finished.catch(() => undefined);
    }
    closingRef.current = false;
    setOpen(false);
    originRef.current?.querySelector('iframe')?.focus();
  }, [originRef]);

  const close = useCallback(() => {
    if (coMucRef.current) window.history.back();
    else void thuVe();
  }, [thuVe]);

  useEffect(() => {
    const onPop = () => {
      if (!coMucRef.current) return;
      const w = frameRef.current?.contentWindow as CuaSoArena | null | undefined;
      let giu = false;
      try {
        giu = Boolean(w?.peRoiDuoc && !w.peRoiDuoc());
      } catch {
      }
      if (giu) {
        window.history.pushState(null, '');
        return;
      }
      coMucRef.current = false;
      void thuVe();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [thuVe]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const t = (e.data as { type?: string } | null)?.type;
      if (t === 'pe-mac:arena') {
        if (!coMucRef.current) {
          coMucRef.current = true;
          window.history.pushState(null, '');
        }
        setOpen(true);
      } else if (t === 'pe-arena:close') close();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [close]);

  useLayoutEffect(() => {
    if (!open) return;
    const box = boxRef.current;
    const from = veManLaptop(originRef.current);
    if (box && from && !giamChuyenDong()) {
      box.animate([{ transform: from, opacity: 0.35 }, { transform: 'none', opacity: 1 }], {
        duration: 460,
        easing: 'cubic-bezier(.2,.9,.25,1)',
      });
    }
    frameRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, originRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div ref={boxRef} className={styles.overlay} role="dialog" aria-modal="true" aria-label="Đấu trường">
      <iframe
        ref={frameRef}
        className={styles.frame}
        title="Đấu trường"
        src={ARENA_URL}
        allow="fullscreen"
      />
    </div>,
    document.body,
  );
}
