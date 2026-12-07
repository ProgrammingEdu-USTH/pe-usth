'use client';

import Link from 'next/link';

import type { DuAn, Manh } from '@/lib/lo-trinh/du-an';
import { NUT_THEO_ID, type BaiNut } from '@/lib/lo-trinh/tong';

import KhungNgan from './KhungNgan';
import styles from './lo-trinh.module.css';

/** Ngăn chi tiết của một mảnh trong kiểu "project ở giữa": đúng các bài của mảnh, hoặc nói thật là chưa có bài. */
export default function NganManh({
  duAn,
  manh,
  bai,
  daHoc,
  onMoNut,
  onDong,
}: {
  duAn: DuAn;
  manh: Manh;
  bai: BaiNut[];
  daHoc: ReadonlySet<string>;
  onMoNut: (id: string) => void;
  onDong: () => void;
}) {
  const xong = bai.filter((b) => daHoc.has(`${b.khoa}:${b.no}`)).length;
  const tiep = bai.find((b) => !daHoc.has(`${b.khoa}:${b.no}`));

  return (
    <KhungNgan khoa={`${duAn.id}/${manh.id}`} tenId="lt-ten-manh" onDong={onDong}>
      <div className={styles.nganDau}>
        <span className={styles.nhanKhoa}>Mảnh của: {duAn.ten}</span>
        <button type="button" className={styles.dongNgan} aria-label="Đóng" onClick={onDong}>
          ✕
        </button>
      </div>
      <h2 id="lt-ten-manh" data-ngan-dau tabIndex={-1}>
        {manh.ten}
      </h2>
      <p className={styles.tienDoNgan}>
        {bai.length ? (
          <>
            <b>
              {xong}/{bai.length} bài
            </b>{' '}
            · cần cho: {manh.tu}
          </>
        ) : (
          <>Cần cho: {manh.tu}</>
        )}
      </p>

      {bai.length > 0 ? (
        <>
          {tiep && (
            <Link className={styles.hocTiep} href={tiep.href}>
              <b>{xong ? 'Học tiếp' : 'Bắt đầu'}</b>
              <span>
                Bài {tiep.no} · {tiep.ten}
              </span>
            </Link>
          )}
          <section className={styles.theBai} aria-label="Bài của mảnh này">
            <h3>★ Các bài của mảnh này</h3>
            <ul>
              {bai.map((b) => (
                <li key={b.href}>
                  <Link href={b.href}>
                    <b>
                      {b.code} · {b.ten}
                    </b>
                    <em className={daHoc.has(`${b.khoa}:${b.no}`) ? styles.daHoc : undefined}>{daHoc.has(`${b.khoa}:${b.no}`) ? '✓ Đã học' : 'Học'}</em>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <section className={styles.theDoc} aria-label="Chưa có bài">
          <h3>Chưa có bài trên Programming EDU</h3>
          <p>Mảnh này cần cho project nhưng nhóm chưa viết bài. Bạn tự học qua tài liệu miễn phí ở bản đồ nghề Backend.</p>
          {manh.nghe && (
            <Link className={styles.hocTiep} href={`/lo-trinh/backend#${manh.nghe}`}>
              <b>Mở tài liệu tự học</b>
              <span>Bản đồ nghề Backend</span>
            </Link>
          )}
        </section>
      )}

      {manh.thucHanh && (
        <section className={styles.theDoc} aria-label="Thực hành theo ngữ cảnh">
          <h3>Thực hành theo ngữ cảnh</h3>
          <ul>
            {manh.thucHanh.map((x) => (
              <li key={x.href}>
                <a href={x.href}>{x.ten}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {manh.nut && (
        <button type="button" className={styles.lienKhoa} onClick={() => onMoNut(manh.nut!)}>
          Xem phần “{NUT_THEO_ID[manh.nut].ten}” trên bản đồ toàn khoá →
        </button>
      )}
    </KhungNgan>
  );
}
