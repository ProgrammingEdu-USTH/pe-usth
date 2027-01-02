import type { CSSProperties } from 'react';

import type { BookshelfSlug } from './bookshelf-catalog';
import LAYOUT from './scene-layout.json' with { type: 'json' };

const { ke, bia } = LAYOUT;
const midWide = ke.mt.rong / 2;
const midTall = ke.dt.rong / 2 - ke.dt.le;

const vars = (v: Record<string, number>) => v as CSSProperties;

export const shelfVars = vars({
  '--m-van': ke.mt.van,
  '--m-mep': ke.mt.mep,
  '--d-van': ke.dt.van[2],
  '--d-van-1': ke.dt.van[0],
  '--d-van-2': ke.dt.van[1],
  '--d-mep': ke.dt.mep,
});

export function slotVars(slug: BookshelfSlug): CSSProperties {
  const m = ke.mt.sach[slug];
  const d = ke.dt.sach[slug];
  return vars({
    '--m-x': m.x - midWide,
    '--m-w': m.w,
    '--d-x': d.x - midTall,
    '--d-w': d.w,
    '--d-van': ke.dt.van[d.tang],
  });
}

export const coverVars = vars({
  '--m-van': bia.mt.van,
  '--m-mep': bia.mt.mep,
  '--m-x': bia.mt.x - midWide,
  '--m-w': bia.mt.w,
  '--d-van': bia.dt.van,
  '--d-mep': bia.dt.mep,
  '--d-x': bia.dt.x - midTall,
  '--d-w': bia.dt.w,
});
