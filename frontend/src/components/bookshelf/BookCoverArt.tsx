import type { BookshelfSlug } from './bookshelf-catalog';
import { PRINTED_STAGES } from './cover-art';
import { GoldPieces } from './CoverDrawing';
import styles from './cover.module.css';

/**
 * Một cuốn sách bìa vải ép nhũ. Hộp `data-bia` trùng khít MẶT BÌA (651×900); ảnh dựng 3D rộng hơn vì còn gáy và ruột giấy.
 * Dùng chung cho kệ, cho cuốn đang bay và cho màn bìa, nên ba nơi không thể lệch nhau.
 */
export function BookCoverArt({
  slug,
  title,
  lessonCount,
  stageCount,
  doneStages = [],
  sizes,
}: {
  slug: BookshelfSlug;
  title: string;
  lessonCount: number;
  stageCount: number;
  doneStages?: number[];
  /** Bề rộng ảnh trên màn, cho trình duyệt chọn tệp. */
  sizes: string;
}) {
  return (
    // data-bia, data-bia-anh, data-bia-mat, data-bia-chu: móc cho lớp "Đài thiên văn" (bookshelf-thien-van.css); lofi không có luật nào bám.
    <span className={styles.cover} data-bia={slug}>
      <span className={styles.photo} data-bia-anh="">
        {/* eslint-disable-next-line @next/next/no-img-element -- đã là WebP ba cỡ; qua bộ tối ưu ảnh chỉ tốn thêm hạn mức */}
        <img
          src={`/tu-sach/sach-${slug}.webp`}
          srcSet={`/tu-sach/sach-${slug}-420.webp 420w, /tu-sach/sach-${slug}-640.webp 640w, /tu-sach/sach-${slug}.webp 900w`}
          sizes={sizes}
          width={750}
          height={1000}
          alt=""
          decoding="async"
        />
      </span>
      {doneStages.length > 0 && stageCount === PRINTED_STAGES[slug] && (
        <GoldPieces className={styles.gold} slug={slug} stageCount={stageCount} doneStages={doneStages} />
      )}
      {/* Tên khoá đã in trong ảnh: chữ này cho trình đọc màn hình, và là chữ thật trên bìa của "Đài thiên văn". */}
      <span className={styles.face} data-bia-mat="">
        <span className={styles.faceText} data-bia-chu="">
          <strong className={styles.coverName}>{title}</strong>
          <span className={styles.coverFacts}>
            {lessonCount} bài
            <span className={styles.coverMore}> · {stageCount} chặng</span>
          </span>
        </span>
      </span>
    </span>
  );
}
