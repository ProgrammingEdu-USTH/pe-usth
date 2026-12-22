'use client';

// Mở từ liên kết trong thư "đặt lại mật khẩu": `/reset-password#token=…`. Token ở fragment nên không lên máy chủ web.
import Link from 'next/link';
import { useState, useSyncExternalStore, type FormEvent } from 'react';

import '@/components/dai-thien-van/phong-chu.css';
import { LofiButton } from '@/components/ui/LofiButton';
import { datLaiMatKhau, MAT_KHAU_TOI_THIEU } from '@/lib/auth-session';

import tv from './auth-thien-van.module.css';
import SnowButton from '@/components/snow/SnowButton';
import SnowCap from '@/components/snow/SnowCap';
import SnowLayer from '@/components/snow/SnowLayer';
import styles from './auth.module.css';
import { CanhBao, OMatKhau } from './truong-nhap';

const theoDoi = (doi: () => void) => {
  window.addEventListener('hashchange', doi);
  return () => window.removeEventListener('hashchange', doi);
};
const docToken = () => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';

export default function DatLaiMatKhau() {
  const token = useSyncExternalStore(theoDoi, docToken, () => null);
  const [loi, setLoi] = useState('');
  const [xong, setXong] = useState(false);
  const [dangGui, setDangGui] = useState(false);

  async function guiDi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dangGui || !token) return;
    const d = new FormData(e.currentTarget);
    setLoi('');
    setDangGui(true);
    const kq = await datLaiMatKhau(token, String(d.get('matKhau') ?? ''), String(d.get('nhapLai') ?? ''));
    setDangGui(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    setXong(true);
  }

  return (
    <main className={`${styles.cua} ${tv.cua}`} data-tv-surface="2">
      <SnowLayer amount={1.4} size={1.3} />
      <SnowButton corner />
      <div className={`${styles.the} ${tv.the}`} data-tuyet-bot-kinh="">
        <SnowCap inset={10} height={24} />
        <header className={styles.dau}>
          <h1 className={styles.tieuDe}>Đặt mật khẩu mới</h1>
        </header>
        {xong ? (
          <CanhBao loi="" xong="Đã đổi mật khẩu. Đăng nhập bằng mật khẩu mới." />
        ) : token === '' ? (
          <CanhBao loi="Liên kết thiếu mã đặt lại. Mở đúng liên kết trong thư, hoặc yêu cầu thư mới." />
        ) : (
          <form className={styles.form} onSubmit={guiDi} noValidate aria-busy={dangGui}>
            <OMatKhau nhan="Mật khẩu mới" hinh="🔒" name="matKhau" autoComplete="new-password" placeholder={`Tối thiểu ${MAT_KHAU_TOI_THIEU} ký tự`} />
            <OMatKhau nhan="Xác nhận mật khẩu" hinh="🔑" name="nhapLai" autoComplete="new-password" />
            <CanhBao loi={loi} />
            <LofiButton type="submit" variant="primary" size="lg" className={`${styles.nutGui} ${tv.nutChinh}`} loading={dangGui}>
              {dangGui ? 'Đang gửi…' : 'Đổi mật khẩu'}
            </LofiButton>
          </form>
        )}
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
