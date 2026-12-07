'use client';

import Link from 'next/link';

import { NUT_THEO_ID, TEN_KHOA, hocSongSong, moDuongToi, type BaiNut, type KhoaTong, type NutTong, type TienDoNut } from '@/lib/lo-trinh/tong';

import type { VungNut } from '@/lib/lo-trinh/vung';

import KhungNgan from './KhungNgan';
import KiemTraPhan from './KiemTraPhan';
import styles from './lo-trinh.module.css';

/** Trang tủ sách của từng khoá (xem bookshelf-catalog.ts). */
const TRANG_KHOA: Record<KhoaTong, string> = {
  python_advanced: '/bookshelf/python',
  database: '/bookshelf/sql',
  database_advanced: '/bookshelf/database-advanced',
  machine_learning: '/bookshelf/machine-learning',
};
const NHAN_TT = { chua: 'Chưa học', dang: 'Đang học', xong: 'Đã xong' } as const;

function Nhom({ ten, ghiChu, ids, tien, onMo }: { ten: string; ghiChu?: string; ids: string[]; tien: Readonly<Record<string, TienDoNut>>; onMo: (id: string) => void }) {
  if (!ids.length) return null;
  return (
    <div className={styles.nhomLienQuan}>
      <h4>
        {ten}
        {ghiChu && <small> · {ghiChu}</small>}
      </h4>
      <ul>
        {ids.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={`${styles.chipNut} ${styles[`chip_${tien[id]?.trangThai ?? 'chua'}`]}`}
              onClick={() => onMo(id)}
              aria-label={`${NUT_THEO_ID[id].ten}, ${NHAN_TT[tien[id]?.trangThai ?? 'chua']}. Mở phần này`}
            >
              {NUT_THEO_ID[id].ten}
              <span aria-hidden="true">{tien[id]?.trangThai === 'xong' ? ' ✓' : ''}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ngăn chi tiết của một nút trên bản đồ toàn khoá: làm được gì, học trước/song song/tiếp theo, bài và thực hành. */
export default function NganNut({
  nut,
  bai,
  daHoc,
  tien,
  goiY,
  vung,
  coPhien,
  onNopKiemTra,
  onMo,
  onDong,
}: {
  nut: NutTong;
  bai: BaiNut[];
  daHoc: ReadonlySet<string>;
  tien: Readonly<Record<string, TienDoNut>>;
  goiY: ReadonlySet<string>;
  /** Trạng thái "đã vững" của phần này (chỉ khoá Python có). */
  vung: VungNut | undefined;
  coPhien: boolean | null;
  onNopKiemTra: () => void;
  onMo: (id: string) => void;
  onDong: () => void;
}) {
  const t = tien[nut.id] ?? { xong: 0, tong: bai.length, trangThai: 'chua' as const };
  const tiep = bai.find((b) => !daHoc.has(`${b.khoa}:${b.no}`));
  const dau = bai[0];

  return (
    <KhungNgan khoa={nut.id} tenId="lt-ten-nut" onDong={onDong}>
      <div className={styles.nganDau}>
        <span className={styles.nhanKhoa}>{TEN_KHOA[nut.khoa]}</span>
        <button type="button" className={styles.dongNgan} aria-label="Đóng" onClick={onDong}>
          ✕
        </button>
      </div>
      <h2 id="lt-ten-nut" data-ngan-dau tabIndex={-1}>
        {nut.ten}
      </h2>
      <p className={styles.tienDoNgan}>
        <b>
          {t.xong}/{t.tong} bài
        </b>{' '}
        · {NHAN_TT[t.trangThai]}
        {t.vung && <em> · đã vững</em>}
        {goiY.has(nut.id) && t.trangThai !== 'xong' && <em> · gợi ý học tiếp</em>}
      </p>
      <p>{nut.moTa}</p>

      {tiep || dau ? (
        <Link className={styles.hocTiep} href={(tiep ?? dau).href}>
          <b>{tiep ? (t.xong ? 'Học tiếp' : 'Bắt đầu') : 'Ôn lại'}</b>
          <span>
            Bài {(tiep ?? dau).no} · {(tiep ?? dau).ten}
          </span>
        </Link>
      ) : null}

      <section className={styles.theBai} aria-label="Học xong bạn làm được">
        <h3>★ Học xong bạn làm được</h3>
        <ul className={styles.lamDuoc}>
          {nut.ketQua.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </section>

      <section className={styles.theLienQuan} aria-label="Quan hệ với các phần khác">
        <Nhom ten="Cần học trước" ids={[...nut.can]} tien={tien} onMo={onMo} />
        <Nhom ten="Nên biết trước" ids={[...(nut.nen ?? [])]} tien={tien} onMo={onMo} />
        <Nhom ten="Học song song với" ghiChu="không phần nào cần phần nào" ids={hocSongSong(nut.id)} tien={tien} onMo={onMo} />
        <Nhom ten="Mở đường tới" ids={moDuongToi(nut.id)} tien={tien} onMo={onMo} />
        {!nut.can.length && !(nut.nen ?? []).length && <p className={styles.chuaCo}>Đây là điểm vào: bạn có thể bắt đầu ngay, không cần học gì trước.</p>}
      </section>

      {nut.thucHanh && (
        <section className={styles.theDoc} aria-label="Thực hành theo ngữ cảnh">
          <h3>Thực hành theo ngữ cảnh</h3>
          <ul>
            {nut.thucHanh.map((x) => (
              <li key={x.href}>
                <a href={x.href}>{x.ten}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className={styles.dsBai}>
        <summary>Danh sách {bai.length} bài của phần này</summary>
        <ol>
          {bai.map((b) => (
            <li key={b.href}>
              <Link href={b.href}>
                <span>
                  Bài {b.no} · {b.ten}
                </span>
                {daHoc.has(`${b.khoa}:${b.no}`) && <em className={styles.daHoc}>✓</em>}
              </Link>
            </li>
          ))}
        </ol>
      </details>

      {nut.khoa === 'python_advanced' ? (
        <KiemTraPhan unit={nut.id} vung={vung} coPhien={coPhien} onNop={onNopKiemTra} />
      ) : (
        <p className={styles.sapCoDong}>
          <b>Kiểm tra cuối phần</b> · sắp có cho khoá {TEN_KHOA[nut.khoa]}. Hiện chỉ khoá Python có bộ câu hỏi chấm ở máy chủ.
        </p>
      )}
      <Link className={styles.lienKhoa} href={TRANG_KHOA[nut.khoa]}>
        Mở cả khoá {TEN_KHOA[nut.khoa]} trên tủ sách →
      </Link>
    </KhungNgan>
  );
}
