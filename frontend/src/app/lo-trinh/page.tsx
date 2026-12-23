import type { Metadata } from 'next';

import TongView from '@/components/lo-trinh/TongView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import CURRICULA_JSON from '@/lib/curricula.json';
import DOC_COURSES from '@/lib/doc-courses.json';
import { feedbackFormHref } from '@/lib/feedback-link';
import { MUC } from '@/lib/lo-trinh/backend';
import { DU_AN, baiCuaManh } from '@/lib/lo-trinh/du-an';
import { dungCayBai } from '@/lib/lo-trinh/ke-hoach';
import { NUT, baiCuaNut, hocPhanPython, type GiaoTrinhTong } from '@/lib/lo-trinh/tong';

export const metadata: Metadata = {
  title: 'Bản đồ học Programming EDU',
  description:
    'Bản đồ các học phần của Python, Machine Learning, Database và Database nâng cao: phần nào học trước, phần nào học song song, bạn đã học tới đâu.',
};

function giaoTrinh(): GiaoTrinhTong {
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

export default function LoTrinhPage() {
  const gt = giaoTrinh();
  const bai = Object.fromEntries(NUT.map((n) => [n.id, baiCuaNut(n, gt)]));
  const baiManh = Object.fromEntries(DU_AN.flatMap((d) => d.manh.map((m) => [`${d.id}/${m.id}`, baiCuaManh(m, gt)])));
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css', '/static/css/lo-trinh-thien-van.css']} />
      <LofiRoomBackdrop />
      <TongView bai={bai} baiManh={baiManh} cay={dungCayBai(gt)} idBackend={Object.keys(MUC)} gopY={feedbackFormHref()} />
    </LofiDarkPageShell>
  );
}
