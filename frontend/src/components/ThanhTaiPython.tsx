'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { SU_KIEN_TAI, type TaiPython } from '@/lib/tai-python';
import styles from './thanh-tai-python.module.css';

/** Hiện khi bấm Chạy mà Python còn đang tải. Nổi trên trang: điện thoại thấy dù đang cuộn đâu. */
export default function ThanhTaiPython() {
  const [tai, setTai] = useState<TaiPython | null>(null);
  const duong = usePathname();

  useEffect(() => {
    const nghe = (e: Event) => setTai((e as CustomEvent<TaiPython | null>).detail);
    window.addEventListener(SU_KIEN_TAI, nghe);
    return () => window.removeEventListener(SU_KIEN_TAI, nghe);
  }, []);

  if (!tai) return null;
  return (
    <div className={duong === '/ide' ? `${styles.hop} ${styles.day}` : styles.hop}>
      <p role="status">Đang tải Python, khoảng {tai.mb} MB. Chỉ lâu ở lần đầu.</p>
      <progress max={100} value={tai.phanTram} aria-label="Tiến độ tải Python" />
      <span>{tai.phanTram}%</span>
    </div>
  );
}
