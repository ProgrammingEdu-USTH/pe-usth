'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import styles from './lo-trinh.module.css';

/**
 * Vỏ của ngăn trượt dùng chung cho bản đồ nghề và bản đồ toàn khoá: màn mờ, hộp thoại, giữ phím Tab trong
 * ngăn, Esc đóng, khoá cuộn trang, trả focus về chỗ cũ khi đóng. Phần tử có `data-ngan-dau` (tiêu đề) nhận
 * focus mỗi khi `khoa` đổi, để người dùng bàn phím và trình đọc màn hình nghe ngay nội dung mới.
 *
 * `taiCho`: cùng nội dung nhưng là một tờ giấy nằm trong trang, không che gì: không màn mờ, không khoá cuộn, không giữ phím
 * Tab. Esc vẫn đóng và focus vẫn trả về chỗ cũ.
 */
export default function KhungNgan({
  khoa,
  tenId,
  onDong,
  taiCho = false,
  children,
}: {
  khoa: string;
  tenId: string;
  onDong: () => void;
  taiCho?: boolean;
  children: ReactNode;
}) {
  const hop = useRef<HTMLDivElement>(null);
  const dong = useRef(onDong);
  useEffect(() => {
    dong.current = onDong;
  });

  useEffect(() => {
    const truoc = document.activeElement as HTMLElement | null;
    const cuon = document.body.style.overflow;
    if (!taiCho) document.body.style.overflow = 'hidden';
    const phim = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dong.current();
        return;
      }
      if (taiCho || e.key !== 'Tab' || !hop.current) return;
      /* Giữ phím Tab trong ngăn khi nó đang mở. */
      const cac = [...hop.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), summary')];
      const dauTien = cac[0], cuoiCung = cac[cac.length - 1];
      const dang = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (dang === dauTien || dang?.hasAttribute('data-ngan-dau'))) {
        e.preventDefault();
        cuoiCung?.focus();
      } else if (!e.shiftKey && dang === cuoiCung) {
        e.preventDefault();
        dauTien?.focus();
      }
    };
    window.addEventListener('keydown', phim);
    return () => {
      window.removeEventListener('keydown', phim);
      document.body.style.overflow = cuon;
      truoc?.focus({ preventScroll: true });
    };
  }, [taiCho]);

  useEffect(() => {
    hop.current?.querySelector<HTMLElement>('[data-ngan-dau]')?.focus({ preventScroll: true });
    if (hop.current) hop.current.scrollTop = 0;
    /* Mở từ một thẻ ở dưới trang thì tờ giấy đang nằm ngoài màn hình. */
    if (taiCho) hop.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [khoa, taiCho]);

  if (taiCho) {
    return (
      <div ref={hop} className={`${styles.ngan} ${styles.nganTaiCho}`} role="region" aria-labelledby={tenId}>
        {children}
      </div>
    );
  }

  return (
    <>
      <div className={styles.man} onClick={onDong} aria-hidden="true" />
      <div ref={hop} className={styles.ngan} role="dialog" aria-modal="true" aria-labelledby={tenId}>
        {children}
      </div>
    </>
  );
}
