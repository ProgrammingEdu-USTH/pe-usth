'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { BANG, type Bo, type Khung } from '@/lib/phim/khung';
import { veCanh } from '@/lib/phim/tranh';
import { dungVe, type Song } from '@/lib/phim/ve';

import styles from './phim.module.css';

const NGHI_SAU = 20;
const GIAY_MOI_CHU = 0.055;

export type SanKhauProps = {
  khoa: string;
  giay: number;
  tinh: (p: number, bo: Bo) => Khung;
  onP?: (p: number) => void;
  onHet?: () => void;
  nhan: string;
  loi?: readonly { tu: number; ai: 'Linh' | 'Nhanh' | ''; cau: string }[];
  onLui?: () => void;
};

export default function SanKhau({ khoa, giay, tinh, onP, onHet, onLui, nhan, loi }: SanKhauProps) {
  const khungRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const thanhRef = useRef<HTMLInputElement>(null);
  const pRef = useRef(0);
  const songRef = useRef({ giay: 0, sau: 0 });
  const veRef = useRef<ReturnType<typeof dungVe> | null>(null);
  const [bo, setBo] = useState<Bo>('rong');
  const [luot, setLuot] = useState({ khoa, so: 0, chay: true });
  if (luot.khoa !== khoa) setLuot({ khoa, so: 0, chay: true });
  const goi = useRef({ tinh, onP, onHet, loi, giay });
  useEffect(() => {
    goi.current = { tinh, onP, onHet, loi, giay };
  });

  useEffect(() => {
    const el = khungRef.current!;
    const doi = new ResizeObserver(() => setBo(el.clientWidth < 660 ? 'hep' : 'rong'));
    doi.observe(el);
    return () => doi.disconnect();
  }, []);

  const tranh = useMemo(() => ({ __html: veCanh(bo) }), [bo]);
  useEffect(() => {
    veRef.current = dungVe(svgRef.current!, bo);
  }, [bo]);

  const datRef = useRef((p: number, b: Bo, buoc = 1) => {
    const { tinh: t, onP: bao, loi: cac = [], giay: dai } = goi.current;
    const song = songRef.current;
    const doi = p !== pRef.current;
    pRef.current = p;
    const cau = cac.findLast((x) => p >= x.tu);
    const daNoi = cau ? (p - cau.tu) * dai + song.sau : 0;
    const noi: Song['noi'] = cau && song.giay && daNoi < 0.3 + cau.cau.length * GIAY_MOI_CHU ? cau.ai : '';
    veRef.current?.(t(p, b), { giay: song.giay, buoc, noi });
    if (thanhRef.current) thanhRef.current.value = String(Math.round(p * 1000));
    if (doi || buoc === 1) bao?.(p);
  });

  const lanRef = useRef('');
  useEffect(() => {
    const lan = `${khoa}:${luot.so}`;
    const dat = datRef.current;
    const song = songRef.current;
    const giam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moi = lanRef.current !== lan;
    if (moi) {
      lanRef.current = lan;
      pRef.current = giam ? 1 : 0;
      song.sau = 0;
    }
    if (giam) song.giay = 0;
    dat(pRef.current, bo);
    if (!luot.chay && (giam || pRef.current < 1)) return;
    let truoc = 0;
    let hen = 0;
    const buoc = (luc: number) => {
      if (!luot.chay && pRef.current < 1) return;
      const troi = truoc ? Math.min(0.05, (luc - truoc) / 1000) : 0;
      if (!luot.chay && truoc && luc - truoc < 30) {
        hen = requestAnimationFrame(buoc);
        return;
      }
      truoc = luc;
      if (!giam) song.giay += troi;
      if (!luot.chay) song.sau += troi;
      const p = luot.chay ? Math.min(1, pRef.current + troi / giay) : 1;
      dat(p, bo, troi || 0.001);
      if (p < 1 || (!luot.chay && song.sau < NGHI_SAU)) hen = requestAnimationFrame(buoc);
      else if (luot.chay) {
        setLuot((x) => (x.khoa === khoa ? { ...x, chay: false } : x));
        goi.current.onHet?.();
      }
    };
    hen = requestAnimationFrame(buoc);
    return () => cancelAnimationFrame(hen);
  }, [khoa, luot.so, luot.chay, bo, giay]);

  const B = BANG[bo];
  return (
    <div ref={khungRef} className={styles.san}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${B.w} ${B.h}`}
        className={styles.canh}
        role="img"
        aria-label={nhan}
        fontFamily="'Patrick Hand', 'Be Vietnam Pro', sans-serif"
        dangerouslySetInnerHTML={tranh}
      />
      <div className={styles.tua}>
        {onLui && (
          <button type="button" className={styles.nutTua} aria-label="Cảnh trước" onClick={onLui}>
            <span aria-hidden="true">❘◀</span>
          </button>
        )}
        <button
          type="button"
          className={styles.nutTua}
          aria-label={luot.chay ? 'Dừng cảnh' : 'Xem lại cảnh này'}
          onClick={() =>
            setLuot((x) => (x.chay ? { ...x, chay: false } : pRef.current >= 1 ? { ...x, so: x.so + 1, chay: true } : { ...x, chay: true }))
          }
        >
          <span aria-hidden="true">{luot.chay ? '❚❚' : '▶'}</span>
        </button>
        <input
          ref={thanhRef}
          type="range"
          min={0}
          max={1000}
          defaultValue={0}
          aria-label="Kéo để tua cảnh"
          onChange={(e) => {
            const p = Number(e.target.value) / 1000;
            setLuot((x) => (x.chay ? { ...x, chay: false } : x));
            const moiHet = p >= 1 && pRef.current < 1;
            songRef.current.sau = 0;
            datRef.current(p, bo);
            if (moiHet) onHet?.();
          }}
        />
      </div>
    </div>
  );
}
