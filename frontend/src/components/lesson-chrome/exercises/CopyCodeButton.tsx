'use client';

import { useEffect, useRef, useState } from 'react';

import styles from './exercises.module.css';

async function chepVaoBang(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
  }
  try {
    const o = document.createElement('textarea');
    o.value = text;
    o.setAttribute('readonly', '');
    o.style.position = 'fixed';
    o.style.opacity = '0';
    document.body.appendChild(o);
    o.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(o);
    return ok;
  } catch {
    return false;
  }
}

export default function CopyCodeButton({ code }: { code: string }) {
  const [xong, setXong] = useState(false);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hen.current) clearTimeout(hen.current);
    },
    [],
  );

  async function bam() {
    if (!(await chepVaoBang(code))) return;
    setXong(true);
    if (hen.current) clearTimeout(hen.current);
    hen.current = setTimeout(() => setXong(false), 1800);
  }

  return (
    <>
      <button
        type="button"
        className={xong ? `${styles.copyBtn} ${styles.copyBtnDone}` : styles.copyBtn}
        onClick={bam}
        aria-label="Sao chép mã"
      >
        {xong ? '✓' : 'Chép'}
      </button>
      <span role="status" className={styles.copySr}>
        {xong ? 'Đã sao chép mã vào bộ nhớ tạm' : ''}
      </span>
    </>
  );
}
