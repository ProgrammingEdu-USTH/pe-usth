'use client';

/**
 * BOONG QUAN SÁT — trang chủ của giao diện "Đài thiên văn": người học đứng ngoài Trái Đất, trước một hành tinh có vành, và
 * bốn khoá là bốn nơi bay tới được.
 *
 * Đường chính là CHỮ: "Sổ quan trắc" đứng TRƯỚC cảnh trong DOM, có đủ mọi khoá, chặng và bài, nên đi hết bằng bàn phím và
 * trình đọc màn hình được; "Mở bài …" luôn một cú bấm, không phải bay đâu cả. Cảnh là cho chuột và ngón tay.
 *
 * Ba mức: chữ có ngay trong HTML → ảnh toàn cảnh (điện thoại, máy yếu, người xin giảm chuyển động dừng ở đây, quyết định
 * D7) → cảnh sống WebGL (màn rộng, máy vẽ nổi; tải lười).
 *
 * Tiến độ là THẬT hoặc TRỐNG: chung hook với Tủ sách, hook đó không chạm API khi máy chưa có phiên.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

import { useBookshelfProgress } from '@/components/bookshelf/useBookshelfProgress';
import ThemePicker from '@/components/ThemePicker';
import { dangXuat, loaiTaiKhoan, type LoaiTaiKhoan } from '@/lib/auth-session';
import { LS_ACCESS } from '@/lib/course-progress';
import type { CanhBoong } from '@/lib/dai-thien-van/boong/canh';
import { MOC, thoiGianBoong } from '@/lib/dai-thien-van/boong/dia-ly';
import { ANH_GAN, ANH_TOAN_CANH, TI_LE_TOAN_CANH, choChangGan, choKhoaToanCanh, trenToanCanh } from '@/lib/dai-thien-van/boong/toan-canh';
import { chuyenNeoCu, neoPhongCu, trangThaiOn } from '@/lib/dai-thien-van/quan-trac';
import { chonBac, docMoiTruong } from '@/lib/dai-thien-van/troi/bac';
import { GOC_VU_TRU, chuTienDo, type HeVT } from '@/lib/dai-thien-van/vu-tru';

import './phong-chu.css';
import css from './boong-quan-sat.module.css';
import TienCanh from './TienCanh';

export type BoongQuanSatProps = {
  /** Bốn khoá, theo đúng thứ tự `MOC`. */
  he: HeVT[];
  feedbackUrl: string | null;
  /** Đường của phòng lofi: ôn tập và thành tựu còn ở đó. */
  phongCu: string;
  /** Đường của chính trang này. */
  duongDai: string;
  /** Phòng quan trắc trong nhà. */
  phongQuanTrac: string;
};

const LS_TINH = 'pe-quan-trac-tinh';
const SS_DA_BAY = 'pe-boong-da-bay';
/** Cùng ngưỡng với CSS: dưới đó cảnh nằm trên, sổ nằm dưới, trang cuộn dọc. */
const MAN_RONG = '(min-width: 1100px) and (min-height: 560px)';
/** Bề ngang cột chữ ở màn rộng (px), khớp `--cot` trong CSS. */
const COT = 356;

type DaXong = ReadonlySet<number> | null;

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
    /* lưu trữ bị chặn: chỉ mất sở thích */
  }
}

/** Tiến độ bốn khoá. Số khoá cố định (test canh) nên gọi hook đủ bốn lần, đúng thứ tự. */
function useTienDo(he: HeVT[]): DaXong[] {
  const khai = useMemo(
    () => he.map((h) => ({ courseId: h.courseId, lessonCount: h.chom.reduce((s, c) => s + c.sao.length, 0) })),
    [he],
  );
  const a = useBookshelfProgress(khai[0]);
  const b = useBookshelfProgress(khai[1]);
  const c = useBookshelfProgress(khai[2]);
  const d = useBookshelfProgress(khai[3]);
  return [a, b, c, d].map((t) => (t.source === 'api' ? new Set(t.completedNos) : null));
}

const baiCua = (h: HeVT) => h.chom.flatMap((c) => c.sao);
/** Bài nên mở tiếp: bài đầu tiên chưa xong; null khi đã xong cả khoá. */
const baiKe = (h: HeVT, xong: DaXong) => baiCua(h).find((s) => !xong?.has(s.no)) ?? null;
const pt = (x: number) => `${(x * 100).toFixed(2)}%`;

export default function BoongQuanSat({ he, feedbackUrl, phongCu, duongDai, phongQuanTrac }: BoongQuanSatProps) {
  const tienDo = useTienDo(he);
  const [taiKhoan, setTaiKhoan] = useState<LoaiTaiKhoan>('khong');
  const [tinh, setTinh] = useState(false);
  /** Khoá đang ghé (chỉ số), null = đang đứng ở boong. Đi theo `?khoa=` nên gửi link được và Back lùi được. */
  const [khoa, setKhoa] = useState<number | null>(null);
  const [chang, setChang] = useState<number | null>(null);
  const [tro, setTro] = useState<string | null>(null);
  /** 'cho' = chưa biết · 'anh' = ảnh toàn cảnh · 'co' = cảnh sống đang chạy. */
  const [canh, setCanh] = useState<'cho' | 'anh' | 'co'>('cho');
  const [bay, setBay] = useState(false);

  const khungSong = useRef<HTMLDivElement>(null);
  const cuon = useRef<HTMLDivElement>(null);
  const san = useRef<HTMLDivElement>(null);
  const lopNhan = useRef<HTMLDivElement>(null);
  const dauSo = useRef<HTMLHeadingElement>(null);
  const song = useRef<CanhBoong | null>(null);
  const canTieuDiem = useRef(false);

  const soTu = useCallback(() => {
    const slug = new URLSearchParams(window.location.search).get('khoa');
    const k = he.findIndex((h) => h.slug === slug);
    return k < 0 ? null : k;
  }, [he]);

  useEffect(() => {
    const chuyen = () => {
      const neo = chuyenNeoCu(window.location.hash, phongCu, duongDai);
      if (neo) window.location.replace(neo);
    };
    chuyen();
    queueMicrotask(() => {
      setTaiKhoan(loaiTaiKhoan(doc('local', LS_ACCESS)));
      setTinh(doc('local', LS_TINH) === '1');
      setKhoa(soTu());
    });
    const lui = () => {
      setKhoa(soTu());
      setChang(null);
    };
    window.addEventListener('hashchange', chuyen);
    window.addEventListener('popstate', lui);
    return () => {
      window.removeEventListener('hashchange', chuyen);
      window.removeEventListener('popstate', lui);
    };
  }, [phongCu, duongDai, soTu]);

  const toi = useCallback(
    (k: number | null) => {
      canTieuDiem.current = true;
      setTro(null);
      setChang(null);
      setKhoa(k);
      const { pathname } = window.location;
      window.history.pushState(null, '', k === null ? pathname : `${pathname}?khoa=${he[k].slug}`);
    },
    [he],
  );
  const di = (k: number | null) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    toi(k);
  };

  /** Chọn một chặng TỪ CẢNH: mở nó trong sổ và cuộn sổ tới đó (trên điện thoại sổ nằm dưới màn). */
  const chonChang = useCallback((i: number) => {
    setTro(null);
    setChang(i);
    requestAnimationFrame(() => {
      document.getElementById(`boong-chang-${i}`)?.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    });
  }, []);

  // Bộ vẽ gọi ngược luôn đọc bản mới nhất.
  const moi = useRef({ toi, chonChang });
  useEffect(() => {
    moi.current = { toi, chonChang };
  }, [toi, chonChang]);

  /* ── cảnh sống ── */
  const soBai = useMemo(() => he.map((h) => h.chom.map((c) => c.sao.length)), [he]);
  useEffect(() => {
    let huy = false;
    let bo = false; // máy không theo nổi hoặc mất card: ở lại với ảnh, đổi cỡ cửa sổ cũng không dựng lại
    let dangDung = false;
    const rong = window.matchMedia(MAN_RONG);
    const don = () => {
      song.current?.huy();
      song.current = null;
    };
    const dung = () => {
      if (!rong.matches || bo) {
        don();
        queueMicrotask(() => !huy && setCanh('anh'));
        return;
      }
      if (song.current || dangDung) return;
      const bac = chonBac('tu', docMoiTruong());
      if (bac === 'anh') {
        queueMicrotask(() => !huy && setCanh('anh'));
        return;
      }
      dangDung = true;
      import('@/lib/dai-thien-van/boong/canh')
        .then(({ taoCanh }) =>
          khungSong.current
            ? taoCanh(khungSong.current, soBai, {
                bac,
                lech: () => [-COT / Math.max(1, khungSong.current?.clientWidth ?? 1), 0],
                onKhung: (quay) => {
                  san.current?.style.setProperty('--qx', quay.ngang.toFixed(2));
                  san.current?.style.setProperty('--qy', quay.doc.toFixed(2));
                  san.current?.style.setProperty('--rut', quay.rut.toFixed(3));
                  const c = song.current;
                  const lop = lopNhan.current;
                  if (!c || !lop) return;
                  const het = lop.clientWidth;
                  lop.querySelectorAll<HTMLElement>('[data-vat]').forEach((e) => {
                    const p = c.chieu(e.dataset.vat as string);
                    const x = p.x - e.offsetWidth / 2;
                    const y = e.dataset.vat?.startsWith('c') ? p.y - e.offsetHeight / 2 : p.y;
                    const hien = p.hien && x > -e.offsetWidth * 0.4 && x + e.offsetWidth < het + 40 && p.y > 40 && p.y < lop.clientHeight;
                    e.style.transform = `translate3d(${Math.max(6, Math.min(het - e.offsetWidth - 6, x)).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
                    e.style.visibility = hien ? 'visible' : 'hidden';
                  });
                },
                onSan: () => !huy && setCanh('co'),
                onToi: () => setBay(false),
                onHong: () => {
                  bo = true;
                  don();
                  setBay(false);
                  setCanh('anh');
                },
                onChonKhoa: (k) => moi.current.toi(k),
                onChonChang: (i) => moi.current.chonChang(i),
              })
            : null,
        )
        .then((c) => {
          dangDung = false;
          if (huy || bo || !rong.matches) {
            c?.huy();
            return;
          }
          if (!c) {
            setCanh('anh');
            return;
          }
          song.current = c;
          c.tinh(doc('local', LS_TINH) === '1');
          c.toi(soTu(), 0);
        })
        .catch(() => {
          dangDung = false;
          if (!huy) setCanh('anh');
        });
    };
    dung();
    rong.addEventListener('change', dung);
    return () => {
      huy = true;
      rong.removeEventListener('change', dung);
      don();
    };
  }, [soBai, soTu]);

  const daToi = useRef<number | null>(null);
  useEffect(() => {
    if (canTieuDiem.current) {
      canTieuDiem.current = false;
      if (!window.matchMedia(MAN_RONG).matches) dauSo.current?.closest('main')?.scrollTo(0, 0);
      dauSo.current?.focus({ preventScroll: true });
    }
    if (daToi.current === khoa) return;
    daToi.current = khoa;
    if (!song.current) return;
    setBay(true);
    song.current.toi(khoa, thoiGianBoong(doc('session', SS_DA_BAY) === '1'));
    ghi('session', SS_DA_BAY, '1');
  }, [khoa]);

  useEffect(() => {
    song.current?.tinh(tinh);
  }, [tinh, canh]);
  const khoaTienDo = tienDo.map((t) => (t ? [...t].join() : '-')).join('|');
  useEffect(() => {
    song.current?.tienDo(
      khoaTienDo.split('|').map((t, k) => {
        if (t === '-') return null;
        const xong = new Set(t.split(',').filter(Boolean).map(Number));
        return he[k].chom.map((c) => c.sao.every((s) => xong.has(s.no)));
      }),
    );
  }, [khoaTienDo, he, canh]);
  useEffect(() => {
    song.current?.tro(khoa === null ? tro : `${khoa}:${tro ?? chang ?? ''}`);
  }, [tro, chang, khoa, canh]);

  // Esc giữa chuyến bay: tới nơi NGAY. Esc khi đang ghé một khoá: về boong.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (bay) song.current?.ketThucBay();
      else if (khoa !== null) toi(null);
    };
    document.addEventListener('keydown', phim);
    return () => document.removeEventListener('keydown', phim);
  }, [bay, khoa, toi]);

  /* ── ảnh toàn cảnh: mở ở giữa bốn khoá, kéo ngang để nhìn quanh ── */
  useEffect(() => {
    const c = cuon.current;
    if (!c || canh === 'co') return;
    // Đủ chỗ cho cả bốn khoá thì đặt chúng giữa khung; không đủ (điện thoại) thì mở ở hành tinh, mặt trời và hai khoá đầu.
    const anh = c.lastElementChild as HTMLElement;
    const cot = window.matchMedia(MAN_RONG).matches ? COT : 0;
    const thay = (c.clientWidth - cot) / anh.offsetWidth;
    c.scrollLeft = trenToanCanh(thay > 0.56 ? 0.5 : -4, 0).x * anh.offsetWidth - (c.clientWidth - cot) / 2;
    const dau = c.scrollLeft;
    const troi = () => san.current?.style.setProperty('--qx', (((c.scrollLeft - dau) / c.clientWidth) * 12).toFixed(2));
    c.addEventListener('scroll', troi, { passive: true });
    return () => c.removeEventListener('scroll', troi);
  }, [canh]);

  /** Ảnh nhìn gần: chạm đâu thì chọn chặng GẦN NHẤT. Trên điện thoại các số đứng sát nhau hơn một đầu ngón tay. */
  const chamAnh = (k: number, e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const xa = soBai[k].map((_, i) => {
      const p = choChangGan(k, i, soBai[k]);
      return Math.hypot(r.left + p.x * r.width - e.clientX, r.top + p.y * r.height - e.clientY);
    });
    const gan = Math.min(...xa);
    if (gan < 48) chonChang(xa.indexOf(gan));
  };

  const nhin = (huong: -1 | 1) => {
    if (song.current) song.current.nhin(huong * 14, 0);
    else cuon.current?.scrollBy({ left: huong * cuon.current.clientWidth * 0.55, behavior: tinh ? 'auto' : 'smooth' });
  };

  /** Khoá để gợi ý ở boong: khoá đang học dở gần đầu danh sách nhất, chưa học gì thì khoá đầu. */
  const chinh = Math.max(0, tienDo.findIndex((t, k) => !!t?.size && baiKe(he[k], t) !== null));
  const kDang = khoa ?? chinh;
  const hDang = he[kDang];
  const ke = baiKe(hDang, tienDo[kDang]);
  const daHoc = !!tienDo[kDang]?.size;
  const sang = (vat: string) => ({
    onMouseEnter: () => setTro(vat),
    onMouseLeave: () => setTro(null),
    onFocus: () => setTro(vat),
    onBlur: () => setTro(null),
  });

  const nutHoc = (
    <>
      <div className={css.ke}>
        <p className={css.keNhan}>
          {ke === null ? 'Đã xong cả khoá' : daHoc ? 'Bài kế tiếp' : 'Bài đầu tiên'}
          {khoa === null && ` · ${hDang.ten}`}
        </p>
        {ke && (
          <>
            <p className={css.keTen}>
              {ke.ma} · {ke.ten}
            </p>
            {ke.moTa && <p className={css.keSo}>{ke.moTa}</p>}
          </>
        )}
      </div>
      <Link className={css.moBai} href={ke ? ke.href : '/bookshelf'}>
        {ke ? `Mở bài ${ke.ma}` : 'Mở tủ sách'}
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 9h11M10 4l5 5-5 5" />
        </svg>
      </Link>
    </>
  );

  const soBoong = (
    <>
      {nutHoc}
      {/* Màn hẹp: đầu trang không đủ chỗ cho cả ba nút mà vẫn giữ 44px. */}
      {taiKhoan !== 'that' && (
        <Link className={`${css.taoTk} ${css.chiHep}`} href="/register">
          Tạo tài khoản
        </Link>
      )}
      <h3 className={css.muc}>Bay tới một khoá</h3>
      <ul className={css.ds}>
        {he.map((h, k) => (
          <li key={h.slug}>
            <Link className={css.hang} data-khoa={h.slug} href={`?khoa=${h.slug}`} scroll={false} onClick={di(k)} {...sang(`${k}:`)}>
              <span className={css.hangTen}>{h.ten}</span>
              <span className={css.hangSo}>
                {h.chom.length} chặng · {chuTienDo(baiCua(h), tienDo[k])}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <h3 className={css.muc}>Trên đài</h3>
      <ul className={css.o2}>
        <li>
          <Link className={css.o} href={neoPhongCu(phongCu, 'practice')}>
            Ôn tập
            <small>{trangThaiOn(tienDo[0])}</small>
          </Link>
        </li>
        {(
          [
            ['Lộ trình', '/lo-trinh'],
            ['Tủ sách', '/bookshelf'],
            ['Bản đồ mọi bài', GOC_VU_TRU],
            ['Bàn thí nghiệm', '/ide'],
            ['Máy tính', '/may-tinh'],
            ['Thành tựu', neoPhongCu(phongCu, 'achievements')],
            ['Phòng quan trắc', phongQuanTrac],
            ['Góc học', phongCu],
          ] as const
        ).map(([ten, href]) => (
          <li key={ten}>
            <Link className={css.o} href={href}>
              {ten}
            </Link>
          </li>
        ))}
        <li>
          {/* Quán Mây là trang tĩnh (public/quan-may), không phải route của app: thẻ <a> thường. */}
          <a className={css.o} href="/quan-may">
            Quán Mây
          </a>
        </li>
        {feedbackUrl && (
          <li>
            <a className={css.o} href={feedbackUrl} target="_blank" rel="noopener noreferrer">
              Góp ý
            </a>
          </li>
        )}
      </ul>
    </>
  );

  const soKhoa = khoa !== null && (
    <>
      <p className={css.gioi}>{hDang.gioiThieu}</p>
      {nutHoc}
      <h3 className={css.muc}>
        {hDang.chom.length} chặng · {chuTienDo(baiCua(hDang), tienDo[khoa])}
      </h3>
      <ol className={css.ds}>
        {hDang.chom.map((c, i) => {
          const mo = chang === i;
          return (
            <li key={c.ten} id={`boong-chang-${i}`}>
              <button
                type="button"
                className={css.hang}
                aria-expanded={mo}
                onClick={() => setChang(mo ? null : i)}
                {...sang(String(i))}
              >
                <span className={css.hangTen}>
                  <b>{i + 1}</b> {c.ten}
                </span>
                <span className={css.hangSo}>{chuTienDo(c.sao, tienDo[khoa])}</span>
              </button>
              {mo && (
                <ul className={css.bai}>
                  {c.sao.map((s) => (
                    <li key={s.ma}>
                      <Link href={s.href} data-xong={tienDo[khoa]?.has(s.no) ? '' : undefined} data-ke={s === ke ? '' : undefined}>
                        <span>
                          <b>{s.ma}</b> {s.ten}
                          {tienDo[khoa]?.has(s.no) && <em> · đã xong</em>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );

  const nhanKhoa = (h: HeVT, k: number, kieu?: CSSProperties) => (
    <Link
      key={h.slug}
      className={css.nhan}
      data-vat={`k:${k}`}
      data-khoa={h.slug}
      data-tro={tro === `${k}:` ? '' : undefined}
      style={kieu}
      href={`?khoa=${h.slug}`}
      scroll={false}
      onClick={di(k)}
      tabIndex={-1}
      {...sang(`${k}:`)}
    >
      <b>{h.ten}</b>
      <small>
        {h.chom.length} chặng · {chuTienDo(baiCua(h), tienDo[k])}
      </small>
    </Link>
  );
  const soChang = (i: number) => ({
    title: hDang.chom[i].ten,
    'data-tro': tro === String(i) || chang === i ? '' : undefined,
  });

  // Ở bản ảnh, tiền cảnh nằm TRONG dải cuộn (dính mép trái) để lọt vào giữa ảnh và nhãn: nhãn luôn đọc được.
  const tienCanh = (
    <div className={css.san} ref={san}>
      <TienCanh className={css.tien} />
    </div>
  );

  return (
    <main
      className={css.boong}
      data-tv-surface="2"
      data-tinh={tinh ? '' : undefined}
      data-canh={canh}
      data-ghe={khoa !== null ? '' : undefined}
      data-bay={bay ? '' : undefined}
    >
      <header className={css.dau}>
        <p className={css.hieu}>
          Programming <span>EDU</span>
        </p>
        <h1 className={css.sr}>Boong quan sát</h1>
        <span className={css.gian} />
        {canh === 'co' && (
          <button
            type="button"
            className={css.nutDau}
            onClick={() => {
              ghi('local', LS_TINH, tinh ? '0' : '1');
              setTinh(!tinh);
            }}
          >
            {tinh ? 'Cho chuyển động' : 'Tạm dừng chuyển động'}
          </button>
        )}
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
            <Link className={`${css.nutDau} ${css.nutVang} ${css.chiRong}`} href="/register">
              Tạo tài khoản
            </Link>
          </>
        )}
      </header>

      <nav className={css.sotay} aria-label="Sổ quan trắc">
        {khoa !== null && (
          <Link className={css.ve} href={duongDai} scroll={false} onClick={di(null)}>
            ‹ Toàn cảnh
          </Link>
        )}
        <h2 className={css.soTen} ref={dauSo} tabIndex={-1}>
          {khoa === null ? 'Sổ quan trắc' : hDang.ten}
        </h2>
        {khoa === null ? soBoong : soKhoa}
      </nav>

      <div className={css.canh}>
        <div className={css.tranh} aria-hidden="true">
          <div className={css.cuon} ref={cuon} data-an={khoa !== null || canh === 'co' ? '' : undefined}>
            {canh !== 'co' && tienCanh}
            <div className={css.dai} style={{ '--ti': TI_LE_TOAN_CANH } as CSSProperties}>
              <Image src={ANH_TOAN_CANH} alt="" fill sizes="100vw" unoptimized preload />
              {canh !== 'co' &&
                he.map((h, k) => {
                  const p = choKhoaToanCanh(k);
                  return nhanKhoa(h, k, { left: pt(p.x), top: pt(p.y) });
                })}
            </div>
          </div>
          {canh !== 'co' && khoa !== null && (
            <div className={css.gan} key={khoa} onClick={(e) => chamAnh(khoa, e)}>
              <Image src={ANH_GAN[MOC[khoa].ma]} alt="" fill sizes="100vw" unoptimized />
              {hDang.chom.map((c, i) => {
                const p = choChangGan(khoa, i, soBai[khoa]);
                return (
                  <span
                    key={c.ten}
                    className={css.so}
                    {...soChang(i)}
                    style={{ left: pt(p.x), top: pt(p.y), transform: p.giua ? 'translate(-50%, -50%)' : 'translateX(-50%)' }}
                  >
                    {i + 1}
                  </span>
                );
              })}
            </div>
          )}
          <div className={css.khungSong} ref={khungSong} />
          {canh === 'co' && tienCanh}
          {canh === 'co' && (
            <div className={css.lopNhan} ref={lopNhan}>
              {khoa === null
                ? he.map((h, k) => nhanKhoa(h, k))
                : hDang.chom.map((c, i) => (
                    <button
                      key={c.ten}
                      type="button"
                      className={css.soNut}
                      data-vat={`c:${i}`}
                      onClick={() => chonChang(i)}
                      tabIndex={-1}
                      {...sang(String(i))}
                    >
                      <span className={css.so} {...soChang(i)}>
                        {i + 1}
                      </span>
                    </button>
                  ))}
            </div>
          )}
        </div>
        <div className={css.lai} role="group" aria-label="Điều khiển góc nhìn">
          {(canh === 'co' || khoa === null) && (
            <>
              <button type="button" onClick={() => nhin(-1)} aria-label="Nhìn sang trái">
                ‹
              </button>
              <button type="button" onClick={() => nhin(1)} aria-label="Nhìn sang phải">
                ›
              </button>
            </>
          )}
          {canh === 'co' && (
            <>
              <button type="button" onClick={() => song.current?.phong(0.8)} aria-label="Lùi ra xa">
                −
              </button>
              <button type="button" onClick={() => song.current?.phong(1.25)} aria-label="Ghé lại gần">
                +
              </button>
            </>
          )}
          <p className={`${css.meo} ${css.choChuot}`}>
            {khoa !== null
              ? 'Mỗi số là một chặng · Esc để về boong'
              : canh === 'co'
                ? 'Kéo để nhìn quanh · bấm một khoá để bay tới'
                : 'Bấm ‹ › để nhìn quanh · bấm một khoá để ghé gần'}
          </p>
          <p className={`${css.meo} ${css.choTay}`}>
            {khoa !== null ? 'Mỗi số là một chặng, chạm để mở' : 'Vuốt ngang để nhìn quanh · chạm một khoá để ghé gần'}
          </p>
        </div>
      </div>
    </main>
  );
}
