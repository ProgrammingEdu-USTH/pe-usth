'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

import { vaiTro } from '@/lib/auth-session';
import type { TinhNang } from '@/lib/quyen-khach';

import LoiMoiDangNhap from './LoiMoiDangNhap';
import styles from './loi-moi-dang-nhap.module.css';

const theoDoi = (xong: () => void) => {
  window.addEventListener('storage', xong);
  return () => window.removeEventListener('storage', xong);
};
const docVaiTro = () => vaiTro();
const mayChu = () => null;

export default function CongNguoiDung({
  tinhNang,
  tieuDe,
  children,
}: {
  tinhNang: TinhNang;
  tieuDe?: string;
  children: ReactNode;
}) {
  const vt = useSyncExternalStore(theoDoi, docVaiTro, mayChu);
  if (vt === null) return null;
  if (vt === 'khach') {
    return (
      <main className={styles.cong}>
        <LoiMoiDangNhap tinhNang={tinhNang} tieuDe={tieuDe} />
      </main>
    );
  }
  return <>{children}</>;
}
