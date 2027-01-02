'use client';

import { useId } from 'react';

import styles from './exercises.module.css';

export interface SelfExplainProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rubricLabels?: string[];
  requirement?: string;
  disabled?: boolean;
}

export default function SelfExplain({
  value,
  onChange,
  placeholder,
  rubricLabels = [],
  requirement,
  disabled,
}: SelfExplainProps) {
  const noteId = useId();
  const hasNote = Boolean(requirement) || rubricLabels.length > 0;

  return (
    <div>
      <textarea
        aria-label="Lời giải thích của bạn"
        aria-describedby={hasNote ? noteId : undefined}
        value={value}
        disabled={disabled}
        placeholder={placeholder || 'Nhập lời giải thích của bạn…'}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%',
          minHeight: 158,
          resize: 'vertical',
          padding: '12px 14px',
          borderRadius: 12,
          border: '1px solid var(--edu-sidebar-border)',
          background: 'var(--edu-panel-bg-solid)',
          color: 'var(--edu-t1)',
          font: 'inherit',
          fontSize: 14,
          lineHeight: 1.6,
        }}
      />
      {requirement && rubricLabels.length === 0 && (
        <p id={noteId} className={styles.runHint} style={{ marginTop: 10 }}>
          {requirement}
        </p>
      )}
      {rubricLabels.length > 0 && (
        <div id={noteId} className={styles.suggestions} style={{ marginTop: 12 }}>
          <span className={styles.runHint} style={{ marginRight: 4 }}>
            Cần nêu được:
          </span>
          {rubricLabels.map((label) => (
            <span key={label} className={styles.chip} style={{ cursor: 'default' }}>
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
