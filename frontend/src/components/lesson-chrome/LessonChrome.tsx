'use client';

import { useState, type CSSProperties } from 'react';

import type { BookshelfSlug } from '@/components/bookshelf/bookshelf-catalog';
import SnowButton from '@/components/snow/SnowButton';
import SnowCap from '@/components/snow/SnowCap';
import SnowLayer from '@/components/snow/SnowLayer';
import ThemePicker from '@/components/ThemePicker';

import styles from './LessonChrome.module.css';

export interface LessonChromeProps {
  khoa?: BookshelfSlug;
  step: number;
  totalSteps: number;
  streak?: number;
  points?: number;
  courseLabel?: string;
  saveLabel?: string;
  onClose?: () => void;
  primaryLabel: string;
  onPrimaryClick?: () => void;
  primaryDisabled?: boolean;
  primaryBusy?: boolean;
  primaryTone?: 'accent' | 'ok' | 'err';
  secondaryLabel?: React.ReactNode;
  onSecondaryClick?: () => void;
  onBack?: () => void;
  onSeek?: (step: number) => void;
  seekMax?: number;
  doneSteps?: boolean[];
  mocPhan?: number[];
  wide?: boolean;
  notice?: React.ReactNode;
  gopY?: string | null;
  message?: React.ReactNode;
  pageFoot?: React.ReactNode;
  children: React.ReactNode;
}

export default function LessonChrome({
  khoa,
  step,
  totalSteps,
  mocPhan,
  streak,
  points,
  courseLabel = 'Python Studio',
  saveLabel = '✓ Tiến độ tự lưu',
  onClose,
  primaryLabel,
  onPrimaryClick,
  primaryDisabled,
  primaryBusy,
  primaryTone = 'accent',
  secondaryLabel,
  onSecondaryClick,
  onBack,
  onSeek,
  seekMax,
  doneSteps,
  wide,
  notice,
  gopY,
  message,
  pageFoot,
  children,
}: LessonChromeProps) {
  const [buocTruoc, setBuocTruoc] = useState(step);
  const [lui, setLui] = useState(false);
  if (step !== buocTruoc) {
    setBuocTruoc(step);
    setLui(step < buocTruoc);
  }
  const primaryClass =
    primaryTone === 'ok'
      ? styles.primaryBtnOk
      : primaryTone === 'err'
        ? styles.primaryBtnErr
        : styles.primaryBtn;
  return (
    <div className={styles.chrome} data-tv-surface="" data-gh-room="" data-khoa={khoa}>
      <SnowLayer from={1000} />
      <header className={styles.topBar} data-thanh-tren="" data-gh-bar="">
        <div className={styles.topBarInner}>
          <button
            type="button"
            aria-label="Đóng bài học"
            className={styles.closeBtn}
            onClick={onClose}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <div className={styles.lessonContext} title={courseLabel}>{courseLabel}</div>

          <div
            className={styles.track}
            title={`Tiến độ bài học: ${step}/${totalSteps}`}
            style={{ '--tv-pos': step - 1, '--tv-n': totalSteps } as CSSProperties}
          >
            {Array.from({ length: totalSteps }, (_, i) => {
              const idx = i + 1;
              const current = idx === step;
              const width = doneSteps?.[i] || idx < step || current ? '100%' : '0%';
              const ahead = !current && idx > step && Boolean(doneSteps?.[i]);
              const dauPhan = idx > 1 && mocPhan?.includes(idx);
              const className = [
                styles.segment,
                current ? styles.segmentCurrent : '',
                ahead ? styles.segmentAhead : '',
                dauPhan ? styles.segmentDauPhan : '',
              ]
                .filter(Boolean)
                .join(' ');
              const fill = <div className={styles.segmentFill} style={{ width }} />;
              if (onSeek && idx <= (seekMax ?? step))
                return (
                  <button
                    key={idx}
                    type="button"
                    className={className}
                    aria-label={`Xem lại màn ${idx}`}
                    aria-current={current ? 'step' : undefined}
                    onClick={() => onSeek(idx)}
                  >
                    {fill}
                  </button>
                );
              return (
                <div key={idx} className={className} aria-current={current ? 'step' : undefined}>
                  {fill}
                </div>
              );
            })}
          </div>

          <span className={styles.stepLabel}>{step}/{totalSteps}</span>

          {points !== undefined && (
            <div className={styles.scorePill} title="Điểm trong bài này" aria-label={`${points} điểm`}>
              <span aria-hidden="true">⭐</span>
              <span>{points}</span>
            </div>
          )}

          {streak !== undefined && (
            <div
              className={styles.streakPill}
              style={points !== undefined ? { marginLeft: 0 } : undefined}
              title={`Chuỗi ${streak} ngày học liên tiếp`}
            >
              <span aria-hidden="true">🔥</span>
              <span>{streak}</span>
            </div>
          )}

          <div className={styles.themeSlot}>
            <SnowButton />
            <ThemePicker />
          </div>
        </div>
      </header>

      <main className={styles.main} data-gh-spread={wide ? 'wide' : ''}>
        <div
          className={wide ? `${styles.contentContainer} ${styles.contentWide}` : styles.contentContainer}
          data-gh-page=""
        >
          <SnowCap height={18} border={8} inset={14} />
          <div key={step} className={styles.stepEnter} data-huong={lui ? 'lui' : undefined}>
            {children}
          </div>
          {pageFoot}
          <span data-gh-folio="trai" aria-hidden="true">
            {step * 2 - 1}
          </span>
          <span data-gh-folio="phai" aria-hidden="true">
            {step * 2}
          </span>
        </div>
      </main>

      {gopY && (
        <aside className={styles.gopY} data-gh-bar="">
          <a className={styles.gopYLink} href={gopY} target="_blank" rel="noreferrer">
            Bài này có chỗ khó hiểu hay bị lỗi? Góp ý ↗
          </a>
        </aside>
      )}

      <footer className={styles.bottomBar} data-thanh-duoi="" data-gh-bar="">
        {notice}
        {message}
        <div
          className={styles.bottomBarInner}
          data-co-nut-phu={secondaryLabel || primaryLabel.length > 20 ? '1' : undefined}
        >
          <span className={styles.leftSlot}>
            {onBack && step > 1 && (
              <button
                type="button"
                className={styles.backBtn}
                onClick={onBack}
                data-cta="back"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                <span className={styles.backText}>Quay lại</span>
              </button>
            )}
            <span className={styles.saveLabel} role="status">{saveLabel}</span>
          </span>
          <button
            type="button"
            className={primaryClass}
            onClick={onPrimaryClick}
            disabled={primaryDisabled}
            aria-busy={primaryBusy || undefined}
            data-cta="primary"
          >
            {primaryLabel}
          </button>
          <span className={styles.secondarySlot}>
            {secondaryLabel && (
              <button type="button" className={styles.secondaryBtn} onClick={onSecondaryClick}>
                {secondaryLabel}
              </button>
            )}
          </span>
        </div>
      </footer>
    </div>
  );
}
