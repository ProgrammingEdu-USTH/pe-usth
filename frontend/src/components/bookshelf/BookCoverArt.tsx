import { mangYeu } from '@/lib/tai-python';

import type { BookshelfSlug } from './bookshelf-catalog';
import { PRINTED_STAGES } from './cover-art';
import { GoldPieces } from './CoverDrawing';
import { useBookStage } from './stage-context';
import styles from './cover.module.css';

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
  sizes: string;
}) {
  const { christmas } = useBookStage();
  return (
    <span className={styles.cover} data-bia={slug}>
      <span className={styles.photo} data-bia-anh="">
        {/* eslint-disable-next-line @next/next/no-img-element -- đã là WebP ba cỡ; qua bộ tối ưu ảnh chỉ tốn thêm hạn mức */}
        <img {...coverSource(slug, sizes)} width={750} height={1000} alt="" decoding="sync" />
        {christmas && <SnowCap slug={slug} />}
      </span>
      {doneStages.length > 0 && stageCount === PRINTED_STAGES[slug] && (
        <GoldPieces className={styles.gold} slug={slug} stageCount={stageCount} doneStages={doneStages} />
      )}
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

const coverSource = (slug: BookshelfSlug, sizes: string) => ({
  src: `/tu-sach/sach-${slug}.webp`,
  srcSet: `/tu-sach/sach-${slug}-420.webp 420w, /tu-sach/sach-${slug}-640.webp 640w, /tu-sach/sach-${slug}.webp 900w`,
  sizes,
});

export const COVER_SIZES = '(min-width: 1024px) 26vw, 67vw';

export function warmCover(slug: BookshelfSlug): Promise<void> {
  const img = new Image();
  const { src, srcSet, sizes } = coverSource(slug, COVER_SIZES);
  img.sizes = sizes;
  img.srcset = srcSet;
  img.src = src;
  return img.decode().catch(() => undefined);
}

export function warmCovers(slugs: BookshelfSlug[]): void {
  if (!mangYeu()) slugs.forEach((slug) => void warmCover(slug));
}

function SnowCap({ slug }: { slug: BookshelfSlug }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.cap} src={`/tu-sach/mu-${slug}.webp`} width={750} height={170} alt="" decoding="sync" />;
}

export function BookShadow() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.shadow} data-bia-anh="" src="/tu-sach/bong.webp" width={500} height={520} alt="" decoding="sync" />;
}
