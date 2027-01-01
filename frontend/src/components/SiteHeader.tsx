'use client';

import { usePathname } from 'next/navigation';

import SnowButton from '@/components/snow/SnowButton';
import { isCurrent, navItems } from '@/lib/site-nav';

import styles from './SiteHeader.module.css';

function toggleTheme() {
  const dark = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', dark);
  document.body.classList.toggle('light', !dark);
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
  }
}

export default function SiteHeader({ wide = false }: { wide?: boolean }) {
  const pathname = usePathname() ?? '/';
  const items = navItems(process.env.NEXT_PUBLIC_IDE_ENABLED !== 'off');

  const bar = (
    <header className={wide ? `${styles.bar} ${styles.barWide}` : styles.bar}>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className={styles.brand} href="/" aria-label="Programming EDU — về trang chủ">
        <span className={styles.brandName}>Programming</span>
        {' '}
        <span className={styles.brandAccent}>EDU</span>
      </a>
      <nav className={styles.nav} aria-label="Khu vực chính">
        {items.map((item) => {
          const current = isCurrent(item, pathname);
          return (
            <a
              key={item.href}
              className={current ? `${styles.navLink} ${styles.navCurrent}` : styles.navLink}
              href={item.href}
              aria-current={current ? 'page' : undefined}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
      <SnowButton tone="trang" className={styles.snow} />
      <button
        type="button"
        className={styles.theme}
        onClick={toggleTheme}
        aria-label="Đổi giao diện sáng / tối"
        title="Đổi giao diện"
      >
        <svg className={styles.moon} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
        <svg className={styles.sun} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      </button>
    </header>
  );
  return wide ? <div className={styles.fullBar}>{bar}</div> : bar;
}
