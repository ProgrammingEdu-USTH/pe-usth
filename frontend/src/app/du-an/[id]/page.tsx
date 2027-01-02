import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import CongNguoiDung from '@/components/auth/CongNguoiDung';
import DuAnLamView from '@/components/du-an/DuAnLamView';
import DuAnNamBuocView from '@/components/du-an/DuAnNamBuocView';
import DuAnNhoView from '@/components/du-an/DuAnNhoView';
import PageStyles from '@/components/PageStyles';
import { LofiRoomBackdrop, LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { baiDuAn } from '@/lib/du-an/bai-du-an';
import { DU_AN_LAM } from '@/lib/du-an/bao-cao-doanh-thu';
import { DU_AN_NAM_BUOC } from '@/lib/du-an/nam-buoc';
import { DU_AN_NHO, duAnNho } from '@/lib/du-an/nho';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return [...Object.keys(DU_AN_LAM), DU_AN_NAM_BUOC.id, ...DU_AN_NHO.map((d) => d.id)].map((id) => ({ id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (id === DU_AN_NAM_BUOC.id) return { title: `${DU_AN_NAM_BUOC.ten} – dự án làm cùng AI`, description: `${DU_AN_NAM_BUOC.sanPham}. Năm bước: hiểu, lập kế hoạch, làm cùng AI, kiểm chứng, làm chủ.` };
  const nho = duAnNho(id);
  if (nho) return { title: `${nho.ten} – dự án nhỏ`, description: `${nho.sanPham}. Tìm chỗ hỏng, sửa, viết thêm một hàm rồi chạy thử.` };
  const du = DU_AN_LAM[id];
  return du ? { title: `${du.ten} — mini project`, description: du.moTa } : {};
}

export default async function DuAnLamPage({ params }: Props) {
  const { id } = await params;
  const nho = duAnNho(id);
  const du = Object.hasOwn(DU_AN_LAM, id) ? DU_AN_LAM[id] : null;
  const namBuoc = id === DU_AN_NAM_BUOC.id;
  if (!du && !nho && !namBuoc) notFound();
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/lo-trinh-tokens.css', '/static/css/lo-trinh-thien-van.css']} />
      <LofiRoomBackdrop />
      <LofiRoomTopBar activeTab={nho || namBuoc ? 'ide' : 'roadmap'} />
      {namBuoc ? <DuAnNamBuocView bai={baiDuAn()} /> : nho ? <DuAnNhoView du={nho} bai={baiDuAn()} /> : (
        <CongNguoiDung tinhNang="du-an" tieuDe="Đăng nhập để làm mini project">
          <DuAnLamView du={du!} />
        </CongNguoiDung>
      )}
    </LofiDarkPageShell>
  );
}
