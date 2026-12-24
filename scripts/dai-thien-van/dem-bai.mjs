import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildScreens } from '../../frontend/src/lib/studio-lesson.ts';

const NGUON = fileURLToPath(new URL('../pe-da/out/lessons.json', import.meta.url));
const DICH = fileURLToPath(new URL('../../frontend/src/lib/dai-thien-van/so-bai.json', import.meta.url));

export function demBai(goi) {
  const ds = Array.isArray(goi) ? goi : goi.lessons;
  const ra = {};
  for (const bai of [...ds].sort((a, b) => a.sort_order - b.sort_order)) {
    const c = bai.content_json;
    ra[bai.lesson_code] = [c.step_4?.tests?.length ?? 0, buildScreens(c).length];
  }
  return ra;
}

export function docNguon() {
  return JSON.parse(readFileSync(NGUON, 'utf8'));
}

export function ghiChuoi(so) {
  return `{\n${Object.entries(so)
    .map(([ma, [ca, man]]) => `  "${ma}": [${ca}, ${man}]`)
    .join(',\n')}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const moi = ghiChuoi(demBai(docNguon()));
  const so = Object.values(JSON.parse(moi));
  const tongCa = so.reduce((s, [ca]) => s + ca, 0);
  const baiCham = so.filter(([ca]) => ca > 0).length;
  if (process.argv.includes('--kiem')) {
    const cu = readFileSync(DICH, 'utf8').replace(/\r\n/g, '\n');
    if (cu !== moi) {
      console.error('so-bai.json LỆCH với bản dựng — chạy: node scripts/dai-thien-van/dem-bai.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(DICH, moi);
  }
  console.log(`${so.length} bài · ${baiCham} bài chấm · ${tongCa} ca`);
}
