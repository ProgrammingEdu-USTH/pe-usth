'use client';

import { useEffect, useRef } from 'react';

import { keoVaoMan } from '@/lib/keo-vao-man';

import styles from './exercises.module.css';

export interface HintLevel {
  title: string;
  body?: React.ReactNode;
  locked: boolean;
  cost?: number;
}

export interface HintSheetProps {
  levels: HintLevel[];
  openIndex: number;
  onUnlock: (index: number) => void;
  onBackToCode: () => void;
}

export default function HintSheet({ levels, openIndex, onUnlock, onBackToCode }: HintSheetProps) {
  const dangMoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    keoVaoMan(dangMoRef.current, { tuDau: true, canThay: 320 });
  }, [openIndex]);

  return (
    <div className={styles.hintSheet}>
      {levels.map((level, i) => {
        const isOpen = i === openIndex;
        const locked = level.locked && i > openIndex;
        return (
          <div key={i} ref={isOpen ? dangMoRef : undefined} className={styles.hintCard}>
            <button
              type="button"
              className={styles.hintToggle}
              onClick={() => locked && onUnlock(i)}
              disabled={!locked}
              aria-label={locked ? `Mở gợi ý: ${level.title}` : undefined}
            >
              <span>
                <span aria-hidden="true">{locked ? '🔒' : '💡'}</span> {level.title}
              </span>
              {locked && (
                <span className={styles.hintUnlock}>
                  {level.cost != null ? `⚡ Mở khoá (-${level.cost} XP)` : 'Mở gợi ý này'}
                </span>
              )}
            </button>
            {isOpen && level.body && (
              <div role="status" className={styles.hintBody}>{level.body}</div>
            )}
          </div>
        );
      })}
      <button type="button" className={styles.hintBack} onClick={onBackToCode}>
        ✓ Đã hiểu, quay lại làm bài
      </button>
    </div>
  );
}
