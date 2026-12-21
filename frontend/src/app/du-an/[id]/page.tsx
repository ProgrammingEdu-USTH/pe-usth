import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import CongNguoiDung from '@/components/auth/CongNguoiDung';
import DuAnLamView from '@/components/du-an/DuAnLamView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { DU_AN_LAM } from '@/lib/du-an/bao-cao-doanh-thu';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return Object.keys(DU_AN_LAM).map((id) => ({ id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const du = DU_AN_LAM[id];
  return du ? { title: `${du.ten} — mini project`, description: du.moTa } : {};
}

export default async function DuAnLamPage({ params }: Props) {
  const { id } = await params;
  const du = Object.hasOwn(DU_AN_LAM, id) ? DU_AN_LAM[id] : null;
  if (!du) notFound();
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css', '/static/css/lo-trinh-thien-van.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab="roadmap" />
      {/* T-03: mini project đóng với khách. */}
      <CongNguoiDung tinhNang="du-an" tieuDe="Đăng nhập để làm mini project">
        <DuAnLamView du={du} />
      </CongNguoiDung>
    </LofiDarkPageShell>
  );
}
