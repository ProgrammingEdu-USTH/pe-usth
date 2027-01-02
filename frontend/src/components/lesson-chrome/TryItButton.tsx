import { ideCodeHref } from '@/lib/ide-handoff';

import styles from './TryItButton.module.css';

export interface TryItButtonProps {
  code?: string;
  label?: string;
  spaced?: boolean;
  onOpen?: () => void;
}

export default function TryItButton({
  code,
  label = 'Thử ngay trong IDE',
  spaced,
  onOpen,
}: TryItButtonProps) {
  const href = code ? ideCodeHref(code) : null;
  if (!href) return null;
  return (
    <p className={spaced ? styles.rowSpaced : styles.row}>
      <a
        className={styles.button}
        href={href}
        onClick={onOpen}
        target="_blank"
        rel="noopener"
        title="Mở Python IDE ở tab mới — bài học giữ nguyên tiến độ, đoạn mã này đã nạp sẵn trong trình soạn thảo"
      >
        {label}
        <span aria-hidden="true">↗</span>
      </a>
    </p>
  );
}
