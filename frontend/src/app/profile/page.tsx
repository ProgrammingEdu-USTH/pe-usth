import type { Metadata } from 'next';
import Link from 'next/link';
import LofiPhoneProfile from '@/components/profile/LofiPhoneProfile';
import styles from '@/components/profile/phone-profile.module.css';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Hồ sơ người học — Programming EDU',
  description: 'Xem thông tin tiến độ học tập và bảng xếp hạng trên điện thoại Lofi.',
};

export default function ProfilePage() {
  return (
    <LofiDarkPageShell>
      <main className={styles.profilePageWrap}>
        <h1 className={styles.srOnly}>Hồ sơ người học</h1>
        {/* Nút quay lại trang chủ bàn học. Chính liên kết là nút: trước đây là <button>
            lồng trong <a> (HTML không hợp lệ), và vùng chạm của liên kết chỉ cao 17px. */}
        <header className={styles.backBtnWrap}>
          <Link href="/" className={styles.backLink}>
            <span aria-hidden="true">←</span>
            Quay lại Bàn học
          </Link>
        </header>

        {/* Chiếc điện thoại Lofi hiển thị Hồ sơ người học */}
        <LofiPhoneProfile />
      </main>
    </LofiDarkPageShell>
  );
}
