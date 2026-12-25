'use client';

import { useState } from 'react';

import styles from './ShellB.module.css';

export interface ShellBProps {
  eyebrowIcon: React.ReactNode;
  eyebrowLabel: string;
  metaLabel?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  beside?: React.ReactNode;
  centered?: boolean;
  layout?: 'split' | 'flow';
  children?: React.ReactNode;
  hint?: { icon: React.ReactNode; label: string; text: React.ReactNode };
  hintOpenByDefault?: boolean;
  hintOpen?: boolean;
}

export default function ShellB({
  eyebrowIcon,
  eyebrowLabel,
  metaLabel,
  title,
  description,
  beside,
  centered,
  layout,
  children,
  hint,
  hintOpenByDefault = false,
  hintOpen,
}: ShellBProps) {
  const controlled = hintOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(hintOpenByDefault);
  const open = controlled ? hintOpen : internalOpen;

  return (
    <section className={styles.card} data-gh-card="" data-gh-layout={layout}>
      <div className={centered ? styles.headerCentered : styles.header}>
        <span className={styles.eyebrow}>
          {eyebrowIcon}
          {eyebrowLabel}
        </span>
        {metaLabel && (
          <span className={styles.meta}>
            <span className={styles.metaDot} />
            {metaLabel}
          </span>
        )}
      </div>

      <h2 className={centered ? styles.titleCentered : styles.title}>{title}</h2>
      {description && (
        <p className={centered ? styles.descriptionCentered : styles.description}>
          {description}
        </p>
      )}

      {beside && <div className={styles.beside}>{beside}</div>}

      {children && (
        <div className={styles.content} data-gh-body="">
          {children}
        </div>
      )}

      {hint && (
        <>
          {!controlled && (
            <button
              type="button"
              className={styles.hintToggle}
              onClick={() => setInternalOpen((o) => !o)}
              aria-expanded={open}
            >
              <span className={styles.hintToggleIcon}>{hint.icon}</span>
              {open ? 'Ẩn gợi ý' : 'Gợi ý'}
            </button>
          )}
          {open && (
            <div className={styles.hintBox}>
              <div className={styles.hintIcon}>{hint.icon}</div>
              <div>
                <div className={styles.hintLabel}>{hint.label}</div>
                <div className={styles.hintText}>{hint.text}</div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
