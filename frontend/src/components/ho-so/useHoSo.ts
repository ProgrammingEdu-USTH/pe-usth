'use client';

import { useCallback, useEffect, useState } from 'react';

import { docHoSo, napMayChu } from '@/lib/ho-so/doc';
import { guiKhaoSat } from '@/lib/ho-so/dong-bo';
import { HO_SO_TRONG, type HoSo } from '@/lib/ho-so/kieu';

export function useHoSo() {
  const [hoSo, setHoSo] = useState<HoSo>(HO_SO_TRONG);
  const [sanSang, setSanSang] = useState(false);
  const docLai = useCallback(() => setHoSo(docHoSo()), []);

  useEffect(() => {
    let song = true;
    const khung = window.requestAnimationFrame(() => {
      docLai();
      setSanSang(true);
    });
    void napMayChu().then((mc) => {
      if (song) docLai();
      void guiKhaoSat(mc);
    });
    window.addEventListener('storage', docLai);
    return () => {
      song = false;
      window.cancelAnimationFrame(khung);
      window.removeEventListener('storage', docLai);
    };
  }, [docLai]);

  return { hoSo, sanSang, docLai };
}
