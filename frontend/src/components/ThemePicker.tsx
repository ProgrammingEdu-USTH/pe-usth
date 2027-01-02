'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';

import {
  GIAO_DIEN,
  GIAO_DIEN_MAC_DINH,
  NHAN_GIAO_DIEN,
  dangKyGiaoDien,
  datCheDoToi,
  datGiaoDien,
  docCheDoToi,
  docDotTv,
  docGiaoDien,
  type GiaoDien,
} from '@/lib/giao-dien';

import styles from './ThemePicker.module.css';

function chup(): string {
  return `${docGiaoDien()}|${docCheDoToi() ? 'toi' : 'sang'}`;
}
const CHUP_MAY_CHU = `${GIAO_DIEN_MAC_DINH}|sang`;

type ThemePickerProps = {
  cheDo?: boolean;
  nhan?: string;
  lopNut?: string;
  lopBang?: string;
  onDoi?: (g: GiaoDien) => void;
};

export default function ThemePicker({ cheDo: hienCheDo = true, nhan, lopNut, lopBang, onDoi }: ThemePickerProps = {}) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const goc = useRef<HTMLDivElement>(null);
  const nut = useRef<HTMLButtonElement>(null);
  const idBang = useId();
  const idNhom = useId();
  const [giaoDien, cheDo] = useSyncExternalStore(dangKyGiaoDien, chup, () => CHUP_MAY_CHU).split('|');

  useEffect(() => {
    if (!mo) return;
    const ngoai = (e: PointerEvent) => {
      if (goc.current && !goc.current.contains(e.target as Node)) setMo(false);
    };
    const phim = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMo(false);
        nut.current?.focus();
      }
    };
    document.addEventListener('pointerdown', ngoai);
    document.addEventListener('keydown', phim);
    return () => {
      document.removeEventListener('pointerdown', ngoai);
      document.removeEventListener('keydown', phim);
    };
  }, [mo]);

  return (
    <div className={styles.root} ref={goc}>
      <button
        ref={nut}
        type="button"
        className={nhan ? lopNut : styles.trigger}
        aria-label={nhan ? undefined : 'Giao diện và chế độ sáng tối'}
        aria-haspopup="dialog"
        aria-expanded={mo}
        aria-controls={mo ? idBang : undefined}
        onClick={() => setMo((v) => !v)}
      >
        {nhan ?? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 17l5-9 4 6 5-8" />
          <circle cx="5" cy="17" r="1.6" fill="currentColor" />
          <circle cx="10" cy="8" r="1.6" fill="currentColor" />
          <circle cx="14" cy="14" r="1.6" fill="currentColor" />
          <circle cx="19" cy="6" r="1.6" fill="currentColor" />
        </svg>
        )}
      </button>

      {mo && (
        <div id={idBang} role="dialog" aria-label="Giao diện" className={[styles.panel, nhan && styles.panelChu, lopBang].filter(Boolean).join(' ')}>
          <fieldset className={styles.group}>
            <legend className={styles.legend}>Giao diện</legend>
            {GIAO_DIEN.map((g) => (
              <label key={g} className={styles.opt}>
                <input
                  type="radio"
                  name={`${idNhom}-giao-dien`}
                  className={styles.radio}
                  checked={giaoDien === g}
                  onChange={() => {
                    const truoc = docDotTv();
                    datGiaoDien(g);
                    if (onDoi) onDoi(g);
                    else if (truoc || docDotTv()) router.refresh();
                  }}
                />
                <span className={styles.optText}>{NHAN_GIAO_DIEN[g]}</span>
              </label>
            ))}
          </fieldset>
          {hienCheDo && (
          <fieldset className={styles.group}>
            <legend className={styles.legend}>Chế độ</legend>
            {([false, true] as const).map((toi) => (
              <label key={String(toi)} className={styles.opt}>
                <input
                  type="radio"
                  name={`${idNhom}-che-do`}
                  className={styles.radio}
                  checked={(cheDo === 'toi') === toi}
                  onChange={() => datCheDoToi(toi)}
                />
                <span className={styles.optText}>{toi ? 'Tối' : 'Sáng'}</span>
              </label>
            ))}
          </fieldset>
          )}
        </div>
      )}
    </div>
  );
}
