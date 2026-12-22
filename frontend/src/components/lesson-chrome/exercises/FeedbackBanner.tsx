// Dịch từ màn Stitch "4. FEEDBACK — Trạng thái Trả lời Đúng/Sai". Bản gốc
// hiện thành dải banner đè lên bottom bar (rộng hết màn hình); ở đây đặt
// làm 1 thẻ trong dòng nội dung để không phải sửa lại LessonChrome cho một
// trường hợp riêng — cùng thông tin (icon, tiêu đề, giải thích), khác vị trí.
'use client';
import { useEffect, useRef } from 'react';
import { keoVaoMan } from '@/lib/keo-vao-man';
import styles from './exercises.module.css';

export interface FeedbackBannerProps {
  correct: boolean;
  title: string;
  explanation: React.ReactNode;
}

export default function FeedbackBanner({ correct, title, explanation }: FeedbackBannerProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Đặt làm một thẻ trong dòng thì nó mọc ra DƯỚI thanh nút: đo 22/12/2026 ở 390×664, 107/180 câu trắc nghiệm của khoá Python
  // có lời chấm nằm hẳn ngoài màn, còn nút đã đổi thành "Đã xem đáp án". Thẻ chỉ dựng sau cú bấm, nên kéo lúc mount là đủ.
  useEffect(() => keoVaoMan(ref.current, { canThay: Infinity }), []);
  return (
    <div
      ref={ref}
      className={styles.feedbackBanner}
      // Thẻ này là KẾT QUẢ CHẤM BÀI, chỉ xuất hiện sau khi bấm "Kiểm tra": phải
      // là vùng sống, nếu không thì thông tin đúng/sai chỉ tới được người nhìn
      // thấy màu của nó.
      role="status"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        background: correct ? 'var(--st-ok-bg)' : 'var(--st-err-bg)',
        border: `1px solid ${correct ? 'var(--st-ok-line)' : 'var(--st-err-line)'}`,
        borderRadius: 14,
        padding: '16px 18px',
        marginTop: 16,
      }}
    >
      {/* Dấu ✓/✕ chỉ nhắc lại điều `title` đã nói bằng chữ — ẩn khỏi trình đọc
          màn hình để không bị đọc thành "check mark" trước mỗi lần chấm. */}
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: correct ? 'var(--st-ok-text)' : 'var(--st-err-text)',
          color: 'var(--edu-panel-bg-solid)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          fontWeight: 700,
        }}
      >
        {correct ? '✓' : '✕'}
      </span>
      <div>
        <div style={{ fontWeight: 700, color: correct ? 'var(--st-ok-text)' : 'var(--st-err-text)' }}>{title}</div>
        <div style={{ fontSize: 13, color: 'var(--edu-t2)', marginTop: 4 }}>{explanation}</div>
      </div>
    </div>
  );
}
