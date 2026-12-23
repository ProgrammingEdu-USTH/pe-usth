'use client';

import { useRef, type CSSProperties, type RefObject } from 'react';

import CodeKeys from './CodeKeys';
import styles from './code-input.module.css';
import { useCodeTyping } from './use-code-typing';

/**
 * Ô soạn mã cho máy cảm ứng: một `<textarea>` có số dòng, tự thụt dòng và hàng phím ký hiệu.
 *
 * Vì sao không dùng Monaco ở đây: Monaco ghi rõ là không hỗ trợ trình duyệt di động, và nặng khoảng 1,2 MB. Vì sao không
 * tô màu cú pháp: muốn tô phải đặt chữ màu đè lên ô gõ trong suốt, và chỉ cần máy phóng chữ khác nhau giữa hai lớp là con
 * trỏ lệch khỏi chữ. Chữ một màu mà gõ đâu ra đó thì hơn.
 */
export default function CodeField({ code, onChange, fieldRef, label }: {
  code: string;
  onChange: (next: string) => void;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  label: string;
}) {
  const gutterRef = useRef<HTMLPreElement>(null);
  useCodeTyping(fieldRef);
  const lineCount = code.split('\n').length;

  return (
    <>
      <div className={styles.field} style={{ '--lines': lineCount } as CSSProperties}>
        <pre ref={gutterRef} className={styles.gutter} aria-hidden="true">
          {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
        </pre>
        <textarea
          ref={fieldRef}
          className={styles.codeArea}
          aria-label={label}
          wrap="off"
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.style.translate = `0 ${-e.currentTarget.scrollTop}px`;
          }}
        />
      </div>
      <CodeKeys target={fieldRef} />
    </>
  );
}
