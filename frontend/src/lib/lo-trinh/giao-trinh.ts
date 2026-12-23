import CURRICULA_JSON from '@/lib/curricula.json';
import DOC_COURSES from '@/lib/doc-courses.json';

import { hocPhanPython, type GiaoTrinhTong } from './tong';

/** Bài của cả bốn khoá theo học phần. CHỈ gọi ở máy chủ (page.tsx): hai tệp JSON này nặng, đừng kéo xuống trình duyệt. */
export function giaoTrinh(): GiaoTrinhTong {
  const curricula = CURRICULA_JSON as unknown as { CURRICULA: Record<string, { modules: Array<{ lessons: string[] }> }> };
  const tinh = (id: 'database' | 'database_advanced' | 'machine_learning') =>
    DOC_COURSES[id].modules.map((m) => m.lessons.map((l) => ({ code: l.code, no: l.no, ten: l.title })));
  return {
    python_advanced: { module: hocPhanPython(curricula.CURRICULA.python_advanced.modules) },
    database: { module: tinh('database') },
    database_advanced: { module: tinh('database_advanced') },
    machine_learning: { module: tinh('machine_learning') },
  };
}
