'use client';

import { useCallback, useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { hasStoredSession, LS_ACCESS, LS_LEGACY_REFRESH } from '@/lib/course-progress';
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
 */
export function useVung() {
  const [vung, setVung] = useState<Record<string, VungNut>>({});
  const [coPhien, setCoPhien] = useState<boolean | null>(null);
  const [lan, setLan] = useState(0);

  useEffect(() => {
    let song = true;
    const co = hasStoredSession({ access: lsGet(LS_ACCESS), legacyRefresh: lsGet(LS_LEGACY_REFRESH), cookie: document.cookie });
    void (async () => {
      let ra: Record<string, VungNut> | null = null;
      if (co) {
        try {
          const res = await apiFetch('/api/courses/python_advanced/module-tests');
          ra = res.ok ? docVung(await res.json().catch(() => null)) : null;
        } catch {
          ra = null;
        }
      }
      if (!song) return;
      setCoPhien(co);
      if (ra) setVung(ra);
    })();
    return () => {
      song = false;
    };
  }, [lan]);

  const lamMoi = useCallback(() => setLan((n) => n + 1), []);
  return { vung, coPhien, lamMoi };
}
