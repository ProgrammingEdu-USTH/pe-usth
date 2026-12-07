'use client';

import Link from 'next/link';

import type { Muc } from '@/lib/lo-trinh/backend';
import type { BaiHoc } from '@/lib/lo-trinh/bai-hoc';
import type { TrangThai } from '@/lib/lo-trinh/tien-do';

import KhungNgan from './KhungNgan';
import styles from './lo-trinh.module.css';

export const NHAN_TRANG_THAI: Record<TrangThai, string> = { dang: 'Đang học', xong: 'Đã xong', bo: 'Bỏ qua' };
const KY_HIEU: Record<TrangThai, string> = { dang: '◐', xong: '✓', bo: '⤼' };

/** Ngăn chi tiết của một mục: giải thích, trạng thái, bài học của mình rồi tới tài liệu miễn phí. */
export default function NganChiTiet({
  muc,
  bai,
  daHoc,
  trangThai,
  khongLuu,
  onDanhDau,
  onDong,
}: {
  muc: Muc;
  bai: BaiHoc[];
  /** Bài đã học thật, theo khoá `courseId:số bài`. */
  daHoc: ReadonlySet<string>;
  trangThai: TrangThai | undefined;
  /** Trình duyệt không cho ghi: nói ra, đừng giả vờ đã lưu. */
  khongLuu: boolean;
  onDanhDau: (t: TrangThai) => void;
  onDong: () => void;
}) {
  const theoKhoa = [...new Set(bai.map((b) => b.tenKhoa))];

  return (
    <KhungNgan khoa={muc.ten} tenId="lt-ten-muc" onDong={onDong}>
        <div className={styles.nganDau}>
          <div className={styles.baNut} role="group" aria-label="Đánh dấu mục này">
            {(Object.keys(NHAN_TRANG_THAI) as TrangThai[]).map((t) => (
              <button key={t} type="button" aria-pressed={trangThai === t} onClick={() => onDanhDau(t)}>
                <span aria-hidden="true">{KY_HIEU[t]}</span> {NHAN_TRANG_THAI[t]}
              </button>
            ))}
          </div>
          <button type="button" className={styles.dongNgan} aria-label="Đóng" onClick={onDong}>
            ✕
          </button>
        </div>
        {khongLuu && <p className={styles.canhBao} role="status">Trình duyệt đang chặn lưu, đánh dấu sẽ mất khi tải lại trang.</p>}
        <h2 id="lt-ten-muc" data-ngan-dau tabIndex={-1}>
          {muc.ten}
        </h2>
        <p>{muc.moTa}</p>

        <section className={styles.theBai} aria-label="Học trên Programming EDU">
          <h3>★ Học trên Programming EDU</h3>
          {bai.length === 0 && <p className={styles.chuaCo}>Chưa có bài trên Programming EDU cho mục này. Bạn học qua tài liệu bên dưới.</p>}
          {theoKhoa.map((khoa) => (
            <div key={khoa} className={styles.nhomBai}>
              <h4>Khoá {khoa}</h4>
              <ul>
                {bai
                  .filter((b) => b.tenKhoa === khoa)
                  .map((b) => {
                    const xong = daHoc.has(`${b.khoa}:${b.no}`);
                    return (
                      <li key={b.href}>
                        <Link href={b.href}>
                          <b>
                            Bài {b.no} · {b.ten}
                          </b>
                          <em className={xong ? styles.daHoc : undefined}>{xong ? '✓ Đã học' : 'Học'}</em>
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </section>

        <section className={styles.theDoc} aria-label="Đọc thêm miễn phí">
          <h3>♥ Đọc thêm miễn phí</h3>
          <ul>
            {muc.doc.map(([ten, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer">
                  {ten} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
    </KhungNgan>
  );
}
