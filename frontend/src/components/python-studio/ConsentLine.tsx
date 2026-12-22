'use client';

// Dòng nhỏ ở chân trang bài: việc ghi lại đang bật hay tắt, và chỗ để đổi. Hộp xin đồng ý hứa "Bạn đổi ý lúc nào cũng
// được" nhưng trước 22/12/2026 không có chỗ nào để đổi. Từ khi hộp chỉ tự hiện một lần (lib/da-hoi-dong-y.ts), đây cũng là
// nơi người chưa trả lời tìm lại câu hỏi.
import { useEffect, useRef } from 'react';

import c from './consent-banner.module.css';

export default function ConsentLine({
  granted,
  open,
  onToggle,
}: {
  /** Trạng thái MÁY CHỦ trả về, không phải nút vừa bấm. */
  granted: boolean;
  /** Hộp đang mở vì người học bấm dòng này. */
  open: boolean;
  onToggle: () => void;
}) {
  const nut = useRef<HTMLButtonElement>(null);
  const vuaMo = useRef(false);
  // Hộp đóng lại thì trả tiêu điểm về đây: nút trong hộp vừa biến mất, bàn phím rơi về đầu trang.
  useEffect(() => {
    if (vuaMo.current && !open) nut.current?.focus({ preventScroll: true });
    vuaMo.current = open;
  }, [open]);

  return (
    // `p` chứ không `div`: goc-hoc-lesson.css lật trang mọi `[data-gh-page] > div`.
    <p className={c.dong}>
      <button ref={nut} type="button" className={c.dongNut} aria-expanded={open} onClick={onToggle}>
        <span aria-live="polite">Ghi lại quá trình học: {granted ? 'đang bật' : 'đang tắt'}</span>{' '}
        <span className={c.dongDoi}>{open ? 'Đóng lại' : 'Thay đổi'}</span>
      </button>
    </p>
  );
}
