'use client';

/**
 * PHÒNG QUAN TRẮC — trang chủ của giao diện "Đài thiên văn".
 *
 * Đường chính là CHỮ: "Sổ quan trắc" nêu mọi lối đi bằng liên kết có tên. Màn hẹp hơn 1100 px hoặc thấp hơn 560 px thì
 * thành một danh sách cuộn.
 *
 * Số của người học là THẬT hoặc TRỐNG: chỉ gọi API khi máy đã có phiên (cùng phép chặn với Góc học — `apiFetch` gặp
 * 401 là tự tạo tài khoản khách, nên khách vãng lai không được chạm API).
 *
 * Tự chứa: CSS Module riêng (không rule toàn cục, không phụ thuộc theme), phông ở `public/dai-thien-van/`.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';

import ThemePicker from '@/components/ThemePicker';
import { apiFetch, asList, findEnrollment } from '@/lib/api';
import { dangXuat, loaiTaiKhoan, type LoaiTaiKhoan } from '@/lib/auth-session';
import { completedLessonSet, hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from '@/lib/course-progress';
import {
  baiKeTiep,
  chuyenNeoCu,
  moTaBai,
  neoPhongCu,
  trangThaiOn,
  type BaiTrongKhoa,
} from '@/lib/dai-thien-van/quan-trac';

import './phong-chu.css';
import css from './phong-quan-trac.module.css';

export type PhongQuanTracProps = {
  courseId: string;
  lessonUrl: string;
  bai: BaiTrongKhoa[];
  soKhoa: number;
  tongBai: number;
  feedbackUrl: string | null;
  /** Đường của phòng cũ (Góc học) — nơi còn giữ ôn tập, thành tựu tới khi đài có màn riêng. */
  phongCu: string;
  /** Đường của chính trang này (để biết có phải chuyển neo cũ đi không). */
  duongDai: string;
  /** Lối từ phòng sang các khoá. */
  loiRa: { ten: string; href: string };
};

const LS_HIEU = 'pe-quan-trac-hieu';

function doc(khoa: string): string | null {
  try {
    return localStorage.getItem(khoa);
  } catch {
    return null;
  }
}
function ghi(khoa: string, v: string): void {
  try {
    localStorage.setItem(khoa, v);
  } catch {
    /* lưu trữ bị chặn: chỉ mất sở thích, không hỏng gì */
  }
}

export default function PhongQuanTrac(props: PhongQuanTracProps) {
  const { bai, courseId, lessonUrl, phongCu, duongDai, loiRa } = props;
  /** null = chưa biết (chưa có phiên, hoặc chưa đọc xong). */
  const [daXong, setDaXong] = useState<ReadonlySet<number> | null>(null);
  const [dangDoc, setDangDoc] = useState(false);
  const [taiKhoan, setTaiKhoan] = useState<LoaiTaiKhoan>('khong');
  const [chiDan, setChiDan] = useState(false);

  useEffect(() => {
    const neo = chuyenNeoCu(window.location.hash, phongCu, duongDai);
    if (neo) {
      window.location.replace(neo);
      return;
    }
    let huy = false;
    // Đọc lựa chọn của máy và phiên SAU khi hydrate: máy chủ không có localStorage, đọc lúc render là lệch HTML.
    const access = doc(LS_ACCESS);
    const coPhien = hasStoredSession({
      access,
      legacyRefresh: doc(LS_LEGACY_REFRESH),
      cookie: document.cookie,
    });
    queueMicrotask(() => {
      if (huy) return;
      setTaiKhoan(loaiTaiKhoan(access));
      setChiDan(doc(LS_HIEU) !== '1');
      setDangDoc(coPhien);
    });
    if (coPhien) {
      apiFetch('/api/enrolled')
        .then(async (r) => {
          if (!r.ok) return null;
          const hang = findEnrollment(asList(await r.json(), 'enrolled'), courseId);
          const raw = hang?.completedLessonNumbers;
          return Array.isArray(raw) ? completedLessonSet(raw, bai.length) : new Set<number>();
        })
        .catch(() => null)
        .then((tap) => {
          if (huy) return;
          setDaXong(tap);
          setDangDoc(false);
        });
    }
    return () => {
      huy = true;
    };
  }, [courseId, bai.length, phongCu, duongDai]);

  const ke = baiKeTiep(bai, daXong);
  const hocHref = ke.loai === 'xong' ? '/bookshelf/python' : `${lessonUrl}?lesson=${ke.no - 1}`;
  const nhanBai = ke.loai === 'xong' ? 'Đã xong cả khoá' : ke.loai === 'dau' ? 'Bài đầu tiên' : 'Bài kế tiếp';
  const maBai = ke.loai === 'xong' ? null : ke.bai.code;

  return (
    <main className={css.dai} data-tv-surface="2">
      <div className={css.man}>
        <div className={css.trong}>
          <header className={css.dau}>
            <p className={css.hieu}>
              Programming <span>EDU</span>
            </p>
            <h1 className={css.sr}>Phòng quan trắc</h1>
            <span className={css.gian} />
            <Link className={`${css.nutDau} ${css.chiRong}`} href={phongCu}>
              Góc học
            </Link>
            {/* Đổi giao diện ngay trong đài (cùng công tắc với bảng "Tùy chỉnh" của Góc học); tải lại `/` để máy chủ
                chọn đúng phòng theo cookie. */}
            <ThemePicker
              cheDo={false}
              nhan="Cài đặt"
              lopNut={css.nutDau}
              lopBang={css.bangGiaoDien}
              onDoi={() => window.location.assign('/')}
            />
            {taiKhoan === 'that' ? (
              <button
                type="button"
                className={css.nutDau}
                onClick={() => {
                  void dangXuat().then(() => window.location.reload());
                }}
              >
                Đăng xuất
              </button>
            ) : (
              <>
                <Link className={css.nutDau} href="/login">
                  Đăng nhập
                </Link>
                <Link className={`${css.nutDau} ${css.nutVang}`} href="/register">
                  Tạo tài khoản
                </Link>
              </>
            )}
          </header>

          {/* SỔ QUAN TRẮC đứng đầu nội dung trong DOM; CSS đặt nó thành cột bên phải. */}
          <nav className={css.so} aria-label="Sổ quan trắc">
            <div className={css.soTroi}>
              <h2 className={css.soTen}>Sổ quan trắc</h2>
              <div className={css.ke} aria-live="polite">
                <p className={css.keNhan}>{dangDoc ? 'Đang đọc tiến độ…' : nhanBai}</p>
                {ke.loai === 'xong' ? (
                  <p className={css.keTen}>Không còn bài nào chưa học</p>
                ) : (
                  <>
                    <p className={css.keTen}>
                      {ke.bai.code} · {ke.bai.title}
                    </p>
                    <p className={css.keSo}>{moTaBai(ke.bai)}</p>
                  </>
                )}
              </div>
              <Link className={css.moBai} href={hocHref}>
                {maBai ? `Mở bài ${maBai}` : 'Mở tủ sách'}
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M3 9h11M10 4l5 5-5 5" />
                </svg>
              </Link>
              <span className={css.gian} />
              <ul className={css.ds}>
                <li>
                  <Link className={css.hang} href={loiRa.href}>
                    <span className={css.hangTen}>{loiRa.ten}</span>
                    <span className={css.hangSo}>
                      {props.soKhoa} khoá · {props.tongBai} bài
                    </span>
                  </Link>
                </li>
                <li>
                  <Link className={css.hang} href={neoPhongCu(phongCu, 'practice')}>
                    <span className={css.hangTen}>Ôn tập</span>
                    <span className={css.hangSo}>{trangThaiOn(daXong)}</span>
                  </Link>
                </li>
              </ul>
            </div>
            <ul className={css.soBan}>
              <li>
                <Link className={css.o} href="/bookshelf">
                  Tủ sách
                </Link>
              </li>
              <li>
                <Link className={css.o} href={neoPhongCu(phongCu, 'achievements')}>
                  Thành tựu
                </Link>
              </li>
              <li>
                <Link className={css.o} href="/ide">
                  Bàn thí nghiệm
                </Link>
              </li>
              <li>
                <Link className={css.o} href="/may-tinh">
                  Máy tính
                </Link>
              </li>
              <li>
                {/* Quán Mây là trang tĩnh (public/quan-may), không phải route của app: thẻ <a> thường. */}
                <a className={css.o} href="/quan-may">
                  Quán Mây
                </a>
              </li>
              <li className={css.chiHep}>
                <Link className={css.o} href={phongCu}>
                  Góc học
                </Link>
              </li>
              {props.feedbackUrl ? (
                <li>
                  <a className={css.o} href={props.feedbackUrl} target="_blank" rel="noopener noreferrer">
                    Góp ý
                  </a>
                </li>
              ) : null}
            </ul>
          </nav>

          {chiDan ? (
            <div className={css.chiDan} role="note">
              <span>Bắt đầu: bấm {maBai ? `“Mở bài ${maBai}”` : '“Mở tủ sách”'}.</span>
              <button
                type="button"
                onClick={() => {
                  ghi(LS_HIEU, '1');
                  setChiDan(false);
                }}
              >
                Hiểu rồi
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
