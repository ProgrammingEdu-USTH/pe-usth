'use client';

import { SO_NGAY_NGHI, chuNgay, type Cup } from '@/lib/cup';
import type { BaiNut } from '@/lib/lo-trinh/tong';
import { daChonHet, nhanDiem } from '@/lib/review-quiz';

import CacCauHoi, { NenMoLai } from '../lo-trinh/CacCauHoi';
import kt from '../lo-trinh/lo-trinh.module.css';
import { useDe } from '../lo-trinh/useDe';

/** Đề lần hai của một cúp. Máy chủ quyết đã tới ngày hay chưa; nút ở đây chỉ hiện khi máy chủ nói làm được. */
export default function LanHai({ cup, bai, onNop }: { cup: Cup; bai: readonly BaiNut[]; onNop: () => void }) {
  const { de, diemDat, chon, chonDapAn, ketQua, khoiDiem, dat, dangGoi, loi, phat, nop } = useDe(
    `/api/courses/python_advanced/cups/${encodeURIComponent(cup.phan)}/generate`,
    onNop,
  );
  const du = de ? daChonHet(chon, de.cauHoi.length) : false;
  const nutLay = (chu: string) => (
    <button type="button" className={kt.ktNut} onClick={() => void phat()} disabled={dangGoi}>
      {dangGoi ? 'Đang lấy đề…' : chu}
    </button>
  );

  return (
    <section className={kt.kiemTra} aria-label="Lần hai">
      <h3>Lần hai</h3>
      {!de && (
        <>
          <p>
            {cup.soCau} câu, không câu nào trùng với lần một. Đúng từ {cup.diemDat} câu thì cúp lên vàng. Làm một mình, không mở lại bài thì mới biết
            mình còn nhớ tới đâu.
          </p>
          {nutLay(cup.luot > 0 ? 'Làm lại lần hai →' : 'Làm lần hai →')}
        </>
      )}
      {de && (
        <>
          {!ketQua && (
            <p>
              {de.cauHoi.length} câu, cần đúng ít nhất {diemDat}. Đề này chỉ nộp được một lần; lỡ đóng trang thì quay lại vẫn gặp đúng đề này.
            </p>
          )}
          <CacCauHoi de={de} chon={chon} onChon={chonDapAn} ketQua={ketQua} khoa={dangGoi} />
          {!ketQua && (
            <button type="button" className={kt.ktNut} onClick={() => void nop()} disabled={dangGoi || !du}>
              {dangGoi ? 'Đang nộp…' : du ? 'Nộp bài →' : 'Chọn hết các câu để nộp'}
            </button>
          )}
          {ketQua && (
            <div ref={khoiDiem} className={kt.ktDiem}>
              <p className={dat ? kt.ktTot : kt.ktChua} role="status">
                <b>{dat ? `Cúp ${cup.ten} đã lên vàng.` : `Chưa đạt: cần ${diemDat} câu đúng.`}</b> {nhanDiem(ketQua)}
                {dat && `, sau ít nhất ${SO_NGAY_NGHI} ngày.`}
              </p>
              {!dat && cup.trang === 'cho' && <p>Cúp bạn đang có vẫn được giữ. Làm lại lần hai được từ {chuNgay(cup.moTu!)}.</p>}
              <NenMoLai ketQua={ketQua} bai={bai} />
            </div>
          )}
        </>
      )}
      {loi && (
        <p className={kt.ktLoi} role="status">
          {loi}
        </p>
      )}
    </section>
  );
}
