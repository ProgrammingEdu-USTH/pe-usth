// SỐ CA CHẤM + SỐ MÀN của từng bài Python, cho Đài thiên văn (đầu bài, phòng quan trắc, bầu trời).
//
// Vì sao sinh tệp thay vì chép tay: concept ghi "4 ca chấm · 11 màn" cho PD14, và con số đó phải là số THẬT — số màn
// do chính `buildScreens()` của sản phẩm dựng ra (8–19 màn mỗi bài), không phải một công thức viết lại ở chỗ khác.
// Nguồn: `scripts/pe-da/out/lessons.json` (bản dựng đang nạp DB). Chạy lại khi giáo trình đổi:
//   node scripts/dai-thien-van/dem-bai.mjs           # ghi tệp
//   node scripts/dai-thien-van/dem-bai.mjs --kiem    # chỉ so, thoát 1 nếu lệch
// `e2e/unit/dai-thien-van.test.mjs` cũng so lại, nên tệp cũ không đi qua được bộ test.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildScreens } from '../../frontend/src/lib/studio-lesson.ts';

const NGUON = fileURLToPath(new URL('../pe-da/out/lessons.json', import.meta.url));
const DICH = fileURLToPath(new URL('../../frontend/src/lib/dai-thien-van/so-bai.json', import.meta.url));

/** { "PY01": [số ca chấm, số màn], … } theo đúng thứ tự bài trong khoá. */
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

/** Một bài một dòng: diff đọc được khi giáo trình đổi. */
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
