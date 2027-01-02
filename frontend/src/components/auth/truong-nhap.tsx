'use client';

import { useId, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

import tv from './auth-thien-van.module.css';
import styles from './auth.module.css';

type OProps = { nhan: string; hinh: string; phai?: ReactNode; loi?: string } & InputHTMLAttributes<HTMLInputElement>;

export type LoiForm = { chu: string; o?: string };
export const KHONG_LOI: LoiForm = { chu: '' };

export function denChoSai(form: HTMLFormElement, o?: string) {
  const oSai = o ? form.elements.namedItem(o) : null;
  if (oSai instanceof HTMLElement) return oSai.focus();
  if (window.matchMedia('(pointer: coarse)').matches && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  requestAnimationFrame(() => form.querySelector('[role="alert"]')?.scrollIntoView({ block: 'nearest' }));
}

export function sangOKe(e: KeyboardEvent<HTMLFormElement>) {
  const day = e.target;
  if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(day instanceof HTMLInputElement) || !day.value) return;
  const cacO = [...e.currentTarget.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])')];
  const trong = cacO.slice(cacO.indexOf(day) + 1).find((o) => !o.value);
  if (!trong) return;
  e.preventDefault();
  trong.focus();
}

export function O({ nhan, hinh, phai, loi, ...props }: OProps) {
  const id = useId();
  return (
    <div className={styles.truong}>
      <label htmlFor={id}>{nhan}</label>
      <div className={styles.khungO}>
        <span className={styles.hinhTrai} aria-hidden="true">
          {hinh}
        </span>
        <input
          id={id}
          className={styles.oNhap}
          required
          aria-invalid={loi ? true : undefined}
          aria-describedby={loi ? `${id}-loi` : undefined}
          {...props}
        />
        {phai}
      </div>
      {loi && (
        <p id={`${id}-loi`} className={styles.loi} role="alert">
          <span aria-hidden="true">⚠️</span>
          <span>{loi}</span>
        </p>
      )}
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

export function CanhBao({ loi, xong, cho }: { loi: string; xong?: string; cho?: string }) {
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
      {(xong || cho) && (
        <p className={styles.xong} role="status">
          <span aria-hidden="true">{xong ? '✓' : '⏳'}</span>
          <span>{xong || cho}</span>
        </p>
      )}
    </>
  );
}
