'use client';

import { useCallback, useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from '@/lib/course-progress';
import { docCup, type Cup } from '@/lib/cup';
import { docVung, type VungNut } from '@/lib/lo-trinh/vung';

function lsGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function useVung() {
  const [vung, setVung] = useState<Record<string, VungNut>>({});
  const [cup, setCup] = useState<Cup[] | null>(null);
  const [coPhien, setCoPhien] = useState<boolean | null>(null);
  const [lan, setLan] = useState(0);

  useEffect(() => {
    let song = true;
    const co = hasStoredSession({ access: lsGet(LS_ACCESS), legacyRefresh: lsGet(LS_LEGACY_REFRESH), cookie: document.cookie });
    void (async () => {
      let ra: Record<string, VungNut> | null = null;
      let raCup: Cup[] | null = null;
      if (co) {
        try {
          const res = await apiFetch('/api/courses/python_advanced/module-tests');
          const body: unknown = res.ok ? await res.json().catch(() => null) : null;
          ra = body ? docVung(body) : null;
          raCup = docCup((body as { units?: unknown } | null)?.units);
        } catch {
          ra = null;
        }
      }
      if (!song) return;
      setCoPhien(co);
      if (ra) setVung(ra);
      if (raCup) setCup(raCup);
    })();
    return () => {
      song = false;
    };
  }, [lan]);

  const lamMoi = useCallback(() => setLan((n) => n + 1), []);
  return { vung, cup, coPhien, lamMoi };
}
