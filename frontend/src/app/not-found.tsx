import Link from 'next/link';

import PageStyles from '@/components/PageStyles';

import SnowButton from '@/components/snow/SnowButton';
import SnowLayer from '@/components/snow/SnowLayer';
import styles from './not-found.module.css';

const DUONG_VE = ['/bookshelf', '/'] as const;

export default function NotFound() {
  return (
    <>
      <PageStyles hrefs={['/static/css/edu-theme.css']} />
      <main className={styles.wrap} data-tv-surface="">
        <SnowLayer tone="trang" avoid={`.${styles.wrap} > :not(canvas, button)`} />
        <SnowButton tone="trang" corner />
        <p className={styles.ma}>404</p>
        <h1 className={styles.tieuDe}>Không có trang này</h1>
        <p className={styles.than}>
          Đường dẫn bạn vừa mở không còn, hoặc chưa bao giờ có. Tiến độ học của
          bạn vẫn còn nguyên — chọn một đường dưới đây để học tiếp.
        </p>
        <nav className={styles.hangNut}>
          <Link className={styles.nutChinh} href={DUONG_VE[0]}>
            Về khoá đang học
          </Link>
          <Link className={styles.nutPhu} href={DUONG_VE[1]}>
            Về trang chủ
          </Link>
        </nav>
      </main>
    </>
  );
}
