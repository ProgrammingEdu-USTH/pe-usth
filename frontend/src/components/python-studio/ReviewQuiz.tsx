'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import LoiMoiDangNhap from '@/components/auth/LoiMoiDangNhap';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import { apiFetch } from '@/lib/api';
import { vaiTro } from '@/lib/auth-session';
import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { toCodeLines } from '@/lib/py-highlight';
import { tachDeVaCode } from '@/lib/studio-lesson';
import {
  apDungChon,
  cauCuaCong,
  daChonHet,
  docDe,
  docDeDangLam,
  docDeKhoiPhuc,
  docKetQua,
  docTrangThai,
  ghiDeDangLam,
  goiDapAn,
  nhanDiem,
  soCauTrongDe,
  thongDiepLoi,
  viTriDung,
  xoaDeDangLam,
  type DeOn,
  type KetQuaCham,
  type TrangThaiDeOn,
} from '@/lib/review-quiz';

import c from './review-quiz.module.css';

async function goi(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; body: unknown; loi: string }> {
  try {
    const res = await apiFetch(path, init);
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, body, loi: thongDiepLoi(body, res.status) };
    return { ok: true, body, loi: '' };
  } catch {
    return { ok: false, body: null, loi: 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.' };
  }
}

const khongTheoDoi = () => () => {};

export default function ReviewQuiz({ courseId }: { courseId: string }) {
  const khach = useSyncExternalStore(khongTheoDoi, () => vaiTro() === 'khach', () => false);
  if (khach) return <LoiMoiDangNhap tinhNang="de-on" tieuDe="Đề ôn tập" />;
  return <ReviewQuizThat courseId={courseId} />;
}

function ReviewQuizThat({ courseId }: { courseId: string }) {
  const [trangThai, setTrangThai] = useState<TrangThaiDeOn | null>(null);
  const [dangDoc, setDangDoc] = useState(true);
  const [de, setDe] = useState<DeOn | null>(null);
  const [chon, setChon] = useState<Array<number | null>>([]);
  const [ketQua, setKetQua] = useState<KetQuaCham | null>(null);
  const [dangGoi, setDangGoi] = useState(false);
  const [loi, setLoi] = useState('');
  const [lucPhat, setLucPhat] = useState(0);
  const [daNop, setDaNop] = useState<{ diem: number; tong: number } | null>(null);

  const khoa = encodeURIComponent(courseId);

  useEffect(() => {
    let song = true;
    const luu = docDeDangLam(courseId);
    void (async () => {
      const [rTt, rDe] = await Promise.all([
        goi(`/api/courses/${khoa}/quiz/status`),
        luu ? goi(`/api/quizzes/${luu.quizId}`) : Promise.resolve(null),
      ]);
      if (!song) return;
      if (!rTt.ok) setLoi(rTt.loi);
      else setTrangThai(docTrangThai(rTt.body));

      if (luu && rDe) {
        const kp = rDe.ok ? docDeKhoiPhuc(rDe.body) : null;
        if (!kp) {
          xoaDeDangLam(courseId);
        } else if (kp.loai === 'daNop') {
          xoaDeDangLam(courseId);
          setDaNop({ diem: kp.diem, tong: kp.tong });
        } else {
          setDe(kp.de);
          setChon(apDungChon(kp.de, luu.chon));
          setLucPhat(luu.luc);
        }
      }
      setDangDoc(false);
    })();
    return () => {
      song = false;
    };
  }, [courseId, khoa]);

  useEffect(() => {
    if (!de || ketQua) return;
    ghiDeDangLam(courseId, { quizId: de.quizId, luc: lucPhat, chon });
  }, [courseId, de, chon, ketQua, lucPhat]);

  const phatDe = useCallback(async () => {
    setDangGoi(true);
    setLoi('');
    const r = await goi(`/api/courses/${khoa}/quiz/generate-review`, { method: 'POST' });
    setDangGoi(false);
    if (!r.ok) return setLoi(r.loi);
    const d = docDe(r.body);
    if (!d) return setLoi('Máy chủ trả về một đề không đọc được. Thử lại sau.');
    setDe(d);
    setChon(d.cauHoi.map(() => null));
    setKetQua(null);
    setDaNop(null);
    setLucPhat(Date.now());
  }, [khoa]);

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
    xoaDeDangLam(courseId);
    if (!r.ok) return setLoi(r.loi);
    const kq = docKetQua(r.body);
    if (!kq) return setLoi('Đã nộp nhưng không đọc được kết quả. Tải lại trang để xem lại.');
    setKetQua(kq);
  }, [chon, courseId, de]);

  const diemRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ketQua) keoVaoMan(diemRef.current, { tuDau: true });
  }, [ketQua]);

  if (dangDoc) {
    return (
      <section className={c.hop} aria-busy="true">
        <h3 className={c.tieuDe}>
          <span aria-hidden="true">📝</span> Đề ôn tập
        </h3>
        <p className={c.moTa}>Đang xem bạn đã mở được đề ôn chưa…</p>
      </section>
    );
  }

  return (
    <section className={c.hop}>
      <h3 className={c.tieuDe}>
        <span aria-hidden="true">📝</span> Đề ôn tập · chấm ở máy chủ
      </h3>

      {!de && daNop && (
        <p className={c.moTa}>
          Đề ôn lần trước bạn đã nộp xong — {daNop.diem}/{daNop.tong} câu đúng. Mỗi đề chỉ
          nộp được một lần, nên lần này là một đề mới.
        </p>
      )}

      {!de && trangThai && <p className={c.moTa}>{cauCuaCong(trangThai)}</p>}
      {!de && trangThai?.moDuoc && (
        <button type="button" className={c.nut} onClick={() => void phatDe()} disabled={dangGoi}>
          {dangGoi ? 'Đang lấy đề…' : `Làm đề ôn ${soCauTrongDe(trangThai.soCau)} câu →`}
        </button>
      )}

      {de && (
        <>
          {!ketQua && (
            <p className={c.moTa}>
              {de.cauHoi.length} câu. Đáp án do máy chủ chấm, và mỗi đề chỉ nộp được MỘT lần.
            </p>
          )}
          {ketQua && (
            <div ref={diemRef} role="status">
              <p className={c.diem}>
                <span aria-hidden="true">🎯</span> {nhanDiem(ketQua)}
              </p>
              <p className={c.ghiChu}>
                Điểm này không vào XP của bài và không thay điểm bài học — nó là đề ôn.
                Mỗi đề chỉ nộp một lần; cuối đề có nút lấy một đề mới.
              </p>
            </div>
          )}
          {de.cauHoi.map((q, i) => {
            const { de: cauHoi, code } = tachDeVaCode(q.question);
            const ct = ketQua?.chiTiet[i];
            const dung = ct ? viTriDung(ct.correct, q.options) : null;
            return (
              <div className={c.cau} key={`${q.index}-${i}`}>
                <p className={c.deBai}>
                  <span className={c.soCau}>
                    Câu {i + 1}/{de.cauHoi.length}
                  </span>
                  {withInlineCode(cauHoi)}
                </p>
                {code && <CodeBlock filename="python" langTag="đoạn code của câu hỏi" lines={toCodeLines(code)} />}
                <div className={c.danhPhuongAn} role="group" aria-label={`Câu ${i + 1}`}>
                  {q.options.map((o, j) => {
                    const daChon = chon[i] === j;
                    const lop = [c.phuongAn];
                    if (ketQua) {
                      if (dung === j) lop.push(c.laDung);
                      else if (daChon) lop.push(c.laSai);
                    } else if (daChon) lop.push(c.daChon);
                    return (
                      <label className={lop.join(' ')} key={j}>
                        <input
                          type="radio"
                          name={`de-${de.quizId}-cau-${i}`}
                          checked={daChon}
                          disabled={Boolean(ketQua) || dangGoi}
                          onChange={() =>
                            setChon((truoc) => {
                              const sau = [...truoc];
                              sau[i] = j;
                              return sau;
                            })
                          }
                        />
                        <span>{withInlineCode(o)}</span>
                      </label>
                    );
                  })}
                </div>
                {ct?.giaiThich && <p className={c.giaiThich}>{ct.giaiThich}</p>}
              </div>
            );
          })}

          {!ketQua && (
            <button
              type="button"
              className={c.nut}
              onClick={() => void nop()}
              disabled={dangGoi || !daChonHet(chon, de.cauHoi.length)}
            >
              {dangGoi
                ? 'Đang nộp…'
                : daChonHet(chon, de.cauHoi.length)
                  ? 'Nộp đề →'
                  : 'Chọn hết các câu để nộp'}
            </button>
          )}

          {ketQua && (
            <button type="button" className={c.nutPhu} onClick={() => void phatDe()} disabled={dangGoi}>
              {dangGoi ? 'Đang lấy đề…' : 'Lấy đề ôn khác'}
            </button>
          )}
        </>
      )}

      {loi && (
        <p className={c.loi} role="status">
          {loi}
        </p>
      )}
    </section>
  );
}
