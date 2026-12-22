'use client';

/* Đấu trường mở RA NGOÀI màn máy tính (giống PE-3d: màn laptop sáng lên rồi phóng ra thành trang).
 *
 * Trước đây Arena là một cửa sổ trong máy tính macOS (iframe /goc-hoc/may-tinh/): đề + ô soạn mã + bảng
 * xếp hạng bị nhốt trong khung màn hình laptop, người dùng báo là chật. Nay máy tính báo 'pe-mac:arena'
 * bằng postMessage, và trang này phủ /goc-hoc/may-tinh/arena.html lên TOÀN cửa sổ trình duyệt. Nút
 * "‹ Máy tính" (hoặc Esc) trong trang Arena báo 'pe-arena:close' để thu về.
 *
 * Iframe máy tính vẫn nằm nguyên bên dưới, nên cửa sổ đang mở trong đó (Sổ Học, Bàn thí nghiệm) giữ
 * trạng thái. Lớp phủ dựng bằng portal vào <body>: tổ tiên của màn laptop có transform, position:fixed
 * bên trong nó sẽ bị giam trong khung đó.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './arena-overlay.module.css';

const ARENA_URL = '/goc-hoc/may-tinh/arena.html';

type Props = {
  /** Khung màn hình laptop: hoạt ảnh phóng ra / thu về đi từ hình chữ nhật này. */
  originRef: React.RefObject<HTMLElement | null>;
};

function giamChuyenDong(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** arena-page.js treo hàm này: đang trong trận thì nó báo "bấm lần nữa" và trả false ở lần đầu. */
type CuaSoArena = Window & { peRoiDuoc?: () => boolean };

/** Biến đổi đưa lớp phủ (kín viewport, gốc 0 0) về đúng hình chữ nhật của màn laptop. */
function veManLaptop(origin: HTMLElement | null): string | null {
  const r = origin?.getBoundingClientRect();
  if (!r || !r.width || !r.height) return null;
  return `translate(${r.left}px, ${r.top}px) scale(${r.width / window.innerWidth}, ${r.height / window.innerHeight})`;
}

export default function ArenaOverlay({ originRef }: Props) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const closingRef = useRef(false);
  // Mở Đấu trường thêm một mục lịch sử, để nút Back của điện thoại đóng lớp phủ thay vì rời /may-tinh.
  const coMucRef = useRef(false);

  const thuVe = useCallback(async () => {
    const box = boxRef.current;
    if (!box || closingRef.current) return;
    closingRef.current = true;
    const to = veManLaptop(originRef.current);
    if (to && !giamChuyenDong()) {
      await box
        .animate([{ transform: 'none', opacity: 1 }, { transform: to, opacity: 0.2 }], {
          duration: 320,
          easing: 'cubic-bezier(.55,.05,.6,.9)',
          fill: 'forwards',
        })
        .finished.catch(() => undefined);
    }
    closingRef.current = false;
    setOpen(false);
    // trả tiêu điểm về máy tính để phím tắt / Tab đi tiếp từ đó
    originRef.current?.querySelector('iframe')?.focus();
  }, [originRef]);

  // Mọi cách đóng (nút "‹ Máy tính", Esc, Back) đi chung một đường: lùi lịch sử, rồi popstate thu lớp phủ về.
  const close = useCallback(() => {
    if (coMucRef.current) window.history.back();
    else void thuVe();
  }, [thuVe]);

  useEffect(() => {
    const onPop = () => {
      if (!coMucRef.current) return;
      const w = frameRef.current?.contentWindow as CuaSoArena | null | undefined;
      let giu = false;
      try {
        giu = Boolean(w?.peRoiDuoc && !w.peRoiDuoc());
      } catch {
        // Mất mạng thì khung là trang lỗi của trình duyệt, khác origin nên đọc là ném. Không có trận nào để giữ.
      }
      if (giu) {
        window.history.pushState(null, '');
        return;
      }
      coMucRef.current = false;
      void thuVe();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [thuVe]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const t = (e.data as { type?: string } | null)?.type;
      if (t === 'pe-mac:arena') {
        if (!coMucRef.current) {
          coMucRef.current = true;
          window.history.pushState(null, '');
        }
        setOpen(true);
      } else if (t === 'pe-arena:close') close();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [close]);

  // Mở: phóng ra từ màn laptop. useLayoutEffect để khung đầu tiên đã ở vị trí màn laptop, không nháy kín màn.
  useLayoutEffect(() => {
    if (!open) return;
    const box = boxRef.current;
    const from = veManLaptop(originRef.current);
    if (box && from && !giamChuyenDong()) {
      box.animate([{ transform: from, opacity: 0.35 }, { transform: 'none', opacity: 1 }], {
        duration: 460,
        easing: 'cubic-bezier(.2,.9,.25,1)',
      });
    }
    frameRef.current?.focus();
    // trang bên dưới không cuộn theo khi vuốt trong Arena
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, originRef]);

  // Esc khi tiêu điểm còn ở trang cha (trong iframe Arena thì arena-page.js tự xử lý)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div ref={boxRef} className={styles.overlay} role="dialog" aria-modal="true" aria-label="Đấu trường">
      <iframe
        ref={frameRef}
        className={styles.frame}
        title="Đấu trường"
        src={ARENA_URL}
        allow="fullscreen"
      />
    </div>,
    document.body,
  );
}
