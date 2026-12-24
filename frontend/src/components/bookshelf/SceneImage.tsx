'use client';

import { useBookStage } from './stage-context';
import styles from './scene.module.css';

type Layer = 'xa' | 'gan';
const LAYERS: Layer[] = ['xa', 'gan'];
const WIDE = {
  ke: '(min-width: 1024px), (min-width: 800px) and (orientation: landscape)',
  bia: '(min-width: 1024px), (min-width: 640px) and (orientation: landscape)',
} as const;
const src = (name: 'ke' | 'bia', shape: 'mt' | 'dt', layer: Layer, christmas: boolean, size = '') =>
  `/tu-sach/${name}-${shape}${christmas ? '-noel' : ''}-${layer}${size}.webp`;
const wideSrcSet = (name: 'ke' | 'bia', layer: Layer, christmas: boolean) =>
  `${src(name, 'mt', layer, christmas, '-1600')} 1600w, ${src(name, 'mt', layer, christmas)} 2400w`;
const WIDE_SIZES = 'max(100vw, min(186vh, 115vw))';

export function SceneImage({ name }: { name: keyof typeof WIDE }) {
  const { christmas } = useBookStage();
  const wide = WIDE[name];
  return (
    <div className={styles.scene} data-canh={name}>
      {LAYERS.map((layer) => (
        <picture key={layer} data-lop={layer}>
          <source
            media={wide}
            srcSet={wideSrcSet(name, layer, christmas)}
            sizes={WIDE_SIZES}
            width={1600}
            height={900}
          />
          <img src={src(name, 'dt', layer, christmas)} alt="" fetchPriority="high" decoding="async" />
        </picture>
      ))}
    </div>
  );
}

export function DeskImage() {
  return (
    <picture className={styles.desk} data-canh="ban">
      <source media="(max-width: 700px)" srcSet="/tu-sach/ban-900.webp" />
      <img src="/tu-sach/ban.webp" alt="" decoding="sync" />
    </picture>
  );
}
