// Cây bài của lộ trình, dựng từ chính giáo trình đang phát hành: hai tệp test lộ trình dùng chung, không chép lại lần hai.
import { readFileSync } from 'node:fs';

import { dungCayBai } from '../../src/lib/lo-trinh/ke-hoach.ts';

const doc = (p) => JSON.parse(readFileSync(new URL(`../../src/lib/${p}`, import.meta.url), 'utf8'));
const GIAO_TRINH = (() => {
  let no = 0;
  const python = doc('curricula.json').CURRICULA.python_advanced.modules.map((m) => m.lessons.map((dong) => {
    const at = dong.indexOf(' · ');
    return { code: dong.slice(0, at).trim(), no: ++no, ten: dong.slice(at + 3).trim() };
  }));
  const DOC = doc('doc-courses.json');
  const tinh = (id) => ({ module: DOC[id].modules.map((m) => m.lessons.map((l) => ({ code: l.code, no: l.no, ten: l.title }))) });
  return { python_advanced: { module: python }, database: tinh('database'), database_advanced: tinh('database_advanced'), machine_learning: tinh('machine_learning') };
})();
export const CAY = dungCayBai(GIAO_TRINH);
