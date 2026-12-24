'use client';

import { useEffect, useRef, useState } from 'react';

import { BANG, SO_COC, type Bo, type Khung } from '@/lib/phim/khung';

import styles from './phim.module.css';

const ANH = '/quan-may/phim';
const HOP = ['morning', 'afternoon', 'cups', 'revenue'];
const HOP_MAU: Record<string, string> = { morning: '#c98a4b', afternoon: '#b9774a', cups: '#4c8f7b', revenue: '#8a6bb0' };
const TAM_LINH = ['happy', 'think', 'worry', 'wow'] as const;
const day = (n: number) => Array.from({ length: n }, (_, i) => i);

const gon = (chu: string, dai: number) => (chu.length > dai ? `${chu.slice(0, dai - 1)}…` : chu);

function ve(svg: SVGSVGElement, k: Khung) {
  for (const el of svg.querySelectorAll<SVGGElement>('[data-vat]')) {
    const v = k.vat[el.dataset.vat!];
    if (!v || v[3] <= 0.004) {
      el.style.visibility = 'hidden';
      continue;
    }
    el.style.visibility = 'visible';
    el.setAttribute('transform', `translate(${v[0].toFixed(1)} ${v[1].toFixed(1)}) scale(${v[2].toFixed(3)})`);
    el.style.opacity = v[3].toFixed(3);
  }
  for (const el of svg.querySelectorAll<SVGGElement>('[data-so]')) {
    const chu = gon(k.chu[el.dataset.so!] ?? '', 8);
    const text = el.querySelector('text')!;
    if (text.textContent === chu) continue;
    text.textContent = chu;
    const rong = 30 + chu.length * 15;
    const giay = el.querySelector('rect')!;
    giay.setAttribute('width', String(rong));
    giay.setAttribute('x', String(-rong / 2));
  }
  for (const el of svg.querySelectorAll<SVGImageElement>('[data-linh]'))
    el.style.visibility = el.dataset.linh === k.linh ? 'visible' : 'hidden';
  svg.querySelector<SVGElement>('[data-may="loi"]')!.style.visibility = k.loi ? 'visible' : 'hidden';
  svg.querySelector('[data-kinh]')!.setAttribute('fill', k.loi ? '#45202c' : '#1d3b40');
  const man = svg.querySelector<SVGTextElement>('[data-man]')!;
  const chu = gon(k.man, 16);
  if (man.textContent !== chu) {
    man.textContent = chu;
    man.setAttribute('font-size', String(Number(man.dataset.man) * (chu.length > 6 ? 0.38 : chu.length > 4 ? 0.72 : 1)));
  }
  man.setAttribute('fill', k.loi ? '#ffb3a0' : '#b6f5dc');
  const keo = svg.querySelector('[data-keo]')!;
  const tien = k.chu.keo ?? '0';
  if (keo.textContent !== tien) keo.textContent = tien;
}

function Coc() {
  return (
    <g stroke="#1b0f16" strokeWidth="2" strokeLinejoin="round">
      <path d="M13 -7 q13 -2 11 8 q-2 9 -14 8" fill="none" strokeWidth="5" />
      <path d="M13 -7 q13 -2 11 8 q-2 9 -14 8" fill="none" stroke="#f3e7d6" strokeWidth="2" />
      <path d="M-17 -13 L17 -13 L12 15 Q0 19 -12 15 Z" fill="#f7ecdc" />
      <path d="M-15.6 -5 L15.6 -5 L14.6 1 L-14.6 1 Z" fill="#d98a5c" stroke="none" />
      <ellipse cx="0" cy="-13" rx="17" ry="4.6" fill="#6b3f2a" />
    </g>
  );
}

function Tien() {
  return (
    <g stroke="#1b0f16" strokeWidth="1.8">
      <rect x="-21" y="-12" width="42" height="24" rx="3" fill="#7fb489" />
      <rect x="-17" y="-8.4" width="34" height="16.8" rx="2" fill="none" stroke="#3f7a55" strokeWidth="1.2" />
      <text y="6" textAnchor="middle" fontSize="16" fill="#173a26" stroke="none">15</text>
    </g>
  );
}

function Khay({ rong, cao, nhan }: { rong: number; cao: number; nhan: string }) {
  return (
    <g stroke="#1b0f16" strokeWidth="2.4" strokeLinejoin="round">
      <rect x={-rong / 2} y={-cao / 2} width={rong} height={cao} rx="12" fill="#5a3324" />
      <rect x={-rong / 2 + 9} y={-cao / 2 + 9} width={rong - 18} height={cao - 18} rx="7" fill="#7a4a30" strokeWidth="1.4" />
      <rect x={-rong / 2} y={cao / 2 - 2} width={rong} height="36" rx="9" fill="#8f5836" />
      <text x={-rong / 2 + 18} y={cao / 2 + 24} fontSize="25" fill="#ffeacb" stroke="none">{nhan}</text>
    </g>
  );
}

const DAY = (
  <g>
    <rect x="-68" y="-40" width="136" height="92" rx="7" fill="#2b1a1c" stroke="#1b0f16" strokeWidth="2.4" />
    <path d="M-68 -40 l-13 -16 h162 l-13 16 z" fill="#3b2524" stroke="#1b0f16" strokeWidth="2.4" strokeLinejoin="round" />
  </g>
);

export type SanKhauProps = {
  khoa: string;
  giay: number;
  tinh: (p: number, bo: Bo) => Khung;
  onP?: (p: number) => void;
  onHet?: () => void;
  nhan: string;
  moNhan?: string;
  onLui?: () => void;
};

export default function SanKhau({ khoa, giay, tinh, onP, onHet, onLui, nhan, moNhan }: SanKhauProps) {
  const khungRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const thanhRef = useRef<HTMLInputElement>(null);
  const pRef = useRef(0);
  const [bo, setBo] = useState<Bo>('rong');
  const [luot, setLuot] = useState({ khoa, so: 0, chay: true });
  if (luot.khoa !== khoa) setLuot({ khoa, so: 0, chay: true });
  const goi = useRef({ tinh, onP, onHet });
  useEffect(() => {
    goi.current = { tinh, onP, onHet };
  });

  useEffect(() => {
    const el = khungRef.current!;
    const doi = new ResizeObserver(() => setBo(el.clientWidth < 660 ? 'hep' : 'rong'));
    doi.observe(el);
    return () => doi.disconnect();
  }, []);

  const datRef = useRef((p: number, b: Bo) => {
    pRef.current = p;
    if (svgRef.current) ve(svgRef.current, goi.current.tinh(p, b));
    if (thanhRef.current) thanhRef.current.value = String(Math.round(p * 1000));
    goi.current.onP?.(p);
  });

  const lanRef = useRef('');
  useEffect(() => {
    const lan = `${khoa}:${luot.so}`;
    const dat = datRef.current;
    const giam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lanRef.current !== lan) {
      lanRef.current = lan;
      pRef.current = giam ? 1 : 0;
    }
    dat(pRef.current, bo);
    if (!luot.chay) return;
    let truoc = 0;
    let hen = 0;
    const buoc = (luc: number) => {
      const them = truoc ? Math.min(0.05, (luc - truoc) / 1000) / giay : 0;
      truoc = luc;
      const p = Math.min(1, pRef.current + them);
      dat(p, bo);
      if (p < 1) hen = requestAnimationFrame(buoc);
      else {
        setLuot((x) => (x.khoa === khoa ? { ...x, chay: false } : x));
        goi.current.onHet?.();
      }
    };
    hen = requestAnimationFrame(buoc);
    return () => cancelAnimationFrame(hen);
  }, [khoa, luot.so, luot.chay, bo, giay]);

  const B = BANG[bo];
  const [mx, my, mw] = B.may;
  const mh = mw * (300 / 340);
  const [lx, ly, lw] = B.linh;
  const [nx, ny, nw] = B.nen;
  const tl = nw / 2400;
  const khaySang = [4 * B.khay[0] + 26, 3 * B.khay[1] + 26] as const;
  const khayChieu = [3 * B.khay[0] + 26, 3 * B.khay[1] + 26] as const;

  return (
    <div ref={khungRef} className={styles.san}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${B.w} ${B.h}`}
        className={styles.canh}
        role="img"
        aria-label={nhan}
        fontFamily="'Patrick Hand', 'Be Vietnam Pro', sans-serif"
      >
        <image href={`${ANH}/nen.webp`} x={nx} y={ny} width={nw} height={nw * (1160 / 2400)} />
        <g transform={`translate(${nx + 757 * tl} ${ny + 260 * tl}) scale(${tl})`}>
          <rect x="6" y="6" width="243" height="168" rx="4" fill="#233b3a" />
          <text x="127" y="62" fontSize="38" textAnchor="middle" fill="#f3e7d6">{bo === 'hep' ? 'mỗi cốc' : 'hôm nay'}</text>
          <text x="127" y={bo === 'hep' ? 118 : 130} fontSize={bo === 'hep' ? 58 : 46} textAnchor="middle" fill="#ffd9a0">{bo === 'hep' ? '15k' : 'mỗi cốc 15k'}</text>
        </g>
        {TAM_LINH.map((t) => (
          <image key={t} data-linh={t} href={`${ANH}/linh-${t}.webp`} x={lx} y={ly} width={lw} height={lw * (468 / 371)} style={{ visibility: t === 'happy' ? 'visible' : 'hidden' }} />
        ))}
        <rect x="-4" y={B.mat} width={B.w + 8} height={B.h - B.mat + 4} fill="#7b4630" stroke="#1b0f16" strokeWidth="2.6" />
        <rect x="0" y={B.mat + 2} width={B.w} height="12" fill="#a8683f" />
        {day(4).map((i) => (
          <path key={i} d={`M0 ${B.mat + 60 + i * 62} H${B.w}`} stroke="#623524" strokeWidth="2" opacity=".55" />
        ))}
        <image href={`${ANH}/nhanh.webp`} x={mx} y={my} width={mw} height={mh} />
        <image data-may="loi" href={`${ANH}/nhanh-loi.webp`} x={mx} y={my} width={mw} height={mh} style={{ visibility: 'hidden' }} />
        <rect data-kinh="" x={mx + mw * 0.115} y={my + mh * 0.123} width={mw * 0.77} height={mh * 0.55} rx="4" fill="#1d3b40" />
        <text x={mx + mw * 0.16} y={my + mh * 0.24} fontSize={mw * 0.085} fill="#7fd9bb" fontFamily="monospace" fontWeight="700">&gt;_</text>
        {moNhan && <text x={mx + mw * 0.5} y={my + mh * 0.24} fontSize={mw * 0.085} fill="#a9cfc6" textAnchor="middle">{moNhan}</text>}
        <text key={bo} data-man={mw * (moNhan ? 0.2 : 0.24)} x={mx + mw * 0.5} y={my + mh * (moNhan ? 0.53 : 0.49)} textAnchor="middle" fontSize={mw * 0.2} fill="#b6f5dc" />

        <g data-vat="khaySang"><Khay rong={khaySang[0]} cao={khaySang[1]} nhan="Sáng" /></g>
        <g data-vat="khayChieu"><Khay rong={khayChieu[0]} cao={khayChieu[1]} nhan="Chiều" /></g>
        {HOP.map((t) => <g key={t} data-vat={`hop-${t}`}>{DAY}</g>)}
        <g data-vat="keo">
          <rect x="-84" y="-50" width="168" height="100" rx="8" fill="#2b1a1c" stroke="#1b0f16" strokeWidth="2.4" />
        </g>
        {day(SO_COC).map((i) => <g key={i} data-vat={`tienCu${i}`}><Tien /></g>)}
        {day(SO_COC).map((i) => <g key={i} data-vat={`coc${i}`}><Coc /></g>)}
        {day(SO_COC).map((i) => <g key={i} data-vat={`tien${i}`}><Tien /></g>)}
        <g data-vat="keo">
          <rect x="-90" y="34" width="180" height="50" rx="8" fill="#a8683f" stroke="#1b0f16" strokeWidth="2.4" />
          <text x="-76" y="66" fontSize="20" fill="#2b1512">ngăn kéo</text>
          <text data-keo="" x="78" y="69" fontSize="30" textAnchor="end" fill="#fff3dc">0</text>
        </g>
        {day(8).map((i) => (
          <g key={i} data-vat={`so${i}`} data-so={`so${i}`}>
            <rect x="-30" y="-24" width="60" height="46" rx="6" fill="#fff6e3" stroke="#1b0f16" strokeWidth="2.2" />
            <text y="11" textAnchor="middle" fontSize="33" fill="#3a1f1a" />
          </g>
        ))}
        {HOP.map((t) => (
          <g key={t} data-vat={`hop-${t}`}>
            <rect x="-72" y="-26" width="144" height="80" rx="7" fill={HOP_MAU[t]} stroke="#1b0f16" strokeWidth="2.4" />
            <rect x="-60" y="-4" width="120" height="34" rx="4" fill="#fff6e3" stroke="#1b0f16" strokeWidth="1.8" />
            <text y="20" textAnchor="middle" fontSize="21" fill="#2b1512" fontFamily="'JetBrains Mono', ui-monospace, Menlo, monospace" fontWeight="600">{t}</text>
          </g>
        ))}
      </svg>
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
            datRef.current(p, bo);
            if (moiHet) onHet?.();
          }}
        />
      </div>
    </div>
  );
}
