'use client';

import type { RefObject } from 'react';

import { INDENT } from '@/lib/code-typing';

import styles from './code-input.module.css';
import { insertText } from './use-code-typing';

const KEYS: { label: string; name: string; text: string }[] = [
  { label: '⇥', name: 'Thụt vào 4 dấu cách', text: INDENT },
  { label: '(', name: 'Mở ngoặc tròn', text: '(' },
  { label: ')', name: 'Đóng ngoặc tròn', text: ')' },
  { label: '"', name: 'Dấu nháy kép', text: '"' },
  { label: ':', name: 'Dấu hai chấm', text: ':' },
  { label: '=', name: 'Dấu bằng', text: '=' },
  { label: '[', name: 'Mở ngoặc vuông', text: '[' },
  { label: ']', name: 'Đóng ngoặc vuông', text: ']' },
  { label: '_', name: 'Dấu gạch dưới', text: '_' },
];

export default function CodeKeys({ target, disabled }: {
  target: RefObject<HTMLTextAreaElement | null>;
  disabled?: boolean;
}) {
  return (
    <div className={styles.keys} role="group" aria-label="Phím ký hiệu">
      {KEYS.map((key) => (
        <button
          key={key.text}
          type="button"
          className={styles.key}
          aria-label={key.name}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => target.current && insertText(target.current, key.text)}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
