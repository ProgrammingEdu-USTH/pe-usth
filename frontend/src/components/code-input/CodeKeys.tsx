'use client';

import type { RefObject } from 'react';

import { INDENT } from '@/lib/code-typing';

import styles from './code-input.module.css';
import { insertText } from './use-code-typing';

/** Những phím mà bàn phím điện thoại giấu sau một, hai lần đổi trang, còn mã của người mới thì dòng nào cũng cần. */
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

/** Hàng phím ký hiệu dưới ô soạn mã. CSS chỉ hiện nó trên máy cảm ứng. */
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
          // Nút không được cướp tiêu điểm của ô mã: mất tiêu điểm là bàn phím ảo sập xuống sau mỗi lần bấm.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => target.current && insertText(target.current, key.text)}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
