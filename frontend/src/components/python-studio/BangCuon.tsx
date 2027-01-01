'use client';
import { useEffect, useRef, useState } from 'react';
import { mepKhuat, type MepKhuat } from '@/lib/mep-khuat';

export default function BangCuon({
  className,
  nhacClass,
  children,
}: {
  className: string;
  nhacClass: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [khuat, setKhuat] = useState<MepKhuat>();
  const [daVuot, setDaVuot] = useState(false);
  useEffect(() => {
    const khung = ref.current;
    if (!khung) return;
    const xem = () => setKhuat(mepKhuat(khung));
    const vuot = () => {
      xem();
      if (khung.scrollLeft > 4) setDaVuot(true);
    };
    const coGian = new ResizeObserver(xem);
    coGian.observe(khung);
    khung.addEventListener('scroll', vuot, { passive: true });
    return () => {
      coGian.disconnect();
      khung.removeEventListener('scroll', vuot);
    };
  }, []);
  return (
    <>
      <div ref={ref} className={className} data-khuat={khuat}>
        {children}
      </div>
      {khuat && !daVuot ? <p className={nhacClass}>Vuốt ngang để xem hết bảng.</p> : null}
    </>
  );
}
