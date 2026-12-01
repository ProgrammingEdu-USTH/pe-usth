'use client';

// Bước cuối của đăng nhập Google/Facebook. Fragment chỉ được đọc để biết có LỖI hay không; phiên lấy bằng cookie
// (nhanPhienMangXaHoi), không tin `access` trong địa chỉ.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { LY_DO_MANG_XA_HOI, nhanPhienMangXaHoi } from '@/lib/auth-session';

import styles from './auth.module.css';
import { CanhBao } from './truong-nhap';

export default function NhanPhien() {
  const router = useRouter();
  const [loi, setLoi] = useState('');
  const daChay = useRef(false);

  useEffect(() => {
    if (daChay.current) return; // gọi hai lần là xoay token hai lần: lần sau bị từ chối oan
    daChay.current = true;
    const q = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, '', window.location.pathname);
    void (async () => {
      if (q.has('error')) {
        setLoi(LY_DO_MANG_XA_HOI[q.get('reason') ?? 'khac'] ?? LY_DO_MANG_XA_HOI.khac);
        return;
      }
      const kq = await nhanPhienMangXaHoi();
      if (kq.ok) router.replace('/');
      else setLoi(kq.loi);
    })();
  }, [router]);

  return (
    <main className={styles.cua}>
      <div className={styles.the}>
        <header className={styles.dau}>
          <h1 className={styles.tieuDe}>{loi ? 'Chưa đăng nhập được' : 'Đang đăng nhập…'}</h1>
        </header>
        <CanhBao loi={loi} />
        <div className={styles.khach}>
          <Link href="/login" className={styles.lienKhach}>
            <span>Về trang đăng nhập</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
