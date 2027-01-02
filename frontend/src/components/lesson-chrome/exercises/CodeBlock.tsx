import { khoangDauDong } from '@/lib/khoang-dau-dong';
import styles from './exercises.module.css';

export interface CodeBlockLine {
  num: number;
  content: React.ReactNode;
  highlighted?: boolean;
}

export interface CodeBlockProps {
  filename?: string;
  langTag?: string;
  showDots?: boolean;
  action?: React.ReactNode;
  lines: CodeBlockLine[];
}

export default function CodeBlock({ filename, langTag, showDots = true, action, lines }: CodeBlockProps) {
  return (
    <div className={styles.codeCard}>
      {(filename || langTag || showDots || action) && (
        <div className={styles.codeHeader}>
          {showDots && (
            <div className={styles.dots}><i /><i /><i /></div>
          )}
          {filename && <span className={styles.filename}>{filename}</span>}
          {langTag && <span className={styles.langTag}>{langTag}</span>}
          {action}
        </div>
      )}
      <div className={styles.codeBody}>
        {lines.map((line) => (
          <div
            key={line.num}
            className={styles.codeLine}
            style={line.highlighted ? { background: 'var(--st-err-bg)', borderRadius: 4 } : undefined}
          >
            <span className={styles.lineNum}>{line.num}</span>
            <span className={styles.codeThut} style={{ '--thut': khoangDauDong(line.content) } as React.CSSProperties}>
              {line.content}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
