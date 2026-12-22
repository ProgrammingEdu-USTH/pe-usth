import styles from './scene.module.css';

/**
 * Cảnh nền dựng 3D của Tủ sách: kệ gỗ, đèn, chậu cây, và bóng của những cuốn sách. Sách KHÔNG nằm trong ảnh (chúng là
 * liên kết riêng, nhấc lên được); chỗ đứng của chúng ở scene-layout.json, cùng tệp mà bộ dựng 3D đọc.
 */
const SCENES = {
  ke: { wide: '(min-width: 1024px), (min-width: 800px) and (orientation: landscape)', file: 'ke' },
  bia: { wide: '(min-width: 1024px), (min-width: 640px) and (orientation: landscape)', file: 'bia' },
} as const;
const wideSrcSet = (file: string) => `/tu-sach/${file}-mt-1600.webp 1600w, /tu-sach/${file}-mt.webp 2400w`;
/** Cảnh cao hơn màn ngang và rộng hơn màn vuông: cùng phép tính với `--u` ở .cabinet và .stage. */
const WIDE_SIZES = 'max(100vw, min(186vh, 115vw))';

export function SceneImage({ name }: { name: keyof typeof SCENES }) {
  const { wide, file } = SCENES[name];
  return (
    <picture className={styles.scene} data-canh={name}>
      <source
        media={wide}
        srcSet={wideSrcSet(file)}
        sizes={WIDE_SIZES}
        width={1600}
        height={900}
      />
      <img src={`/tu-sach/${file}-dt.webp`} alt="" fetchPriority="high" decoding="async" />
    </picture>
  );
}

/** Tải sẵn cảnh của màn bìa lúc người học còn ở kệ, để cuốn sách bay tới không phải đứng trong bóng tối chờ ảnh. */
export function preloadCoverScene() {
  const { wide, file } = SCENES.bia;
  const img = new Image();
  if (window.matchMedia(wide).matches) {
    img.sizes = WIDE_SIZES;
    img.srcset = wideSrcSet(file);
  } else img.src = `/tu-sach/${file}-dt.webp`;
}

/** Mặt bàn gỗ dưới cuốn sách đang mở. */
export function DeskImage() {
  return (
    <picture className={styles.desk} data-canh="ban">
      <source media="(max-width: 700px)" srcSet="/tu-sach/ban-900.webp" />
      <img src="/tu-sach/ban.webp" alt="" decoding="async" />
    </picture>
  );
}
