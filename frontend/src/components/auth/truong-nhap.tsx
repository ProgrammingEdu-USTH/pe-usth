'use client';

// Ô nhập của thẻ cửa (đăng nhập, đăng ký, quên và đặt lại mật khẩu) — tách khỏi AuthView để trang đặt lại dùng chung.
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

import tv from './auth-thien-van.module.css';
import styles from './auth.module.css';

type OProps = { nhan: string; hinh: string; phai?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;

export function O({ nhan, hinh, phai, ...props }: OProps) {
  const id = useId();
  return (
    <div className={styles.truong}>
      <label htmlFor={id}>{nhan}</label>
      <div className={styles.khungO}>
        <span className={styles.hinhTrai} aria-hidden="true">
          {hinh}
        </span>
        <input id={id} className={styles.oNhap} required {...props} />
        {phai}
      </div>
    </div>
  );
}

export function OMatKhau(props: OProps) {
  const [hien, setHien] = useState(false);
  return (
    <O
      {...props}
      type={hien ? 'text' : 'password'}
      phai={
        <button
          type="button"
          className={styles.nutHien}
          aria-label={`${hien ? 'Ẩn' : 'Hiện'} ${props.nhan.toLowerCase()}`}
          onClick={() => setHien((h) => !h)}
        >
          <span aria-hidden="true">
            <span className={tv.chiLofi}>{hien ? '👁️' : '🙈'}</span>
            <span className={tv.chiDai}>{hien ? 'Ẩn' : 'Hiện'}</span>
          </span>
        </button>
      }
    />
  );
}

/** Dòng báo lỗi / báo xong. Vùng lỗi luôn nằm trong cây trợ năng để được đọc khi có chữ. */
export function CanhBao({ loi, xong }: { loi: string; xong?: string }) {
  return (
    <>
      <div className={styles.canhBao} role="alert" aria-live="assertive">
        {loi && (
          <p className={styles.loi}>
            <span aria-hidden="true">⚠️</span>
            <span>{loi}</span>
          </p>
        )}
      </div>
      {xong && (
        <p className={styles.xong} role="status">
          <span aria-hidden="true">✓</span>
          <span>{xong}</span>
        </p>
      )}
    </>
  );
}
