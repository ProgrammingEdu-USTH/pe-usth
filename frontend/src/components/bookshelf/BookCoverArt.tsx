import type { HinhBia } from '@/lib/dai-thien-van/bia-chom';

import { BiaChom } from './BiaChom';
import type { BookshelfSlug } from './bookshelf-catalog';
import styles from './bookshelf.module.css';

/** Tranh bìa cứng vẽ tay của Góc học, đã nhuộm sẵn một màu cho mỗi khoá. */
const COVER_ART: Record<BookshelfSlug | 'soon', string> = {
  python: '/bookshelf/cover-python.webp',
  sql: '/bookshelf/cover-sql.webp',
  'database-advanced': '/bookshelf/cover-database-advanced.webp',
  'machine-learning': '/bookshelf/cover-machine-learning.webp',
  soon: '/bookshelf/cover-soon.webp',
};

/** Phù hiệu nét sáng in trên bìa; màu nằm trong CSS để đọc rõ trên mọi bìa. */
function CoverEmblem({ slug }: { slug: BookshelfSlug }) {
  if (slug === 'python') {
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <rect className={styles.emblemSky} x="6" y="7" width="15" height="12" rx="5" />
        <rect className={styles.emblemSun} x="15" y="17" width="15" height="12" rx="5" />
        <circle className={styles.emblemEye} cx="11" cy="11.5" r="1.6" />
        <circle className={styles.emblemEye} cx="25" cy="24.5" r="1.6" />
      </svg>
    );
  }
  if (slug === 'sql') {
    return (
      <svg className={styles.emblemLine} viewBox="0 0 36 36" aria-hidden="true">
        <ellipse cx="18" cy="9" rx="10" ry="4" />
        <path d="M8 9v18c0 2.2 4.5 4 10 4s10-1.8 10-4V9M8 18c0 2.2 4.5 4 10 4s10-1.8 10-4" />
      </svg>
    );
  }
  if (slug === 'database-advanced') {
    return (
      <svg className={styles.emblemLine} viewBox="0 0 36 36" aria-hidden="true">
        <ellipse cx="15" cy="9" rx="9" ry="3.6" />
        <path d="M6 9v16c0 2 4 3.6 9 3.6M24 9v7M6 17c0 2 4 3.6 9 3.6" />
        <circle cx="25" cy="25" r="6" />
        <path d="M25 21v4l3 2" />
      </svg>
    );
  }
  return (
    <svg className={styles.emblemNet} viewBox="0 0 36 36" aria-hidden="true">
      <path d="M9 12l9-3M9 12l9 6M9 24l9-6M9 24l9 3M18 9l9 5M18 18l9-4M18 18l9 4M18 27l9-5" />
      <circle cx="9" cy="12" r="2.8" />
      <circle cx="9" cy="24" r="2.8" />
      <circle cx="18" cy="9" r="2.8" />
      <circle cx="18" cy="18" r="3" />
      <circle cx="18" cy="27" r="2.8" />
      <circle cx="27" cy="14" r="2.8" />
      <circle cx="27" cy="22" r="2.8" />
    </svg>
  );
}

/**
 * Một cuốn sách quay bìa ra: tranh làm nền, tên và số bài là chữ thật nên luôn nét.
 *
 * `bia`: chỉ có khi người học đang xem "Đài thiên văn" (đợt 2) — bìa nay là SVG vẽ từ chòm của khoá, thay cho ảnh
 * lofi và phù hiệu. Lofi không truyền `bia` nên giữ NGUYÊN markup cũ.
 */
export function BookCoverArt({
  slug,
  title,
  facts,
  bia,
}: {
  slug: BookshelfSlug | 'soon';
  title: string;
  facts?: string;
  bia?: HinhBia;
}) {
  return (
    // data-bia / data-bia-hieu: móc cho lớp "Đài thiên văn" (bookshelf-thien-van.css); lofi không có luật nào bám.
    <span className={styles.cover} data-bia={slug}>
      {bia ? (
        <BiaChom bia={bia} />
      ) : (
        // Ảnh lofi GIỮ NGUYÊN từng thuộc tính (không `loading="lazy"`): HTML của Tủ sách là tĩnh nên ảnh luôn có mặt
        // cho mọi người xem, và lofi phải thấy bìa ngay; Chrome tải ảnh lười sau khi bố cục xong nên bìa về trễ.
        // Người xem "Đài thiên văn" chỉ ẩn nó bằng CSS (bookshelf-thien-van.css) và vẫn bị tải một lần: nợ (e) của
        // TV-08b còn nguyên, đóng nó mà không đổi HTML lofi cần máy chủ biết giao diện của người xem.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.coverArt} src={COVER_ART[slug]} alt="" width={651} height={900} />
      )}
      <span className={styles.coverFace}>
        {slug !== 'soon' && !bia && (
          <span className={styles.coverIcon} data-bia-hieu="">
            <CoverEmblem slug={slug} />
          </span>
        )}
        <strong className={styles.coverName}>{title}</strong>
        {facts && <span className={styles.coverFacts}>{facts}</span>}
      </span>
    </span>
  );
}
