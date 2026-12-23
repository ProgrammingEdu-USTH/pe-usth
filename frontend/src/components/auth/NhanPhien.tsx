'use client';

// Bước cuối của đăng nhập Google/Facebook. Fragment chỉ được đọc để biết có LỖI hay không; phiên lấy bằng cookie
// (nhanPhienMangXaHoi), không tin `access` trong địa chỉ.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import '@/components/dai-thien-van/phong-chu.css';
import { accessDangLuu } from '@/lib/api';
import { LY_DO_MANG_XA_HOI, nhanPhienMangXaHoi } from '@/lib/auth-session';

import { noiDenSauDangNhap } from '@/lib/ho-so/sau-dang-nhap';
import { chuTuToken } from '@/lib/ho-so/kho';

import tv from './auth-thien-van.module.css';
import SnowButton from '@/components/snow/SnowButton';
import SnowCap from '@/components/snow/SnowCap';
import SnowLayer from '@/components/snow/SnowLayer';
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
      const truoc = chuTuToken(accessDangLuu());
      const kq = await nhanPhienMangXaHoi();
      /* Khách đăng nhập mạng xã hội thì máy chủ nâng chính tài khoản khách đó lên: cùng mã là cùng một người. */
      const cungNguoi = truoc !== null && !truoc.that && truoc.id === chuTuToken(accessDangLuu())?.id;
      if (kq.ok) router.replace(await noiDenSauDangNhap(cungNguoi));
      else setLoi(kq.loi);
    })();
  }, [router]);

  return (
    <main className={`${styles.cua} ${tv.cua}`} data-tv-surface="2">
      <SnowLayer amount={1.4} size={1.3} />
      <SnowButton corner />
      <div className={`${styles.the} ${tv.the}`} data-tuyet-bot-kinh="">
        <SnowCap inset={10} height={24} />
        <header className={styles.dau}>
          <h1 className={styles.tieuDe}>{loi ? 'Chưa đăng nhập được' : 'Đang đăng nhập…'}</h1>
        </header>
        <CanhBao loi={loi} />
        <div className={`${styles.khach} ${tv.khach}`}>
          <Link href="/login" className={styles.lienKhach}>
            <span>Về trang đăng nhập</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
