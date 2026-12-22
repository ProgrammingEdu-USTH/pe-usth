import { mangYeu } from '@/lib/tai-python';

import type { BookshelfSlug } from './bookshelf-catalog';
import { PRINTED_STAGES } from './cover-art';
import { GoldPieces } from './CoverDrawing';
import { useBookStage } from './stage-context';
import styles from './cover.module.css';

/**
 * Một cuốn sách vẽ tay. Hộp `data-bia` trùng khít MẶT BÌA (651×900); ảnh rộng hơn vì còn cạnh trên và ruột giấy bên phải.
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
  const { christmas } = useBookStage();
  return (
    // data-bia, data-bia-anh, data-bia-mat, data-bia-chu: móc cho lớp "Đài thiên văn" (bookshelf-thien-van.css); lofi không có luật nào bám.
    <span className={styles.cover} data-bia={slug}>
      <span className={styles.photo} data-bia-anh="">
        {/* eslint-disable-next-line @next/next/no-img-element -- đã là WebP ba cỡ; qua bộ tối ưu ảnh chỉ tốn thêm hạn mức */}
        <img {...coverSource(slug, sizes)} width={750} height={1000} alt="" decoding="sync" />
        {christmas && <SnowCap slug={slug} />}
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

const coverSource = (slug: BookshelfSlug, sizes: string) => ({
  src: `/tu-sach/sach-${slug}.webp`,
  srcSet: `/tu-sach/sach-${slug}-420.webp 420w, /tu-sach/sach-${slug}-640.webp 640w, /tu-sach/sach-${slug}.webp 900w`,
  sizes,
});

/** Cỡ ảnh ở màn bìa, cũng là cỡ của cuốn đang bay và của tấm bìa đang lật: ba nơi dùng chung một tệp. */
export const COVER_SIZES = '(min-width: 1024px) 26vw, 67vw';

/** Tải và giải mã sẵn ảnh cỡ lớn. Cuốn trên kệ dùng tệp nhỏ hơn, nên thiếu bước này thì cuốn vừa nhấc lên bị trống vài khung hình. */
export function warmCover(slug: BookshelfSlug): Promise<void> {
  const img = new Image();
  // sizes phải đặt trước srcset, nếu không trình duyệt chọn tệp theo 100vw.
  const { src, srcSet, sizes } = coverSource(slug, COVER_SIZES);
  img.sizes = sizes;
  img.srcset = srcSet;
  img.src = src;
  return img.decode().catch(() => undefined);
}

/** Tải sẵn bìa lớn của mọi khoá, trước khi biết người học bấm cuốn nào: chỉ khi mạng khoẻ, vì ba trong bốn tấm sẽ không ai xem. */
export function warmCovers(slugs: BookshelfSlug[]): void {
  if (!mangYeu()) slugs.forEach((slug) => void warmCover(slug));
}

/** Tuyết đọng trên cạnh sách, mỗi cuốn một đường viền riêng: bốn cuốn giống nhau thì lộ là dán vào. */
function SnowCap({ slug }: { slug: BookshelfSlug }) {
  // eslint-disable-next-line @next/next/no-img-element -- như ảnh bìa ở trên
  return <img className={styles.cap} src={`/tu-sach/mu-${slug}.webp`} width={750} height={170} alt="" decoding="sync" />;
}

/**
 * Bóng cuốn sách đổ lên tường và ván kệ. Đứng riêng với bìa vì lúc sách nhấc lên thì bóng ở lại. Khung cha phải trùng ô của
 * mặt bìa. `data-bia-anh`: "Đài thiên văn" ẩn nó cùng với ảnh bìa.
 */
export function BookShadow() {
  // eslint-disable-next-line @next/next/no-img-element -- như ảnh bìa ở trên
  return <img className={styles.shadow} data-bia-anh="" src="/tu-sach/bong.webp" width={500} height={520} alt="" decoding="sync" />;
}
