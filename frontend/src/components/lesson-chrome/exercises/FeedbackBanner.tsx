'use client';
import { useEffect, useRef } from 'react';
import { keoVaoMan } from '@/lib/keo-vao-man';
import styles from './exercises.module.css';

export interface FeedbackBannerProps {
  correct: boolean;
  title: string;
  explanation: React.ReactNode;
}

export default function FeedbackBanner({ correct, title, explanation }: FeedbackBannerProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => keoVaoMan(ref.current, { canThay: Infinity }), []);
  return (
    <div
      ref={ref}
      className={styles.feedbackBanner}
      role="status"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        background: correct ? 'var(--st-ok-bg)' : 'var(--st-err-bg)',
        border: `1px solid ${correct ? 'var(--st-ok-line)' : 'var(--st-err-line)'}`,
        borderRadius: 14,
        padding: '16px 18px',
        marginTop: 16,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: correct ? 'var(--st-ok-text)' : 'var(--st-err-text)',
          color: 'var(--edu-panel-bg-solid)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          fontWeight: 700,
        }}
      >
        {correct ? '✓' : '✕'}
      </span>
      <div>
        <div style={{ fontWeight: 700, color: correct ? 'var(--st-ok-text)' : 'var(--st-err-text)' }}>{title}</div>
        <div style={{ fontSize: 13, color: 'var(--edu-t2)', marginTop: 4 }}>{explanation}</div>
      </div>
    </div>
  );
}
