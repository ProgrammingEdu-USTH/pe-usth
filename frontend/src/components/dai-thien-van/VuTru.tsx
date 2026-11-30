'use client';

/**
 * VŨ TRỤ KHOÁ HỌC — bốn tầng Vũ trụ → Hệ (khoá) → Chòm (học phần) → Sao (bài), board 3 của concept "Đài thiên văn".
 * Bốn khoá là bốn hệ NGANG HÀNG. Màn rộng có WebGL: bầu trời 3D (`lib/dai-thien-van/canh-3d.ts`, nạp lười); không
 * dựng được thì bản đồ phẳng; màn hẹp chỉ còn mục lục.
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
import type { Canh3D } from '@/lib/dai-thien-van/canh-3d';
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
/** Bản đồ chỉ hiện ở màn rộng; dưới ngưỡng này (khớp CSS) không tải three.js. */
const MAN_HEP = '(max-width: 1099px), (max-height: 559px)';

/** Máy có card đồ hoạ vẽ nổi cảnh 3D không. Không có WebGL 2, hoặc chỉ vẽ được bằng CPU, thì đừng tải three.js. */
function veDuoc3d(): boolean {
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!g) return false;
  // Cờ trên không đủ: Chromium không có card vẫn cấp ngữ cảnh vẽ bằng CPU (đo 30/11: ca trình duyệt mất 40 giây).
  const t = g.getExtension('WEBGL_debug_renderer_info');
  const ten = t ? String(g.getParameter(t.UNMASKED_RENDERER_WEBGL)) : '';
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(ten);
}

/**
 * Đặt nhãn theo vật trong cảnh: giữ trọn trong khung, đẩy xuống khi đè nhau (hành tinh đi trên quỹ đạo nên không thể
 * chừa chỗ sẵn), và ẩn nhãn nào rơi vào dưới cột mục lục — chữ lờ mờ sau cột đọc thành lỗi.
 */
function datNhan(lop: HTMLElement, cot: HTMLElement | null, canh: Canh3D) {
  const ds = Array.from(lop.querySelectorAll<HTMLElement>('[data-khoa]')).map((e) => ({ e, p: canh.chieu(e.dataset.khoa!) }));
  ds.sort((a, b) => a.p.y - b.p.y);
  const rong = lop.clientWidth;
  const cao = lop.clientHeight;
  const dinh = (lop.parentElement?.offsetTop ?? 0) as number;
  const che = cot ? { x: cot.offsetLeft + cot.offsetWidth, y: cot.offsetTop + cot.offsetHeight - dinh } : { x: 0, y: 0 };
  const da: { x: number; y: number; w: number; h: number }[] = [];
  for (const { e, p } of ds) {
    const w = e.offsetWidth;
    const h = e.offsetHeight;
    const x = Math.max(4, Math.min(rong - w - 4, p.x - w / 2));
    let y = Math.max(4, Math.min(cao - h - 4, p.y));
    for (let lan = 0; lan < 6; lan += 1) {
      const de = da.find((o) => x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h);
      if (!de) break;
      y = de.y + de.h + 2;
    }
    const hien = p.hien && !(x < che.x && y < che.y) && y + h <= cao;
    if (hien) da.push({ x, y, w, h });
    e.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    e.style.visibility = hien ? 'visible' : 'hidden';
  }
}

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
  /** 'cho' = chưa biết; 'co' = bầu trời 3D đang chạy; 'khong' = máy không dựng được (hoặc màn hẹp): bản đồ phẳng. */
  const [ba, setBa] = useState<'cho' | 'co' | 'khong'>('cho');
  const [dangBay, setDangBay] = useState(false);
  const khung3d = useRef<HTMLDivElement>(null);
  const lopNhan = useRef<HTMLDivElement>(null);
  const cotMuc = useRef<HTMLElement>(null);
  const canh3d = useRef<Canh3D | null>(null);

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

  /** Đang bay: bầu trời 3D tự báo khi tới nơi; bản đồ phẳng đi theo đồng hồ của hai lớp. */
  const dangO = ba === 'co' ? dangBay : bay !== null;

  // Các hàm bầu trời gọi ngược luôn đọc bản mới nhất.
  const goiLai = useRef({ toi, vt });
  useEffect(() => {
    goiLai.current = { toi, vt };
  }, [toi, vt]);

  useEffect(() => {
    let huy = false;
    const hep = window.matchMedia(MAN_HEP);
    const bo = () => {
      canh3d.current?.huy();
      canh3d.current = null;
    };
    const dung = () => {
      if (hep.matches) {
        bo();
        queueMicrotask(() => !huy && setBa('khong'));
        return;
      }
      if (canh3d.current) return;
      if (!veDuoc3d()) {
        queueMicrotask(() => !huy && setBa('khong'));
        return;
      }
      queueMicrotask(() => !huy && !canh3d.current && setBa('cho'));
      import('@/lib/dai-thien-van/canh-3d')
        .then(({ taoCanh }) => {
          if (huy || canh3d.current || hep.matches || !khung3d.current) return;
          const dungYen = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const canh: Canh3D | null = taoCanh(khung3d.current, he, {
            dung: dungYen,
            onKhung: () => {
              if (lopNhan.current && canh3d.current) datNhan(lopNhan.current, cotMuc.current, canh3d.current);
            },
            onToi: () => setDangBay(false),
            onHong: () => {
              bo();
              setDangBay(false);
              setBa('khong');
            },
            onChon: (v) => goiLai.current.toi(v),
            onRe: (k) => {
              const [loai, a, b] = (k ?? '').split(':');
              setRe(!k ? null : loai === 'h' ? he[Number(a)].slug : loai === 'c' ? `c${b}` : a);
            },
          });
          if (!canh) {
            setBa('khong');
            return;
          }
          canh3d.current = canh;
          canh.tinh(docKho('local', LS_TINH) === '1');
          // Lần đầu vào: máy quay lao từ ngoài sâu vào tới tầng được hỏi.
          setDangBay(!dungYen);
          canh.toi(goiLai.current.vt, 2600);
          setBa('co');
        })
        .catch(() => {
          if (!huy) setBa('khong');
        });
    };
    dung();
    hep.addEventListener('change', dung);
    return () => {
      huy = true;
      hep.removeEventListener('change', dung);
      bo();
    };
  }, [he]);

  const daBayToi = useRef(duong);
  useEffect(() => {
    if (daBayToi.current === duong) return;
    daBayToi.current = duong;
    if (!canh3d.current) return;
    setDangBay(true);
    canh3d.current.toi(goiLai.current.vt, ms * 2.2);
  }, [duong, ms]);

  const khoaTienDo = tienDo.map((t) => (t ? [...t].join(',') : '-')).join('|');
  useEffect(() => {
    canh3d.current?.tienDo(
      khoaTienDo.split('|').map((t) => (t === '-' ? null : new Set(t.split(',').filter(Boolean).map(Number)))),
    );
  }, [khoaTienDo, ba]);
  useEffect(() => {
    canh3d.current?.tinh(tinh);
  }, [tinh, ba]);
  const iHe = vt.tang === 0 ? -1 : vt.he;
  useEffect(() => {
    const i = he.findIndex((h) => h.slug === re);
    canh3d.current?.re(!re ? null : vt.tang === 0 ? `h:${i}` : vt.tang === 1 ? `c:${iHe}:${re.slice(1)}` : `s:${re}`);
  }, [re, vt.tang, iHe, he, ba]);

  // Esc giữa lúc bay: tới đích NGAY. Esc khi đã đứng: lùi một tầng.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (dangO) {
        setBay(null);
        setDangBay(false);
        canh3d.current?.ketThucBay();
        return;
      }
      const tren = tangTren(vt);
      if (tren) toi(tren);
    };
    document.addEventListener('keydown', phim);
    return () => document.removeEventListener('keydown', phim);
  }, [dangO, vt, toi]);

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
    if (window.matchMedia('(max-width: 1099px), (max-height: 559px)').matches) {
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

  /* ── nhãn đi theo vật trong bầu trời 3D: vẫn là liên kết thật, cùng đích với mục lục ── */
  const nhan3d = (khoa: string, khoaRe: string, dich: ViTri, ten: string, phu?: string, lop?: string) => (
    <Link
      key={khoa}
      data-khoa={khoa}
      data-re={re === khoaRe ? '' : undefined}
      data-chon={saoDang && khoaRe === saoDang.ma ? '' : undefined}
      className={`${css.nhan3} ${lop ?? ''}`}
      href={duongCua(dich, he)}
      onClick={di(dich)}
      tabIndex={-1}
      {...sang(khoaRe)}
    >
      <b>{ten}</b>
      {phu && <small>{phu}</small>}
    </Link>
  );
  const cacNhan = () => {
    if (vt.tang === 0) {
      return (
        <>
          {he.map((h, i) =>
            nhan3d(
              `h:${i}`,
              h.slug,
              { tang: 1, he: i },
              h.ten,
              `${h.chom.length} chặng · ${chuTienDo(saoCuaHe(h), tienDo[i])}`,
              css.nhanLon,
            ),
          )}
          <span data-khoa="trong" className={`${css.nhan3} ${css.nhanTrong}`}>
            Chỗ cho khoá sau
          </span>
        </>
      );
    }
    const h = he[vt.he];
    if (vt.tang === 1) {
      return h.chom.map((c, k) =>
        nhan3d(
          `c:${vt.he}:${k}`,
          `c${k}`,
          { tang: 2, he: vt.he, chom: k + 1 },
          `Chặng ${k + 1}`,
          chuTienDo(c.sao, tienDo[vt.he]),
        ),
      );
    }
    return h.chom[vt.chom - 1].sao.map((s, i) =>
      nhan3d(`s:${s.ma}`, s.ma, { tang: 3, he: vt.he, chom: vt.chom, sao: i }, s.ma, undefined, css.nhanMa),
    );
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
    <main
      className={css.vt}
      data-tinh={tinh ? '' : undefined}
      data-ba={ba}
      data-bay={dangO ? '' : undefined}
    >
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

          <aside className={css.cot} aria-label="Mục lục" ref={cotMuc}>
            <h2 className={css.cotTen} ref={dauMuc} tabIndex={-1}>
              {tenTang}
            </h2>
            {mucLuc()}
            {vt.tang > 0 && <p className={css.esc}>Phím Esc: lùi một tầng.</p>}
          </aside>

          <div className={css.troi} aria-hidden="true">
            <div className={css.khung3d} ref={khung3d} />
            {ba === 'co' && (
              <>
                <div className={css.lopNhan} ref={lopNhan}>
                  {cacNhan()}
                </div>
                <p className={css.meo}>Kéo để xoay · cuộn để lại gần · bấm một vật để bay tới</p>
              </>
            )}
            {ba === 'khong' && (
              <>
                <Image className={css.nen} src={`${A}/vt-nen.webp`} alt="" width={1920} height={1072} unoptimized priority />
                <Image className={css.van} src={`${A}/vt-tinh-van.webp`} alt="" width={1440} height={804} unoptimized />
                <span className={css.lap}>
                  {[0, 1].map((l) => (
                    <b key={l} style={{ animationDelay: `${l * -4.5}s` }}>
                      {Array.from({ length: 14 }, (_, i) => (
                        <i key={i} style={o({ x: ((i * 197 + l * 311) % 1400) + 20, y: ((i * 131 + l * 223) % 620) + 80 })} />
                      ))}
                    </b>
                  ))}
                </span>
                {bay && (
                  <div key={`ra-${bay.lan}`} className={`${css.lop} ${bay.vaoSau ? css.raGan : css.raXa}`} style={kieuBay}>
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
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
