import type { Metadata } from 'next';

import TongView from '@/components/lo-trinh/TongView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { feedbackFormHref } from '@/lib/feedback-link';
import { MUC } from '@/lib/lo-trinh/backend';
import { DU_AN, baiCuaManh } from '@/lib/lo-trinh/du-an';
import { giaoTrinh } from '@/lib/lo-trinh/giao-trinh';
import { dungCayBai } from '@/lib/lo-trinh/ke-hoach';
import { NUT, baiCuaNut } from '@/lib/lo-trinh/tong';

export const metadata: Metadata = {
  title: 'Bản đồ học Programming EDU',
  description:
    'Bản đồ các học phần của Python, Machine Learning, Database và Database nâng cao: phần nào học trước, phần nào học song song, bạn đã học tới đâu.',
};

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
