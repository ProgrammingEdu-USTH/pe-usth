'use client';
import { useEffect, useRef, useState } from 'react';
import { mepKhuat, type MepKhuat } from '@/lib/mep-khuat';

/**
 * Khung cuộn ngang của bảng trong bài đọc. Điện thoại ẩn thanh cuộn khi không vuốt, nên một bảng bị cắt đúng ở vạch kẻ
 * trông như đã hết cột. Khung này báo cho CSS biết còn cột khuất ở phía nào, và nói bằng chữ khi còn cột bên phải.
 */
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
  // Đã vuốt một lần thì người học biết rồi, câu nhắc đứng lại chỉ choán chỗ.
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
