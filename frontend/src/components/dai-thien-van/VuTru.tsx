'use client';

/**
 * VŨ TRỤ KHOÁ HỌC — bốn tầng Vũ trụ → Hệ (khoá) → Chòm (học phần) → Sao (bài), board 3 của concept "Đài thiên văn".
 * Bốn khoá là bốn hệ NGANG HÀNG.
 *
 * Đường chính là CHỮ: "Mục lục" liệt kê đủ mọi thứ của tầng đang đứng, nên đi hết mọi bài bằng bàn phím được.
 * Mọi tầng là một đường thật (`/dai-thien-van/vu-tru/python/3/PD14`): gửi link được, Back lùi một tầng, Esc cũng vậy.
 * Đổi tầng bằng `history.pushState` nên không tải lại trang.
 *
 * Tiến độ là THẬT hoặc TRỐNG: dùng chung hook với Tủ sách (không tự tạo tài khoản khách).
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react';

import { useBookshelfProgress } from '@/components/bookshelf/useBookshelfProgress';
import {
  chuTienDo,
  doanCuaDuong,
  docViTri,
  duongCua,
  tangTren,
  type HeVT,
  type ViTri,
} from '@/lib/dai-thien-van/vu-tru';

import './phong-chu.css';
import css from './vu-tru.module.css';

export type VuTruProps = {
  he: HeVT[];
  /** Đường của phòng quan trắc. */
  duongDai: string;
};

/** Dưới ngưỡng này (khớp CSS) trang là một danh sách cuộn dọc. */
const MAN_HEP = '(max-width: 1099px), (max-height: 559px)';

type DaXong = ReadonlySet<number> | null;
type Di = (v: ViTri) => (e: MouseEvent<HTMLAnchorElement>) => void;

/** Tiến độ của bốn hệ. Số hệ cố định bốn (test canh) nên gọi hook đủ bốn lần, theo đúng thứ tự. */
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

const saoCuaHe = (h: HeVT) => h.chom.flatMap((c) => c.sao);
/** Bài đầu tiên chưa xong của hệ — chỉ đánh dấu khi đã xong ít nhất một bài. */
function saoKe(h: HeVT, daXong: DaXong): number | null {
  if (!daXong || daXong.size === 0) return null;
  return saoCuaHe(h).find((s) => !daXong.has(s.no))?.no ?? null;
}

export default function VuTru({ he, duongDai }: VuTruProps) {
  const pathname = usePathname();
  const vt = useMemo<ViTri>(() => docViTri(doanCuaDuong(pathname), he) ?? { tang: 0 }, [pathname, he]);
  const duong = duongCua(vt, he);
  const tienDo = useTienDo(he);

  const tieuDiem = useRef(false);
  const dauMuc = useRef<HTMLHeadingElement>(null);

  const toi = useCallback(
    (v: ViTri) => {
      tieuDiem.current = true;
      window.history.pushState(null, '', duongCua(v, he));
    },
    [he],
  );
  const di: Di = (v) => (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    toi(v);
  };

  // Esc lùi một tầng.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const tren = tangTren(vt);
      if (tren) toi(tren);
    };
    document.addEventListener('keydown', phim);
    return () => document.removeEventListener('keydown', phim);
  }, [vt, toi]);

  const heDang = vt.tang === 0 ? null : he[vt.he];
  const chomDang = vt.tang >= 2 ? heDang!.chom[(vt as { chom: number }).chom - 1] : null;
  const saoDang = vt.tang === 3 ? chomDang!.sao[vt.sao] : null;
  const tenTang = saoDang
    ? `${saoDang.ma} · ${saoDang.ten}`
    : chomDang
      ? chomDang.ten
      : heDang
        ? heDang.ten
        : 'Bốn hệ';

  useEffect(() => {
    document.title = `${tenTang} · Vũ trụ khoá học`;
    if (!tieuDiem.current) return;
    tieuDiem.current = false;
    if (window.matchMedia(MAN_HEP).matches) {
      dauMuc.current?.closest(`.${css.vt}`)?.scrollTo(0, 0);
    }
    dauMuc.current?.focus({ preventScroll: true });
  }, [duong, tenTang]);

  const vet: { ten: string; v: ViTri }[] = [{ ten: 'Vũ trụ', v: { tang: 0 } }];
  if (vt.tang >= 1) vet.push({ ten: heDang!.ten, v: { tang: 1, he: (vt as { he: number }).he } });
  if (vt.tang >= 2) {
    const x = vt as { he: number; chom: number };
    vet.push({ ten: `Chặng ${x.chom}`, v: { tang: 2, he: x.he, chom: x.chom } });
  }
  if (saoDang) vet.push({ ten: saoDang.ma, v: vt });

  /* ── mục lục: đường chính bằng chữ ── */
  const hang = (khoa: string, dich: ViTri, dau: string, ten: string, phu: string, trangThai?: string) => (
    <li key={khoa}>
      <Link className={css.hang} href={duongCua(dich, he)} onClick={di(dich)} data-tt={trangThai}>
        {dau && <span className={css.hangDau}>{dau}</span>}
        <span className={css.hangTen}>{ten}</span>
        <span className={css.hangPhu}>{phu}</span>
      </Link>
    </li>
  );

  const mucLuc = () => {
    if (vt.tang === 0) {
      return (
        <>
          <p className={css.nho}>Mỗi khoá là một hệ. Chọn một hệ để bay vào.</p>
          <ul className={css.ds}>
            {he.map((h, i) =>
              hang(h.slug, { tang: 1, he: i }, '', h.ten, `${h.chom.length} chặng · ${chuTienDo(saoCuaHe(h), tienDo[i])}`),
            )}
          </ul>
        </>
      );
    }
    const h = heDang!;
    const iHe = (vt as { he: number }).he;
    const daXong = tienDo[iHe];
    const ke = saoKe(h, daXong);
    if (vt.tang === 1) {
      return (
        <>
          <p className={css.nho}>{h.gioiThieu}</p>
          <ul className={css.ds}>
            {h.chom.map((c, k) =>
              hang(`c${k}`, { tang: 2, he: iHe, chom: k + 1 }, String(k + 1), c.ten, chuTienDo(c.sao, daXong)),
            )}
          </ul>
        </>
      );
    }
    const x = vt as { he: number; chom: number };
    const c = chomDang!;
    if (vt.tang === 2) {
      return (
        <>
          <p className={css.nho}>
            Chặng {x.chom} · {chuTienDo(c.sao, daXong)}
          </p>
          <ul className={css.ds}>
            {c.sao.map((s, i) => {
              const tt = daXong?.has(s.no) ? 'Đã xong' : s.no === ke ? 'Học tiếp' : undefined;
              return hang(s.ma, { ...x, tang: 3, sao: i }, s.ma, s.ten, [tt, s.moTa].filter(Boolean).join(' · '), tt);
            })}
          </ul>
        </>
      );
    }
    const s = saoDang!;
    const i = vt.sao;
    const tt = daXong?.has(s.no) ? 'Đã xong' : s.no === ke ? 'Bài nên học tiếp' : daXong ? 'Chưa xong' : null;
    const nut = (j: number, nhan: string) => {
      const dich: ViTri = { ...x, tang: 3, sao: j };
      return (
        <Link className={css.chuyen} href={duongCua(dich, he)} onClick={di(dich)}>
          {nhan} {c.sao[j].ma}
        </Link>
      );
    };
    return (
      <div className={css.phieu}>
        <p className={css.nho}>
          Chặng {x.chom} · {c.ten}
        </p>
        {s.moTa && <p className={css.soBai}>{s.moTa}</p>}
        {tt && <p className={css.trangThai}>{tt}</p>}
        <Link className={css.moBai} href={s.href}>
          Mở bài {s.ma}
        </Link>
        <div className={css.doi}>
          {i > 0 ? nut(i - 1, '‹') : <span />}
          {i < c.sao.length - 1 ? nut(i + 1, 'Sau:') : <span />}
        </div>
        <Link className={css.chuyen} href={duongCua({ ...x, tang: 2 }, he)} onClick={di({ ...x, tang: 2 })}>
          Cả chặng {x.chom}
        </Link>
      </div>
    );
  };

  return (
    <main className={css.vt} data-tv-surface="2">
      <div className={css.man}>
        <div className={css.trong}>
          <header className={css.dau}>
            <Link className={css.nutDau} href={duongDai}>
              ‹ Về đài
            </Link>
            <h1 className={css.tieuDe}>Vũ trụ khoá học</h1>
            <nav aria-label="Tầng đang đứng">
              <ol className={css.vet}>
                {vet.map((b, i) => (
                  <li key={b.ten}>
                    {i < vet.length - 1 ? (
                      <Link href={duongCua(b.v, he)} onClick={di(b.v)}>
                        {b.ten}
                      </Link>
                    ) : (
                      <span aria-current="location">{b.ten}</span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <span className={css.gian} />
            <p className={css.chuGiai}>Hệ = khoá · Chòm = chặng · Sao = bài</p>
            <Link className={css.nutDau} href="/bookshelf">
              Tủ sách
            </Link>
          </header>

          <aside className={css.cot} aria-label="Mục lục">
            <h2 className={css.cotTen} ref={dauMuc} tabIndex={-1}>
              {tenTang}
            </h2>
            {mucLuc()}
            {vt.tang > 0 && <p className={css.esc}>Phím Esc: lùi một tầng.</p>}
          </aside>
        </div>
      </div>
    </main>
  );
}
