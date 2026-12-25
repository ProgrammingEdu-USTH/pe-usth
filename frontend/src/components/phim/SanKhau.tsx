'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { KHO, LOAI, tepPhim } from '@/lib/phim/nhip';
import { mangYeu } from '@/lib/tai-python';

import styles from './phim.module.css';

const IT_DONG = '(prefers-reduced-motion: reduce)';
const CHO_LAU = 1200;
const BO_CUOC = 12000;

const nghe = (doi: () => void) => {
  const m = window.matchMedia(IT_DONG);
  m.addEventListener('change', doi);
  return () => m.removeEventListener('change', doi);
};
let yeuTuDau: boolean | undefined;
const mangLucMo = () => (yeuTuDau ??= mangYeu());
export const useDungYen = () =>
  useSyncExternalStore(nghe, () => window.matchMedia(IT_DONG).matches || mangLucMo(), () => false);

function chieu(v: HTMLVideoElement, toc: number) {
  v.playbackRate = toc;
  return v.play();
}

export type SanKhauProps = {
  khoa: string;
  tep: string;
  giay: number;
  nhan: string;
  ke?: readonly string[];
  toc?: number;
  dungHinh?: boolean;
  phu?: (x: CanvasRenderingContext2D, rong: number, giay: number) => void;
  onP?: (p: number) => void;
  onHet?: () => void;
  onLui?: () => void;
};

export default function SanKhau({ khoa, tep, giay, nhan, ke = [], toc = 1, dungHinh = false, phu, onP, onHet, onLui }: SanKhauProps) {
  const dungYen = useDungYen();
  const tuChay = !dungYen || Boolean(phu);
  const [luot, setLuot] = useState({ khoa, so: 0, chay: tuChay, xem: false });
  if (luot.khoa !== khoa) setLuot({ khoa, so: 0, chay: tuChay, xem: false });
  const [cacHong, setCacHong] = useState<readonly string[]>([]);
  const ghiHong = (ten: string) => setCacHong((ds) => (ds.includes(ten) ? ds : [...ds, ten]));
  const [cho, setCho] = useState(false);
  const [sanSang, setSanSang] = useState<readonly string[]>([]);

  const video = useRef<HTMLVideoElement>(null);
  const ve = useRef<HTMLCanvasElement>(null);
  const thanh = useRef<HTMLInputElement>(null);
  const anhDau = useRef<HTMLImageElement>(null);
  const anhCuoi = useRef<HTMLImageElement>(null);
  const pRef = useRef(0);
  const gio = useRef<number | null>(null);
  const goi = useRef({ phu, onP, onHet, giay });
  useEffect(() => {
    goi.current = { phu, onP, onHet, giay };
  });

  const chiAnh = dungHinh || cacHong.includes(tep) || (dungYen && !luot.xem);
  const nghi = dungYen && !luot.xem;

  const dat = useRef((p: number) => {
    const { phu: them, onP: bao, giay: dai } = goi.current;
    pRef.current = p;
    if (thanh.current) thanh.current.value = String(Math.round(p * 1000));
    bao?.(p);
    const cuoi = p > 0.5;
    if (anhDau.current && anhCuoi.current) {
      anhDau.current.style.visibility = cuoi ? 'hidden' : 'visible';
      anhCuoi.current.style.visibility = cuoi ? 'visible' : 'hidden';
    }
    const x = ve.current?.getContext('2d');
    if (!x || !them) return;
    const v = video.current;
    const phim = v && v.readyState >= 2 && !v.hidden ? v : null;
    const anh = cuoi ? anhCuoi.current : anhDau.current;
    x.clearRect(0, 0, KHO[0], KHO[1]);
    if (phim) x.drawImage(phim, 0, 0, KHO[0], KHO[1]);
    else if (anh?.complete && anh.naturalWidth) x.drawImage(anh, 0, 0, KHO[0], KHO[1]);
    else return;
    them(x, KHO[0], phim ? (gio.current ?? phim.currentTime) : cuoi ? dai : 0);
  });

  useEffect(() => {
    const p = dungHinh || !nghi ? 0 : 1;
    if (luot.xem && luot.so === 0) return;
    if (video.current) video.current.currentTime = p * giay;
    dat.current(p);
  }, [khoa, luot.so, luot.xem, nghi, dungHinh, giay]);

  useEffect(() => {
    const v = video.current;
    if (v && !chiAnh) {
      v.currentTime = pRef.current * giay;
      dat.current(pRef.current);
    }
  }, [chiAnh, tep, giay]);

  useEffect(() => {
    if (phu) dat.current(pRef.current);
  }, [phu]);

  useEffect(() => {
    if (dungHinh) return;
    const v = chiAnh ? null : video.current;
    if (!luot.chay) {
      v?.pause();
      return;
    }
    let con = true;
    let hen = 0;
    let truoc = 0;
    if (v) {
      chieu(v, toc).catch((e: DOMException) => {
        if (!con || e.name !== 'NotAllowedError') return;
        if (goi.current.phu) ghiHong(tep);
        else setLuot((x) => (x.khoa === khoa ? { ...x, chay: false } : x));
      });
    }
    const buoc = (luc: number, hinh?: VideoFrameCallbackMetadata) => {
      if (!con) return;
      if (v) {
        gio.current = hinh?.mediaTime ?? null;
        dat.current(Math.min(1, v.currentTime / giay));
        gio.current = null;
      } else {
        const p = Math.min(1, pRef.current + (truoc ? Math.min(0.25, (luc - truoc) / 1000) : 0) * (toc / giay));
        truoc = luc;
        dat.current(p);
        if (p >= 1) return het();
      }
      hen = v?.requestVideoFrameCallback ? v.requestVideoFrameCallback(buoc) : requestAnimationFrame(buoc);
    };
    const het = () => {
      if (!con) return;
      con = false;
      dat.current(1);
      setLuot((x) => (x.khoa === khoa ? { ...x, chay: false } : x));
      goi.current.onHet?.();
    };
    v?.addEventListener('ended', het);
    hen = v?.requestVideoFrameCallback ? v.requestVideoFrameCallback(buoc) : requestAnimationFrame(buoc);
    return () => {
      con = false;
      v?.removeEventListener('ended', het);
      if (v?.requestVideoFrameCallback) v.cancelVideoFrameCallback(hen);
      else cancelAnimationFrame(hen);
    };
  }, [khoa, luot.so, luot.chay, chiAnh, dungHinh, tep, giay, toc]);

  useEffect(() => {
    if (!luot.chay || chiAnh) return;
    let cu = -1;
    let dung = 0;
    const nhip = setInterval(() => {
      const luc = video.current?.currentTime ?? 0;
      dung = luc === cu && !document.hidden ? dung + 300 : 0;
      cu = luc;
      setCho(dung >= CHO_LAU);
      if (dung >= BO_CUOC) ghiHong(tep);
    }, 300);
    return () => {
      clearInterval(nhip);
      setCho(false);
    };
  }, [luot.chay, chiAnh, khoa, tep]);

  const tua = (p: number) => {
    const moiHet = p >= 1 && pRef.current < 1;
    if (luot.chay) setLuot((x) => ({ ...x, chay: false }));
    const v = video.current;
    if (v && !v.seeking) v.currentTime = p * giay;
    dat.current(p);
    if (moiHet) onHet?.();
  };

  const bamChay = () => {
    if (luot.chay) return setLuot((x) => ({ ...x, chay: false }));
    const lai = pRef.current >= 1;
    if (lai) {
      pRef.current = 0;
      setCacHong((ds) => ds.filter((x) => x !== tep));
    }
    setLuot((x) => ({ ...x, so: lai ? x.so + 1 : x.so, chay: true, xem: true }));
  };

  const cac = chiAnh ? [] : [...new Set([tep, ...(sanSang.includes(tep) && !dungYen ? ke : [])])];
  return (
    <div className={styles.san}>
      <div className={styles.canh} role="img" aria-label={nhan} data-cach={chiAnh ? 'anh' : 'phim'}>
        <picture>
          <img ref={anhDau} src={tepPhim(`${tep}-dau`, 'webp')} alt="" width={KHO[0]} height={KHO[1]} onLoad={() => dat.current(pRef.current)} />
        </picture>
        <picture>
          <img ref={anhCuoi} src={tepPhim(`${tep}-cuoi`, 'webp')} alt="" width={KHO[0]} height={KHO[1]} onLoad={() => dat.current(pRef.current)} />
        </picture>
        {cac.map((x) => (
          <video
            key={x}
            ref={x === tep ? video : undefined}
            hidden={x !== tep}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            width={KHO[0]}
            height={KHO[1]}
            onCanPlayThrough={() => setSanSang((ds) => (ds.includes(x) ? ds : [...ds, x]))}
            onSeeked={
              x === tep
                ? (e) => {
                    const v = e.currentTarget;
                    const dich = Math.min(pRef.current * giay, v.duration || giay);
                    if (v.paused && Math.abs(v.currentTime - dich) > 0.04) v.currentTime = dich;
                    dat.current(pRef.current);
                  }
                : undefined
            }
          >
            {LOAI.map(([duoi, type], i) => (
              <source key={duoi} src={tepPhim(x, duoi)} type={type} onError={i === LOAI.length - 1 ? () => ghiHong(x) : undefined} />
            ))}
          </video>
        ))}
        {phu && <canvas ref={ve} width={KHO[0]} height={KHO[1]} />}
        {cho && <span className={styles.cho}>Đang tải cảnh phim…</span>}
      </div>
      {!dungHinh && (
        <div className={styles.tua}>
          {onLui && (
            <button type="button" className={styles.nutTua} aria-label="Cảnh trước" onClick={onLui}>
              <span aria-hidden="true">❘◀</span>
            </button>
          )}
          <button type="button" className={styles.nutTua} aria-label={luot.chay ? 'Dừng cảnh' : 'Xem lại cảnh này'} onClick={bamChay}>
            <span aria-hidden="true">{luot.chay ? '❚❚' : '▶'}</span>
          </button>
          <input
            ref={thanh}
            type="range"
            min={0}
            max={1000}
            defaultValue={0}
            aria-label="Kéo để tua cảnh"
            onChange={(e) => tua(Number(e.target.value) / 1000)}
          />
        </div>
      )}
    </div>
  );
}
