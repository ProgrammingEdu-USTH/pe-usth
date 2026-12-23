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

/**
 * "Đã vững" của các phần Python (đọc từ máy chủ). Chỉ gọi API khi máy ĐÃ có phiên: `apiFetch` gặp 401 là tự tạo tài
 * khoản khách, nên một trang công khai gọi API vô điều kiện sẽ sinh một tài khoản cho mỗi bot quét web (xem
 * `lib/course-progress.ts`). `coPhien` null = chưa biết (đang đọc); false = chưa có tài khoản, giao diện nói thật điều đó.
 * `cup` null = chưa đọc được, kể cả khi máy chủ là bản cũ chưa có cúp.
 */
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
