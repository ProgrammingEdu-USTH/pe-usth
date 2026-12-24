import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import DuAnLamView from '@/components/du-an/DuAnLamView';
import DuAnNhoView from '@/components/du-an/DuAnNhoView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { baiDuAn } from '@/lib/du-an/bai-du-an';
import { DU_AN_LAM } from '@/lib/du-an/bao-cao-doanh-thu';
import { DU_AN_NHO, duAnNho } from '@/lib/du-an/nho';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return [...Object.keys(DU_AN_LAM), ...DU_AN_NHO.map((d) => d.id)].map((id) => ({ id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const nho = duAnNho(id);
  if (nho) return { title: `${nho.ten} – dự án nhỏ`, description: `${nho.sanPham}. Tìm chỗ hỏng, sửa, viết thêm một hàm rồi chạy thử.` };
  const du = DU_AN_LAM[id];
  return du ? { title: `${du.ten} — mini project`, description: du.moTa } : {};
}

export default async function DuAnLamPage({ params }: Props) {
  const { id } = await params;
  const nho = duAnNho(id);
  const du = Object.hasOwn(DU_AN_LAM, id) ? DU_AN_LAM[id] : null;
  if (!du && !nho) notFound();
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css', '/static/css/lo-trinh-thien-van.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab={nho ? 'ide' : 'roadmap'} />
      {nho ? <DuAnNhoView du={nho} bai={baiDuAn()} /> : <DuAnLamView du={du!} />}
    </LofiDarkPageShell>
  );
}
