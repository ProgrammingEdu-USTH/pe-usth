'use client';

import { SO_NGAY_NGHI, chuNgay, type Cup } from '@/lib/cup';
import { daChonHet, nhanDiem } from '@/lib/review-quiz';
import type { BaiNut } from '@/lib/lo-trinh/tong';
import type { VungNut } from '@/lib/lo-trinh/vung';

import CacCauHoi, { NenMoLai } from './CacCauHoi';
import styles from './lo-trinh.module.css';
import { useDe } from './useDe';

export default function KiemTraPhan({
  unit,
  vung,
  coPhien,
  onNop,
  bai = [],
  cup,
}: {
  unit: string;
  vung: VungNut | undefined;
  coPhien: boolean | null;
  onNop: () => void;
  bai?: readonly BaiNut[];
  cup?: Cup;
}) {
  const { de, diemDat, chon, chonDapAn, ketQua, khoiDiem, dat, dangGoi, loi, phat, nop, dong } = useDe(
    `/api/courses/python_advanced/module-tests/${encodeURIComponent(unit)}/generate`,
    onNop,
  );

  if (!de && coPhien === false) {
    return (
      <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
        <h3>Kiểm tra cuối phần</h3>
        <p>Cần có tài khoản để làm bài kiểm tra. Học thử một bài là có tài khoản khách, rồi quay lại đây.</p>
      </section>
    );
  }
  if (!de && coPhien === true && !vung) {
    return (
      <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
        <h3>Kiểm tra cuối phần</h3>
        <p>Bài kiểm tra chưa sẵn sàng trên máy chủ. Thử tải lại trang sau ít phút.</p>
      </section>
    );
  }
  if (!de && vung && !vung.coDe) {
    return (
      <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
        <h3>Kiểm tra cuối phần</h3>
        <p>Phần này chưa có bài kiểm tra: kho câu hỏi chưa có bài nào của phần này.</p>
      </section>
    );
  }

  return (
    <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
      <h3>Kiểm tra cuối phần</h3>
      {!de && (
        <>
          <p>
            {vung ? `${vung.soCau} câu` : 'Một đề'}, chấm ở máy chủ. Đúng từ {vung ? vung.diemDat : '…'} câu thì {cup ? 'bạn có cúp này' : 'phần này được đánh dấu “đã vững”'}.
            Chưa học cũng làm được: đây là bài kiểm tra đầu vào để nhảy cóc. Không cộng XP, và bài học vẫn mở như cũ.
          </p>
          {vung?.daVung && vung.tot && (
            <p className={styles.ktTot}>
              <b>✓ Bạn đã vững phần này</b> (tốt nhất {vung.tot.diem}/{vung.tot.tong}, {vung.luot} lần làm). Làm lại không làm mất dấu này.
            </p>
          )}
          {!vung?.daVung && vung && vung.luot > 0 && vung.tot && (
            <p>
              Đã làm {vung.luot} lần, tốt nhất {vung.tot.diem}/{vung.tot.tong}.
            </p>
          )}
          <button type="button" className={styles.ktNut} onClick={() => void phat()} disabled={dangGoi || coPhien === null}>
            {dangGoi ? 'Đang lấy đề…' : vung?.daVung ? 'Làm lại một đề khác →' : 'Làm bài kiểm tra →'}
          </button>
        </>
      )}

      {de && (
        <>
          {!ketQua && (
            <p>
              {de.cauHoi.length} câu. Cần đúng ít nhất {diemDat} câu. Mỗi đề chỉ nộp được một lần.
            </p>
          )}
          <CacCauHoi de={de} chon={chon} onChon={chonDapAn} ketQua={ketQua} khoa={dangGoi} />

          {!ketQua && (
            <button type="button" className={styles.ktNut} onClick={() => void nop()} disabled={dangGoi || !daChonHet(chon, de.cauHoi.length)}>
              {dangGoi ? 'Đang nộp…' : daChonHet(chon, de.cauHoi.length) ? 'Nộp bài →' : 'Chọn hết các câu để nộp'}
            </button>
          )}
          {ketQua && (
            <>
              <div ref={khoiDiem} className={styles.ktDiem}>
                <p className={dat ? styles.ktTot : styles.ktChua} role="status">
                  <b>{dat ? (cup ? `Bạn có cúp ${cup.ten}.` : '✓ Đạt! Phần này đã vững.') : `Chưa đạt: cần ${diemDat} câu đúng.`}</b> {nhanDiem(ketQua)}
                </p>
                {dat && cup?.trang === 'cho' && (
                  <p>Từ {chuNgay(cup.moTu!)}, đạt thêm một đề khác thì cúp lên vàng. {SO_NGAY_NGHI} ngày đó cứ học tiếp phần khác.</p>
                )}
                <NenMoLai ketQua={ketQua} bai={bai} />
              </div>
              <button type="button" className={styles.ktNut} onClick={() => void phat()} disabled={dangGoi}>
                {dangGoi ? 'Đang lấy đề…' : dat ? 'Làm một đề khác' : 'Làm lại với đề khác →'}
              </button>
              <button type="button" className={styles.ktPhu} onClick={dong}>
                Xong
              </button>
            </>
          )}
        </>
      )}
      {loi && <p className={styles.ktLoi} role="status">{loi}</p>}
    </section>
  );
}
