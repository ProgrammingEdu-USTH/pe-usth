'use client';

import { useCallback, useState } from 'react';
import posthog from 'posthog-js';

import { apiFetch } from '@/lib/api';
import {
  daChonHet, docDe, docKetQua, goiDapAn, nhanDiem, thongDiepLoi, viTriDung, type DeOn, type KetQuaCham,
} from '@/lib/review-quiz';
import type { VungNut } from '@/lib/lo-trinh/vung';

import styles from './lo-trinh.module.css';

async function goi(path: string, init?: RequestInit): Promise<{ ok: boolean; body: unknown; loi: string }> {
  try {
    const res = await apiFetch(path, init);
    const body: unknown = await res.json().catch(() => null);
    return res.ok ? { ok: true, body, loi: '' } : { ok: false, body, loi: thongDiepLoi(body, res.status) };
  } catch {
    return { ok: false, body: null, loi: 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.' };
  }
}

/**
 * Bài kiểm tra cuối phần của một nút Python: đề rút ở máy chủ, chấm ở máy chủ, đạt thì phần đó "đã vững".
 * Không cần học trước (kiểm tra đầu vào để nhảy cóc) và không cộng XP. Không lưu đề đang làm dở: tải lại trang thì
 * lấy đề khác, hàng cũ ở máy chủ chỉ nằm yên ở trạng thái "đã phát".
 */
export default function KiemTraPhan({
  unit,
  vung,
  coPhien,
  onNop,
}: {
  unit: string;
  vung: VungNut | undefined;
  coPhien: boolean | null;
  /** Gọi sau khi nộp được, để trang đọc lại trạng thái "đã vững". */
  onNop: () => void;
}) {
  const [de, setDe] = useState<DeOn | null>(null);
  const [diemDat, setDiemDat] = useState(0);
  const [chon, setChon] = useState<Array<number | null>>([]);
  const [ketQua, setKetQua] = useState<KetQuaCham | null>(null);
  const [dangGoi, setDangGoi] = useState(false);
  const [loi, setLoi] = useState('');

  const phat = useCallback(async () => {
    setDangGoi(true);
    setLoi('');
    const r = await goi(`/api/courses/python_advanced/module-tests/${encodeURIComponent(unit)}/generate`, { method: 'POST' });
    setDangGoi(false);
    if (!r.ok) return setLoi(r.loi);
    const d = docDe(r.body);
    const dat = (r.body as { pass_mark?: unknown } | null)?.pass_mark;
    if (!d || typeof dat !== 'number') return setLoi('Máy chủ trả về một đề không đọc được. Thử lại sau.');
    setDe(d);
    setDiemDat(dat);
    setChon(d.cauHoi.map(() => null));
    setKetQua(null);
    posthog.capture('module_test_started', { unit, question_count: d.cauHoi.length });
  }, [unit]);

  const nop = useCallback(async () => {
    if (!de) return;
    setDangGoi(true);
    setLoi('');
    const r = await goi(`/api/quizzes/${de.quizId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: goiDapAn(chon, de.cauHoi.length) }),
    });
    setDangGoi(false);
    if (!r.ok) return setLoi(r.loi);
    const kq = docKetQua(r.body);
    if (!kq) return setLoi('Đã nộp nhưng không đọc được kết quả. Tải lại trang để xem lại.');
    setKetQua(kq);
    posthog.capture('module_test_submitted', {
      unit,
      score: kq.diem,
      total: kq.tong,
      passed: kq.diem >= diemDat,
    });
    onNop();
  }, [chon, de, diemDat, onNop, unit]);

  if (!de && coPhien === false) {
    return (
      <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
        <h3>Kiểm tra cuối phần</h3>
        <p>Cần có tài khoản để làm bài kiểm tra. Học thử một bài là có tài khoản khách, rồi quay lại đây.</p>
      </section>
    );
  }
  /* Có phiên mà máy chủ không báo gì về phần này: máy chủ chưa có bài kiểm tra (bản cũ), hoặc đang lỗi. Nói thật, đừng
     hiện một nút chắc chắn trả 404. */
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

  const dat = ketQua ? ketQua.diem >= diemDat : false;
  return (
    <section className={styles.kiemTra} aria-label="Kiểm tra cuối phần">
      <h3>Kiểm tra cuối phần</h3>
      {!de && (
        <>
          <p>
            {vung ? `${vung.soCau} câu` : 'Một đề'}, chấm ở máy chủ. Đúng từ {vung ? vung.diemDat : '…'} câu thì phần này được đánh dấu “đã vững”.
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
          {de.cauHoi.map((q, i) => {
            const ct = ketQua?.chiTiet[i];
            const dung = ct ? viTriDung(ct.correct, q.options) : null;
            return (
              <div className={styles.ktCau} key={`${q.index}-${i}`}>
                <p className={styles.ktDeBai}>
                  <span>
                    Câu {i + 1}/{de.cauHoi.length}
                  </span>
                  {q.question}
                </p>
                <div role="group" aria-label={`Câu ${i + 1}`} className={styles.ktPhuongAn}>
                  {q.options.map((o, j) => {
                    const daChon = chon[i] === j;
                    const lop = [styles.ktChon, ketQua ? (dung === j ? styles.ktDung : daChon ? styles.ktSai : '') : daChon ? styles.ktDaChon : ''];
                    return (
                      <label className={lop.join(' ')} key={j}>
                        <input
                          type="radio"
                          name={`kt-${de.quizId}-${i}`}
                          checked={daChon}
                          disabled={Boolean(ketQua) || dangGoi}
                          onChange={() => setChon((truoc) => { const sau = [...truoc]; sau[i] = j; return sau; })}
                        />
                        <span>{o}</span>
                      </label>
                    );
                  })}
                </div>
                {ct?.giaiThich && <p className={styles.ktGiaiThich}>{ct.giaiThich}</p>}
              </div>
            );
          })}

          {!ketQua && (
            <button type="button" className={styles.ktNut} onClick={() => void nop()} disabled={dangGoi || !daChonHet(chon, de.cauHoi.length)}>
              {dangGoi ? 'Đang nộp…' : daChonHet(chon, de.cauHoi.length) ? 'Nộp bài →' : 'Chọn hết các câu để nộp'}
            </button>
          )}
          {ketQua && (
            <>
              <p className={dat ? styles.ktTot : styles.ktChua} role="status">
                <b>{dat ? '✓ Đạt! Phần này đã vững.' : `Chưa đạt: cần ${diemDat} câu đúng.`}</b> {nhanDiem(ketQua)}
              </p>
              <button type="button" className={styles.ktNut} onClick={() => void phat()} disabled={dangGoi}>
                {dangGoi ? 'Đang lấy đề…' : dat ? 'Làm một đề khác' : 'Làm lại với đề khác →'}
              </button>
              <button type="button" className={styles.ktPhu} onClick={() => { setDe(null); setKetQua(null); }}>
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
