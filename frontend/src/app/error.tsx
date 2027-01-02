'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import PageStyles from '@/components/PageStyles';
import { khoaNhapCuaToi, soBaiTuTruyVan } from '@/lib/nhap-bai';
import { subTuToken, vaiTroTuToken } from '@/lib/phien-token';

import SnowButton from '@/components/snow/SnowButton';
import SnowLayer from '@/components/snow/SnowLayer';
import styles from './error.module.css';

const DUONG_VE = ['/bookshelf', '/'] as const;

function nhapCuaBaiNay(): string[] {
  try {
    const duong = globalThis.location?.pathname ?? '';
    const m = /\/lesson\/([^/?#]+)/.exec(duong);
    if (!m) return [];
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    const access = localStorage.getItem('pe_access');
    const sub = vaiTroTuToken(access) === 'nguoi-dung' ? subTuToken(access) : null;
    if (sub === null) return [];
    return khoaNhapCuaToi(sub, m[1], soBaiTuTruyVan(q.get('lesson') ?? undefined)).filter(
      (k) => localStorage.getItem(k) !== null,
    );
  } catch {
    return [];
  }
}

export default function TrangLoi({ reset }: { error: Error; reset: () => void }) {
  const [nhap, setNhap] = useState<string[]>([]);
  useEffect(() => {
    const id = setTimeout(() => setNhap(nhapCuaBaiNay()), 0);
    return () => clearTimeout(id);
  }, []);

  const xoaNhapRoiTaiLai = () => {
    try {
      for (const k of nhap) localStorage.removeItem(k);
    } catch {
    }
    globalThis.location?.reload();
  };

  return (
    <>
      <PageStyles hrefs={['/static/css/edu-theme.css']} />
      <main className={styles.wrap} data-tv-surface="">
        <SnowLayer tone="trang" avoid={`.${styles.wrap} > :not(canvas, button)`} />
        <SnowButton tone="trang" corner />
        <h1 className={styles.tieuDe}>Trang này vừa gặp lỗi</h1>
        <p className={styles.than}>
          Một phần giao diện không dựng được. Tiến độ đã hoàn thành của bạn nằm
          trên máy chủ nên vẫn còn nguyên — thử lại, hoặc chọn một đường dưới
          đây.
        </p>
        <nav className={styles.hangNut}>
          <button className={styles.nutChinh} type="button" onClick={reset}>
            Thử lại
          </button>
          <Link className={styles.nutPhu} href={DUONG_VE[0]}>
            Về khoá đang học
          </Link>
          <Link className={styles.nutPhu} href={DUONG_VE[1]}>
            Về trang chủ
          </Link>
        </nav>

        {nhap.length > 0 && (
          <div className={styles.nhap}>
            <p className={styles.thanNho}>
              Nếu bấm Thử lại mà vẫn lỗi: bản nháp đã lưu của bài này có thể là
              nguyên nhân. Xoá nó thường mở lại được bài, nhưng{' '}
              <strong>code bạn đang viết trong bài này sẽ mất</strong>.
            </p>
            <button
              className={styles.nutPhu}
              type="button"
              onClick={xoaNhapRoiTaiLai}
            >
              Xoá nháp của bài này rồi tải lại
            </button>
          </div>
        )}
      </main>
    </>
  );
}
