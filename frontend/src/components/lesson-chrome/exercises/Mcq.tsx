import type { CSSProperties } from 'react';

import { withInlineCode } from '@/lib/inline-code';

import styles from './exercises.module.css';

export interface McqCodeLine {
  num: number;
  content: React.ReactNode;
}

export interface McqOption {
  key: string;
  label: string;
  sub?: string;
}

export interface McqProps {
  filename?: string;
  langTag?: string;
  code?: McqCodeLine[];
  options: McqOption[];
  selected: string | null;
  onSelect: (key: string) => void;
  correctKey?: string;
  checked?: boolean;
}

export default function Mcq({
  filename,
  langTag,
  code,
  options,
  selected,
  onSelect,
  correctKey,
  checked,
}: McqProps) {
  return (
    <div>
      {code && (
        <div className={styles.codeCard}>
          <div className={styles.codeHeader}>
            <div className={styles.dots}><i /><i /><i /></div>
            {filename && <span className={styles.filename}>{filename}</span>}
            {langTag && <span className={styles.langTag}>{langTag}</span>}
          </div>
          <div className={styles.codeBody}>
            {code.map((line) => (
              <div key={line.num} className={styles.codeLine}>
                <span className={styles.lineNum}>{line.num}</span>
                <span className={styles.codeText}>{line.content}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className={styles.optionsList}>
        {options.map((opt, thuTu) => {
          const isSelected = selected === opt.key;
          const isRight = checked && correctKey === opt.key;
          const isWrong = checked && isSelected && correctKey !== opt.key;

          const cardClass = isRight
            ? styles.optionCorrect
            : isWrong
              ? styles.optionWrong
              : isSelected
                ? styles.optionSelected
                : styles.optionCard;
          const markClass = isRight
            ? styles.markCorrect
            : isWrong
              ? styles.markWrong
              : isSelected
                ? styles.optionRadioSelected
                : styles.optionRadio;

          return (
            <button
              key={opt.key}
              type="button"
              className={cardClass}
              onClick={() => onSelect(opt.key)}
              disabled={checked}
              aria-pressed={isSelected}
              style={
                {
                  '--tv-i': Math.min(thuTu, 5),
                  ...(checked && !isRight && !isWrong ? { opacity: opt.sub ? 0.8 : 0.55 } : null),
                } as CSSProperties
              }
            >
              <span className={styles.optionMain}>
                <code className={styles.optionLetter}>
                  {opt.key}
                  <span className={styles.optionDot}>.</span>
                </code>{' '}
                {withInlineCode(opt.label)}
                {opt.sub && (
                  <span className={styles.optionSub}>{withInlineCode(opt.sub)}</span>
                )}
              </span>
              <span aria-hidden="true" className={markClass}>{isRight ? '✓' : isWrong ? '✕' : ''}</span>
              {checked && (isRight || isWrong) && (
                <span className={styles.srOnly}>{isRight ? ' — đáp án đúng' : ' — bạn đã chọn, sai'}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
