'use client';

import { useCallback, useEffect, useState } from 'react';

import { hasStoredSession } from '@/lib/course-progress';
import { docHoSo, napMayChu } from '@/lib/ho-so/doc';
import { guiKhaoSat } from '@/lib/ho-so/dong-bo';
import { HO_SO_TRONG, type HoSo } from '@/lib/ho-so/kieu';
import { phienTrongMay } from '@/lib/so-nguoi-hoc';

/**
 * Hồ sơ người học cho màn React. Lần vẽ đầu luôn là hồ sơ TRỐNG (máy chủ dựng HTML không thấy localStorage), sau đó là
 * phần trên máy, rồi tới phần ở máy chủ. `sanSang` thành true khi phần trên máy đã đọc xong: trước lúc đó đừng kết luận
 * "chưa làm khảo sát". `tienDo` là chuyện đọc danh sách bài đã xong ở máy chủ: `cho` thì còn đang hỏi, `hong` thì chưa đọc
 * được, và ở cả hai trường hợp đừng nói "chưa học bài nào".
 */
export function useHoSo() {
  const [hoSo, setHoSo] = useState<HoSo>(HO_SO_TRONG);
  const [sanSang, setSanSang] = useState(false);
  const [tienDo, setTienDo] = useState<'cho' | 'xong' | 'hong'>('cho');
  const docLai = useCallback(() => setHoSo(docHoSo()), []);

  useEffect(() => {
    let song = true;
    const khung = window.requestAnimationFrame(() => {
      docLai();
      setSanSang(true);
    });
    void napMayChu().then((mc) => {
      if (song) setTienDo(mc?.coTienDo || !hasStoredSession(phienTrongMay()) ? 'xong' : 'hong');
      if (song) docLai(); // cả khi phiên vừa hết hạn: từ đây máy đọc ngăn của khách
      void guiKhaoSat(mc);
    });
    /* Tab khác vừa sửa khảo sát, vừa học xong bài hay vừa đổi tài khoản. */
    window.addEventListener('storage', docLai);
    return () => {
      song = false;
      window.cancelAnimationFrame(khung);
      window.removeEventListener('storage', docLai);
    };
  }, [docLai]);

  return { hoSo, sanSang, tienDo, docLai };
}
