'use client';

/**
 * VŨ TRỤ KHOÁ HỌC — bốn tầng Vũ trụ → Hệ (khoá) → Chòm (học phần) → Sao (bài), board 3 của concept "Đài thiên văn".
 * Bốn khoá là bốn hệ NGANG HÀNG. Màn rộng có bản đồ phẳng; màn hẹp chỉ còn mục lục.
 *
 * Đường chính là CHỮ: "Mục lục" đứng trước bầu trời trong DOM và liệt kê đúng những thứ đang thấy, nên đi hết mọi bài
 * bằng bàn phím được; bầu trời là bản đồ cho chuột (ẩn với trình đọc màn hình, không vào thứ tự Tab — một đích một nhãn).
 * Mọi tầng là một đường thật (`/dai-thien-van/vu-tru/python/3/PD14`): gửi link được, Back lùi một tầng, Esc cũng vậy.
 * Đổi tầng bằng `history.pushState` nên máy quay bay được mà không tải lại trang.
 *
 * Tiến độ là THẬT hoặc TRỐNG: dùng chung hook với Tủ sách (không tự tạo tài khoản khách).
 */
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

import { useBookshelfProgress } from '@/components/bookshelf/useBookshelfProgress';
import {
  CHO_TRONG,
  TAM_HE,
  choCuaChom,
  choCuaHe,
  chuTienDo,
  doanCuaDuong,
  docViTri,
  duongCua,
  duongSao,
  khoaLop,
  saoTrongChum,
  tamBay,
  tangTren,
  thoiGianBay,
  type Diem,
  type HeVT,
  type SaoVT,
  type ViTri,
} from '@/lib/dai-thien-van/vu-tru';

import './phong-chu.css';
import css from './vu-tru.module.css';

export type VuTruProps = {
  he: HeVT[];
  /** Đường của phòng quan trắc. */
  duongDai: string;
};

const LS_TINH = 'pe-quan-trac-tinh';
const SS_DA_BAY = 'pe-vu-tru-da-bay';
const A = '/dai-thien-van';
/** Dưới ngưỡng này (khớp CSS) không có bản đồ: trang là một danh sách cuộn dọc. */
const MAN_HEP = '(max-width: 1099px), (max-height: 559px)';

type DaXong = ReadonlySet<number> | null;
type Di = (v: ViTri) => (e: MouseEvent<HTMLAnchorElement>) => void;

const o = (d: Diem, them?: Record<string, string | number>) =>
  ({ '--x': d.x, '--y': d.y, ...them }) as CSSProperties;

function docKho(kho: 'local' | 'session', khoa: string): string | null {
  try {
    return (kho === 'local' ? localStorage : sessionStorage).getItem(khoa);
  } catch {
    return null;
  }
}
function ghiKho(kho: 'local' | 'session', khoa: string, v: string): void {
  try {
    (kho === 'local' ? localStorage : sessionStorage).setItem(khoa, v);
  } catch {
    /* lưu trữ bị chặn: chỉ mất sở thích */
  }
}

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
const lopSao = (s: SaoVT, daXong: DaXong, ke: number | null) =>
  daXong?.has(s.no) ? css.xong : s.no === ke ? css.dangHoc : css.chua;

export default function VuTru({ he, duongDai }: VuTruProps) {
  const pathname = usePathname();
  const vt = useMemo<ViTri>(() => docViTri(doanCuaDuong(pathname), he) ?? { tang: 0 }, [pathname, he]);
  const duong = duongCua(vt, he);
  const tienDo = useTienDo(he);
  const [tinh, setTinh] = useState(false);
  const [re, setRe] = useState<string | null>(null);
  const [ms, setMs] = useState(800);

  // Cú bay: khi lớp trời đổi, giữ lớp cũ thêm một nhịp để nó trôi đi.
  const [truoc, setTruoc] = useState<{ duong: string; vt: ViTri }>({ duong, vt });
  const [bay, setBay] = useState<{ tu: ViTri; vaoSau: boolean; tam: Diem; lan: number } | null>(null);
  if (truoc.duong !== duong) {
    setTruoc({ duong, vt });
    setRe(null);
    if (khoaLop(truoc.vt) !== khoaLop(vt)) {
      setBay({ tu: truoc.vt, vaoSau: vt.tang > truoc.vt.tang, tam: tamBay(truoc.vt, vt, he), lan: (bay?.lan ?? 0) + 1 });
    }
  }
  useEffect(() => {
    if (!bay) return;
    const hen = setTimeout(() => setBay(null), ms);
    return () => clearTimeout(hen);
  }, [bay, ms]);

  const tieuDiem = useRef(false);
  const dauMuc = useRef<HTMLHeadingElement>(null);

  const toi = useCallback(
    (v: ViTri) => {
      setMs(thoiGianBay(docKho('session', SS_DA_BAY) === '1'));
      ghiKho('session', SS_DA_BAY, '1');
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

  useEffect(() => {
    queueMicrotask(() => setTinh(docKho('local', LS_TINH) === '1'));
  }, []);

  // Esc giữa lúc bay: tới đích NGAY. Esc khi đã đứng: lùi một tầng.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (bay) {
        setBay(null);
        return;
      }
      const tren = tangTren(vt);
      if (tren) toi(tren);
    };
    document.addEventListener('keydown', phim);
    return () => document.removeEventListener('keydown', phim);
  }, [bay, vt, toi]);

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

  const sang = (khoa: string) => ({
    onMouseEnter: () => setRe(khoa),
    onMouseLeave: () => setRe(null),
    onFocus: () => setRe(khoa),
    onBlur: () => setRe(null),
  });

  /* ── bầu trời của một tầng ── */
  const lopTroi = (v: ViTri) => {
    if (v.tang === 0) {
      return (
        <>
          {he.map((h, i) => {
            const p = choCuaHe(i);
            const daXong = tienDo[i];
            return (
              <Link
                key={h.slug}
                className={css.heNut}
                data-re={re === h.slug ? '' : undefined}
                style={o(p)}
                href={duongCua({ tang: 1, he: i }, he)}
                onClick={di({ tang: 1, he: i })}
                tabIndex={-1}
                {...sang(h.slug)}
              >
                <svg viewBox="-110 -110 220 220" aria-hidden="true">
                  <ellipse className={css.quyDao} rx="62" ry="30" transform="rotate(-16)" />
                  <ellipse className={css.quyDao} rx="100" ry="50" transform="rotate(-16)" />
                  {h.chom.map((c, k) => {
                    const g = (k / h.chom.length) * Math.PI * 2 + i;
                    const r = k % 2 === 0 ? 1 : 0.62;
                    const x = Math.cos(g) * 100 * r;
                    const y = Math.sin(g) * 50 * r;
                    const xong = daXong ? c.sao.every((s) => daXong.has(s.no)) : false;
                    return (
                      <circle
                        key={c.ten}
                        className={xong ? css.xong : css.chua}
                        cx={x * 0.961 + y * 0.276}
                        cy={-x * 0.276 + y * 0.961}
                        r={2.6 + Math.min(4, c.sao.length / 8)}
                      />
                    );
                  })}
                </svg>
                <Image className={css.troiNho} src={`${A}/vt-mat-troi.webp`} alt="" width={420} height={420} unoptimized />
                <span className={css.nhanHe}>
                  <b>{h.ten}</b>
                  <small>
                    {h.chom.length} chặng · {chuTienDo(saoCuaHe(h), daXong)}
                  </small>
                </span>
              </Link>
            );
          })}
          <span className={css.choTrong} style={o(CHO_TRONG)}>
            Chỗ cho khoá sau
          </span>
        </>
      );
    }
    const h = he[v.he];
    const daXong = tienDo[v.he];
    const ke = saoKe(h, daXong);
    if (v.tang === 1) {
      return (
        <>
          <svg className={css.net} viewBox="0 0 1440 740" aria-hidden="true">
            <ellipse className={css.quyDao} cx={TAM_HE.x} cy={TAM_HE.y} rx="410" ry="262" />
            {h.chom.map((c, k) => {
              const p = choCuaChom(k, h.chom.length);
              const cac = c.sao.map((_, i) => saoTrongChum(i));
              return (
                <g key={c.ten} transform={`translate(${p.x} ${p.y})`} data-re={re === `c${k}` ? '' : undefined}>
                  <polyline className={css.noi} points={cac.map((d) => `${d.x},${d.y}`).join(' ')} />
                  {c.sao.map((s, i) => (
                    <circle key={s.ma} className={lopSao(s, daXong, ke)} cx={cac[i].x} cy={cac[i].y} r="3.2" />
                  ))}
                </g>
              );
            })}
          </svg>
          <Image className={css.troiGiua} style={o(TAM_HE)} src={`${A}/vt-mat-troi.webp`} alt="" width={420} height={420} unoptimized />
          <p className={css.tenHe} style={o(TAM_HE)}>
            {h.ten}
          </p>
          {h.chom.map((c, k) => {
            const dich: ViTri = { tang: 2, he: v.he, chom: k + 1 };
            return (
              <Link
                key={c.ten}
                className={css.chomNut}
                data-re={re === `c${k}` ? '' : undefined}
                style={o(choCuaChom(k, h.chom.length))}
                href={duongCua(dich, he)}
                onClick={di(dich)}
                tabIndex={-1}
                title={c.ten}
                {...sang(`c${k}`)}
              >
                <span>
                  Chặng {k + 1} · {chuTienDo(c.sao, daXong)}
                </span>
              </Link>
            );
          })}
        </>
      );
    }
    const c = h.chom[v.chom - 1];
    const cac = duongSao(c.sao.length);
    return (
      <>
        <svg className={css.net} viewBox="0 0 1440 740" aria-hidden="true">
          <polyline className={css.noi} points={cac.map((d) => `${d.x},${d.y}`).join(' ')} />
        </svg>
        {c.sao.map((s, i) => {
          const dich: ViTri = { tang: 3, he: v.he, chom: v.chom, sao: i };
          return (
            <Link
              key={s.ma}
              className={`${css.saoNut} ${lopSao(s, daXong, ke)}`}
              data-re={re === s.ma ? '' : undefined}
              data-chon={v.tang === 3 && v.sao === i ? '' : undefined}
              style={o(cac[i])}
              href={duongCua(dich, he)}
              onClick={di(dich)}
              tabIndex={-1}
              title={s.ten}
              {...sang(s.ma)}
            >
              <i />
              <span>{s.ma}</span>
            </Link>
          );
        })}
      </>
    );
  };

  /** Ở tầng Sao máy quay tiến lại: ngôi đang chọn về giữa vùng trời bên trái phiếu. */
  const mayQuay = (v: ViTri): CSSProperties | undefined => {
    if (v.tang < 2) return undefined;
    if (v.tang !== 3) return { '--s': 1, '--dx': 0, '--dy': 0 } as CSSProperties;
    const p = duongSao(he[v.he].chom[v.chom - 1].sao.length)[v.sao];
    const s = 1.7;
    return { '--s': s, '--dx': 920 - p.x * s, '--dy': 372 - p.y * s } as CSSProperties;
  };

  /* ── mục lục: đường chính bằng chữ ── */
  const hang = (khoa: string, dich: ViTri, dau: string, ten: string, phu: string, trangThai?: string) => (
    <li key={khoa}>
      <Link className={css.hang} href={duongCua(dich, he)} onClick={di(dich)} data-tt={trangThai} {...sang(khoa)}>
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

  const kieuBay = bay
    ? ({
        '--bx': bay.tam.x,
        '--by': bay.tam.y,
      } as CSSProperties)
    : undefined;

  return (
    <main className={css.vt} data-tv-surface="2" data-tinh={tinh ? '' : undefined} data-bay={bay ? '' : undefined}>
      <div className={css.man} style={{ '--bay': `${ms}ms` } as CSSProperties}>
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
            <button
              type="button"
              className={`${css.nutDau} ${css.chiRong}`}
              aria-pressed={tinh}
              onClick={() => {
                ghiKho('local', LS_TINH, tinh ? '0' : '1');
                setTinh(!tinh);
              }}
            >
              {tinh ? 'Cho chuyển động' : 'Tạm dừng chuyển động'}
            </button>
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

          <div className={css.troi} aria-hidden="true">
            <Image className={css.nen} src={`${A}/vt-nen.webp`} alt="" width={1920} height={1072} unoptimized priority />
            <Image className={css.van} src={`${A}/vt-tinh-van.webp`} alt="" width={1440} height={804} unoptimized />
            <span className={css.lap}>
              {[0, 1].map((l) => (
                <b key={l} style={{ animationDelay: `${l * -4.5}s` }}>
                  {Array.from({ length: 14 }, (_, i) => (
                    <i
                      key={i}
                      style={o({ x: (i * 197 + l * 311) % 1400 + 20, y: (i * 131 + l * 223) % 620 + 80 })}
                    />
                  ))}
                </b>
              ))}
            </span>
            {bay && (
              <div
                key={`ra-${bay.lan}`}
                className={`${css.lop} ${bay.vaoSau ? css.raGan : css.raXa}`}
                style={kieuBay}
              >
                <div className={css.may} style={mayQuay(bay.tu)}>
                  {lopTroi(bay.tu)}
                </div>
              </div>
            )}
            <div
              key={khoaLop(vt)}
              className={`${css.lop} ${bay ? (bay.vaoSau ? css.denTuXa : css.denTuGan) : ''}`}
              style={kieuBay}
            >
              <div className={css.may} style={mayQuay(vt)}>
                {lopTroi(vt)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
