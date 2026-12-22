import type { CSSProperties } from 'react';

import type { BookshelfSlug } from './bookshelf-catalog';
import { CoverDrawing } from './CoverDrawing';
import styles from './cover.module.css';

/**
 * Cỡ chữ tên khoá theo từ DÀI NHẤT (chữ Phudu rộng khoảng 0,56 cỡ chữ): "Python" to, "Database" vừa khung, và không từ
 * nào gãy giữa chừng. Đơn vị cqw nên cuốn 96px trên kệ và cuốn 340px ở giữa màn là cùng một bìa.
 */
const nameSize = (title: string) => {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  return Math.min(21, Math.round((76 / (longest * 0.56)) * 10) / 10);
};

/**
 * Một cuốn sách bìa vải: gáy, rãnh bản lề, ruột giấy bên phải, tên in và tranh in. Dùng chung cho kệ, cho cuốn đang bay
 * ra khỏi kệ và cho màn bìa, nên ba nơi không thể lệch nhau.
 */
export function BookCoverArt({
  slug,
  title,
  lessonCount,
  stageCount = 0,
  doneStages,
}: {
  slug: BookshelfSlug | 'soon';
  title: string;
  lessonCount?: number;
  stageCount?: number;
  doneStages?: number[];
}) {
  return (
    // data-bia, data-bia-ruot, data-bia-mat, data-bia-chu: móc cho lớp "Đài thiên văn" (bookshelf-thien-van.css); lofi không có luật nào bám.
    <span className={styles.cover} data-bia={slug}>
      <span className={styles.block} data-bia-ruot="" aria-hidden="true" />
      <span className={styles.lid}>
        <span className={styles.board} data-bia-mat="">
          {slug !== 'soon' && (
            <CoverDrawing className={styles.coverArt} slug={slug} stageCount={stageCount} doneStages={doneStages} />
          )}
          <span className={styles.coverFace} data-bia-chu="" style={{ '--ten': `${nameSize(title)}cqw` } as CSSProperties}>
            <strong className={styles.coverName}>{title}</strong>
            {lessonCount && (
              <span className={styles.coverFacts}>
                {lessonCount} bài
                <span className={styles.coverMore}> · {stageCount} chặng</span>
              </span>
            )}
          </span>
        </span>
        {/* Mặt trong của bìa: chỉ thấy khi bìa lật ra. */}
        <span className={styles.endpaper} aria-hidden="true" />
      </span>
    </span>
  );
}
