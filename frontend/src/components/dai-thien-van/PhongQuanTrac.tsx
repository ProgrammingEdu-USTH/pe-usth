'use client';

/**
 * PHÒNG QUAN TRẮC — trang chủ của giao diện "Đài thiên văn".
 *
 * Cảnh làm điều hướng, nhưng đường chính là CHỮ: "Sổ quan trắc" đứng TRƯỚC cảnh trong DOM (thứ tự Tab có nghĩa), mỗi
 * vật bấm được là một liên kết thật mang tên đích, tên LUÔN hiện (phản hồi 17/11: người mới không biết vật nào bấm
 * được). Màn hẹp hơn 1100 px hoặc thấp hơn 560 px dùng danh sách làm chính, tranh chỉ trang trí.
 *
 * Số của người học là THẬT hoặc TRỐNG: chỉ gọi API khi máy đã có phiên (cùng phép chặn với Góc học — `apiFetch` gặp
 * 401 là tự tạo tài khoản khách, nên khách vãng lai không được chạm API).
 *
 * Tự chứa: CSS Module riêng (không rule toàn cục, không phụ thuộc theme), ảnh + phông ở `public/dai-thien-van/`.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

import ThemePicker from '@/components/ThemePicker';
import { apiFetch, asList, findEnrollment } from '@/lib/api';
import { dangXuat, loaiTaiKhoan, type LoaiTaiKhoan } from '@/lib/auth-session';
import { completedLessonSet, hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from '@/lib/course-progress';
import {
  baiKeTiep,
  chuyenNeoCu,
  moTaBai,
  neoPhongCu,
  thoiGianDay,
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
  /** Lối từ phòng sang các khoá: đích của khung cửa sổ và ống kính. */
  loiRa: { ten: string; href: string };
};

const LS_HIEU = 'pe-quan-trac-hieu';
const LS_TINH = 'pe-quan-trac-tinh';
const SS_DA_DAY = 'pe-quan-trac-da-day';

const A = '/dai-thien-van';

function doc(kho: 'local' | 'session', khoa: string): string | null {
  try {
    return (kho === 'local' ? localStorage : sessionStorage).getItem(khoa);
  } catch {
    return null;
  }
}
function ghi(kho: 'local' | 'session', khoa: string, v: string): void {
  try {
    (kho === 'local' ? localStorage : sessionStorage).setItem(khoa, v);
  } catch {
    /* lưu trữ bị chặn: chỉ mất sở thích, không hỏng gì */
  }
}

/** Toạ độ trong sân khấu 1440 × 684 của bản vẽ; CSS nhân với đơn vị `--u`. */
const o = (x: number, y: number, w?: number, h?: number) =>
  ({ '--x': x, '--y': y, '--w': w ?? 0, '--h': h ?? 0 }) as CSSProperties;

export default function PhongQuanTrac(props: PhongQuanTracProps) {
  const { bai, courseId, lessonUrl, phongCu, duongDai, loiRa } = props;
  const router = useRouter();
  /** null = chưa biết (chưa có phiên, hoặc chưa đọc xong). */
  const [daXong, setDaXong] = useState<ReadonlySet<number> | null>(null);
  const [dangDoc, setDangDoc] = useState(false);
  const [taiKhoan, setTaiKhoan] = useState<LoaiTaiKhoan>('khong');
  const [tinh, setTinh] = useState(false);
  const [chiDan, setChiDan] = useState(false);
  const [day, setDay] = useState<number | null>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const neo = chuyenNeoCu(window.location.hash, phongCu, duongDai);
    if (neo) {
      window.location.replace(neo);
      return;
    }
    let huy = false;
    // Đọc lựa chọn của máy và phiên SAU khi hydrate: máy chủ không có localStorage, đọc lúc render là lệch HTML.
    const access = doc('local', LS_ACCESS);
    const coPhien = hasStoredSession({
      access,
      legacyRefresh: doc('local', LS_LEGACY_REFRESH),
      cookie: document.cookie,
    });
    queueMicrotask(() => {
      if (huy) return;
      setTaiKhoan(loaiTaiKhoan(access));
      setTinh(doc('local', LS_TINH) === '1');
      setChiDan(doc('local', LS_HIEU) !== '1');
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

  // Đang đứng ở đài mà neo đổi (liên kết `/#practice` khi đài là trang chủ) thì trang không tải lại: phải nghe riêng,
  // không thì bấm mà không đi đâu (e2e đo 30/11).
  useEffect(() => {
    const chuyen = () => {
      const neo = chuyenNeoCu(window.location.hash, phongCu, duongDai);
      if (neo) window.location.replace(neo);
    };
    window.addEventListener('hashchange', chuyen);
    return () => window.removeEventListener('hashchange', chuyen);
  }, [phongCu, duongDai]);

  // Quay lại bằng nút Back (bfcache) thì phòng phải về trạng thái đứng yên.
  useEffect(() => {
    const ve = () => setDay(null);
    window.addEventListener('pageshow', ve);
    return () => {
      window.removeEventListener('pageshow', ve);
      if (hen.current) clearTimeout(hen.current);
    };
  }, []);

  // Esc giữa cú đẩy: tới đích NGAY (không văng ngược về đâu).
  useEffect(() => {
    if (day === null) return;
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hen.current) clearTimeout(hen.current);
      router.push(loiRa.href);
    };
    document.addEventListener('keydown', phim);
    return () => document.removeEventListener('keydown', phim);
  }, [day, router, loiRa.href]);

  const dayQuaCua = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const dungYen =
      tinh ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(max-width: 1099px), (max-height: 559px)').matches;
    if (dungYen) return;
    e.preventDefault();
    if (day !== null) {
      if (hen.current) clearTimeout(hen.current);
      router.push(loiRa.href);
      return;
    }
    const ms = thoiGianDay(doc('session', SS_DA_DAY) === '1');
    ghi('session', SS_DA_DAY, '1');
    router.prefetch(loiRa.href);
    setDay(ms);
    hen.current = setTimeout(() => router.push(loiRa.href), ms);
  };

  const ke = baiKeTiep(bai, daXong);
  const hocHref = ke.loai === 'xong' ? '/bookshelf/python' : `${lessonUrl}?lesson=${ke.no - 1}`;
  const nhanBai = ke.loai === 'xong' ? 'Đã xong cả khoá' : ke.loai === 'dau' ? 'Bài đầu tiên' : 'Bài kế tiếp';
  const maBai = ke.loai === 'xong' ? null : ke.bai.code;

  return (
    <main className={css.dai} data-tv-surface="2" data-tinh={tinh ? '' : undefined}>
      <div className={css.man} data-day={day !== null ? '' : undefined} style={{ '--day': `${day ?? 1000}ms` } as CSSProperties}>
        <div className={css.trong}>
          <header className={css.dau}>
            <p className={css.hieu}>
              Programming <span>EDU</span>
            </p>
            <h1 className={css.sr}>Phòng quan trắc</h1>
            <span className={css.gian} />
            <Link className={css.nutDau} href="/dai-thien-van">
              ‹ Boong quan sát
            </Link>
            <button
              type="button"
              className={css.nutDau}
              aria-pressed={tinh}
              onClick={() => {
                ghi('local', LS_TINH, tinh ? '0' : '1');
                setTinh(!tinh);
              }}
            >
              {tinh ? 'Cho chuyển động' : 'Tạm dừng chuyển động'}
            </button>
            <Link className={`${css.nutDau} ${css.chiRong}`} href={phongCu}>
              Góc học
            </Link>
            {/* Đầu trang là hàng tiện ích, sổ là hàng nơi học: góp ý đứng ở đây (hẹp thì ở cuối sổ). */}
            {props.feedbackUrl ? (
              <a className={`${css.nutDau} ${css.chiRong}`} href={props.feedbackUrl} target="_blank" rel="noopener noreferrer">
                Góp ý
              </a>
            ) : null}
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

          {/* SỔ QUAN TRẮC đứng trước cảnh trong DOM; CSS đặt nó thành cột bên phải. */}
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
              <Link className={`${css.moBai} ${css.rHoc}`} href={hocHref}>
                {maBai ? `Mở bài ${maBai}` : 'Mở tủ sách'}
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M3 9h11M10 4l5 5-5 5" />
                </svg>
              </Link>
              <span className={css.gian} />
              <ul className={css.ds}>
                <li>
                  <Link className={`${css.hang} ${css.rLo}`} href={loiRa.href} onClick={dayQuaCua}>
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
                <Link className={css.o} href="/lo-trinh">
                  Lộ trình
                </Link>
              </li>
              <li>
                <Link className={`${css.o} ${css.rKh}`} href="/bookshelf">
                  Tủ sách
                </Link>
              </li>
              <li>
                <Link className={`${css.o} ${css.rTt}`} href={neoPhongCu(phongCu, 'achievements')}>
                  Thành tựu
                </Link>
              </li>
              <li>
                <Link className={`${css.o} ${css.rBan}`} href="/ide">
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
                <li className={css.chiHep}>
                  <a className={css.o} href={props.feedbackUrl} target="_blank" rel="noopener noreferrer">
                    Góp ý
                  </a>
                </li>
              ) : null}
            </ul>
          </nav>

          <div className={css.canh}>
            <Image
              className={`${css.dat} ${css.tranh}`}
              style={o(-20, 0, 1226, 684)}
              src={`${A}/phong.webp`}
              width={2452}
              height={1369}
              alt="Phòng quan trắc về đêm: đèn bàn, giá sách, kệ dụng cụ, mô hình thái dương hệ và một ống kính trước khung cửa sổ vòm nhìn ra các chòm sao."
              preload
              unoptimized
            />
            <span className={`${css.dat} ${css.den}`} style={o(-133, 127, 440, 440)} aria-hidden="true" />
            <span className={`${css.dat} ${css.troi}`} style={o(-20, 0, 1226, 684)} aria-hidden="true" />
            {/* Sáu ngôi nháy gộp thành 3 lớp: chi phí tính theo số lớp đang chạy, không theo số sao. */}
            <span className={css.lap} aria-hidden="true">
              <b style={{ animationDuration: '10.2s', animationDelay: '-1.4s' }}>
                <i style={o(1045, 32, 16, 16)} />
                <i style={o(851, 163, 16, 16)} />
              </b>
              <b style={{ animationDuration: '7.7s', animationDelay: '-3.1s' }}>
                <i style={o(1104, 98, 16, 16)} />
                <i style={o(876, 46, 14, 14)} />
              </b>
              <b style={{ animationDuration: '11.4s', animationDelay: '-8.6s' }}>
                <i style={o(1077, 219, 14, 14)} />
                <i style={o(1026, 144, 14, 14)} />
              </b>
            </span>

            <Link className={`${css.dat} ${css.vat} ${css.sach}`} style={o(158, 76, 265, 418)} href="/bookshelf">
              <span className={css.quang} aria-hidden="true" />
              <span className={css.vong} aria-hidden="true" />
              <span className={css.nhan} style={o(40, -34)}>
                Tủ sách · {props.soKhoa} quyển
              </span>
            </Link>
            <Link className={`${css.dat} ${css.vat} ${css.keDo}`} style={o(454, 290, 163, 171)} href="/ide">
              <Image className={css.anh} src={`${A}/ke.webp`} width={327} height={342} alt="" loading="eager" unoptimized />
              <span className={css.vong} aria-hidden="true" />
              <span className={css.nhan} style={o(4, -36)}>
                Bàn thí nghiệm
              </span>
            </Link>
            <Link
              className={`${css.dat} ${css.vat} ${css.thai}`}
              style={o(622, 347, 218, 224)}
              href={neoPhongCu(phongCu, 'achievements')}
            >
              <Image className={css.anh} src={`${A}/thai-duong.webp`} width={436} height={448} alt="" loading="eager" unoptimized />
              <span className={css.vong} aria-hidden="true" />
              <span className={css.nhan} style={o(62, -26)}>
                Thành tựu
              </span>
            </Link>
            {/* Thước và com-pa: đồ trên bàn, không phải lối đi. */}
            <Image className={css.dat} style={o(432, 522, 174, 76)} src={`${A}/thuoc.webp`} width={349} height={152} alt="" loading="eager" unoptimized />
            <Image className={css.dat} style={o(401, 537, 110, 77)} src={`${A}/compa.webp`} width={221} height={154} alt="" loading="eager" unoptimized />
            <Link className={`${css.dat} ${css.vat} ${css.soHoc}`} style={o(153, 517, 261, 141)} href={hocHref}>
              <Image className={css.anh} src={`${A}/so.webp`} width={522} height={282} alt="" loading="eager" unoptimized />
              <span className={css.trang} aria-hidden="true">
                <Image src={`${A}/so.webp`} width={522} height={282} alt="" loading="eager" unoptimized />
              </span>
              <span className={css.vong} aria-hidden="true" />
              <span className={css.nhan} style={o(64, -34)}>
                {ke.loai === 'dau' ? 'Bắt đầu' : 'Học tiếp'}
                {maBai ? ` · ${maBai}` : ''}
              </span>
            </Link>
            {/* LỐI RA: một liên kết bọc cả khung cửa lẫn ống kính. */}
            <Link className={`${css.vat} ${css.lo}`} href={loiRa.href} onClick={dayQuaCua}>
              <span className={`${css.dat} ${css.cua}`} style={o(814, 1, 323, 487)}>
                <span className={css.vong} aria-hidden="true" />
              </span>
              <Image className={`${css.dat} ${css.anh} ${css.ongChan}`} style={o(842, 270, 196, 410)} src={`${A}/ong-kinh.webp`} width={392} height={820} alt="" loading="eager" unoptimized />
              <Image className={`${css.dat} ${css.anh} ${css.ongOng}`} style={o(842, 270, 196, 410)} src={`${A}/ong-kinh.webp`} width={392} height={820} alt="" loading="eager" unoptimized />
              <span className={css.nhan} style={o(880, 230)}>
                {loiRa.ten} →
              </span>
            </Link>

            <span className={`${css.dat} ${css.bui}`} style={o(18, 380, 300, 190)} aria-hidden="true">
              <b style={{ animationDelay: '-2s' }}>
                <i style={o(30, 164)} />
                <i style={o(84, 116)} />
                <i style={o(126, 178)} />
                <i style={o(168, 94)} />
              </b>
              <b style={{ animationDuration: '23s', animationDelay: '-9s' }}>
                <i style={o(211, 146)} />
                <i style={o(54, 58)} />
                <i style={o(248, 158)} />
              </b>
            </span>
          </div>

          {chiDan ? (
            <div className={css.chiDan} role="note">
              <span>
                Bắt đầu: bấm {maBai ? `“Mở bài ${maBai}”` : '“Mở tủ sách”'}. Mọi vật có tên trong phòng đều bấm được.
              </span>
              <button
                type="button"
                onClick={() => {
                  ghi('local', LS_HIEU, '1');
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
