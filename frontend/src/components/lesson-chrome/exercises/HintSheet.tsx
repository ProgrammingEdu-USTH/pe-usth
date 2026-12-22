'use client';

// Dịch từ màn Stitch "5. HINT SHEET — Ngăn kéo gợi ý từng bước". Bản gốc là
// một drawer nổi đè lên trên bài; ở đây trình bày như 1 thẻ nằm trong dòng
// chảy nội dung (đơn giản hoá bớt phần overlay) — vẫn giữ đủ 3 mức gợi ý mở
// khoá dần. Nút mở nó nằm ở thanh dưới, còn thẻ thì nằm sau bảng ca kiểm thử (y ≈ 1250 trên màn cao 664), nên mở ra hay
// lên tầng thì thẻ tự kéo mình vào màn.
import { useEffect, useRef } from 'react';

import { keoVaoMan } from '@/lib/keo-vao-man';

import styles from './exercises.module.css';

export interface HintLevel {
  title: string;
  body?: React.ReactNode;
  locked: boolean;
  cost?: number;
}

export interface HintSheetProps {
  levels: HintLevel[];
  openIndex: number;
  onUnlock: (index: number) => void;
  onBackToCode: () => void;
}

export default function HintSheet({ levels, openIndex, onUnlock, onBackToCode }: HintSheetProps) {
  const dangMoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    keoVaoMan(dangMoRef.current, { tuDau: true, canThay: 320 });
  }, [openIndex]);

  return (
    <div className={styles.hintSheet}>
      {levels.map((level, i) => {
        const isOpen = i === openIndex;
        const locked = level.locked && i > openIndex;
        return (
          <div key={i} ref={isOpen ? dangMoRef : undefined} className={styles.hintCard}>
            {/* Trước đây chỉ mở khoá được khi có `cost`; bài học thật không
                trừ XP nên không truyền cost, và học viên kẹt ở tầng 1. */}
            <button
              type="button"
              className={styles.hintToggle}
              onClick={() => locked && onUnlock(i)}
              disabled={!locked}
              // Tên nút phải nói việc nó làm. Để trần thì trình đọc màn hình
              // đọc "lock, Gợi ý 2, Mở gợi ý này" — ba mảnh rời, mở đầu bằng
              // tên của emoji.
              aria-label={locked ? `Mở gợi ý: ${level.title}` : undefined}
            >
              <span>
                <span aria-hidden="true">{locked ? '🔒' : '💡'}</span> {level.title}
              </span>
              {locked && (
                <span className={styles.hintUnlock}>
                  {level.cost != null ? `⚡ Mở khoá (-${level.cost} XP)` : 'Mở gợi ý này'}
                </span>
              )}
            </button>
            {/* Bấm "Mở gợi ý" xong thì nội dung hiện ra ở chỗ khác với nút vừa
                bấm — vùng sống để nó được đọc ngay, khỏi phải đi tìm. */}
            {isOpen && level.body && (
              <div role="status" className={styles.hintBody}>{level.body}</div>
            )}
          </div>
        );
      })}
      <button type="button" className={styles.hintBack} onClick={onBackToCode}>
        ✓ Đã hiểu, quay lại làm bài
      </button>
    </div>
  );
}
