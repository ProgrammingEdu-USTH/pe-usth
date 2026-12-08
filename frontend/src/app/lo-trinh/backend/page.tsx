import type { Metadata } from 'next';

import LoTrinhView from '@/components/lo-trinh/LoTrinhView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import CURRICULA_JSON from '@/lib/curricula.json';
import DOC_COURSES from '@/lib/doc-courses.json';
import { MUC } from '@/lib/lo-trinh/backend';
import { baiPython, baiTheoMuc, type GiaoTrinh } from '@/lib/lo-trinh/bai-hoc';
import { STATIC_COURSES } from '@/lib/static-courses';

export const metadata: Metadata = {
  title: 'Lộ trình Backend Developer — Programming EDU',
  description: 'Bản đồ từng bước để làm Backend: từng kỹ năng, bài học trên Programming EDU và tài liệu miễn phí.',
};

function giaoTrinh(): GiaoTrinh {
  const curricula = CURRICULA_JSON as unknown as { CURRICULA: Record<string, { modules: Array<{ lessons: string[] }> }> };
  const tinh = (id: 'database' | 'database_advanced') => ({
    ten: STATIC_COURSES[id].title,
    bai: DOC_COURSES[id].modules.flatMap((m) => m.lessons).map((l) => ({ code: l.code, no: l.no, ten: l.title })),
  });
  return {
    python_advanced: { ten: 'Python', bai: baiPython(curricula.CURRICULA.python_advanced.modules) },
    database: tinh('database'),
    database_advanced: tinh('database_advanced'),
  };
}

export default function LoTrinhBackendPage() {
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css', '/static/css/lo-trinh-thien-van.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      <LoTrinhView baiHoc={baiTheoMuc(MUC, giaoTrinh())} />
    </LofiDarkPageShell>
  );
}
