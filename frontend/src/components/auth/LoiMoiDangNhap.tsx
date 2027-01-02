'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import { duongDangNhap, LOI_MOI, type TinhNang } from '@/lib/quyen-khach';

import styles from './loi-moi-dang-nhap.module.css';

const khongTheoDoi = () => () => {};
const diaChiHienTai = () => window.location.pathname + window.location.search + window.location.hash;
const diaChiMayChu = () => '';

export default function LoiMoiDangNhap({
  tinhNang,
  tieuDe = 'Đăng nhập để tiếp tục',
  quayLai,
}: {
  tinhNang: TinhNang;
  tieuDe?: string;
  quayLai?: string;
}) {
  const hienTai = useSyncExternalStore(khongTheoDoi, diaChiHienTai, diaChiMayChu);
  const dich = quayLai ?? hienTai;
  return (
    <section className={styles.khung} data-loi-moi-dang-nhap={tinhNang} aria-labelledby="loi-moi-tieu-de">
      <h2 id="loi-moi-tieu-de" className={styles.tieuDe}>
        {tieuDe}
      </h2>
      <p className={styles.than}>{LOI_MOI[tinhNang]}</p>
      <div className={styles.hangNut}>
        <Link className={styles.nutChinh} href={duongDangNhap(dich, 'login')}>
          Đăng nhập
        </Link>
        <Link className={styles.nutPhu} href={duongDangNhap(dich, 'register')}>
          Tạo tài khoản
        </Link>
      </div>
    </section>
  );
}
