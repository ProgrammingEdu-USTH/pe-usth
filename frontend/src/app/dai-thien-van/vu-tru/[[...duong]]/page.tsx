// `/dai-thien-van/vu-tru[/<khoá>[/<chặng>[/<mã bài>]]]` — bốn tầng của Vũ trụ khoá học. Máy chủ dựng sẵn đúng tầng
// được hỏi (gửi link được, đọc được khi chưa chạy JS); đổi tầng trong trang do `VuTru` làm bằng history.pushState.
// Danh mục lấy TỪ TỦ SÁCH nên hai nơi không thể kể hai danh sách bài khác nhau.
// Khi đợt 2 còn khoá, đường này trả 404 cho máy không mang cookie xem trước (next.config.ts, beforeFiles).
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';
import VuTru from '@/components/dai-thien-van/VuTru';
import { DAI_LA_TRANG_CHU } from '@/lib/dai-thien-van/cau-hinh';
import { dungHe } from '@/lib/dai-thien-van/dung-he';
import { docViTri } from '@/lib/dai-thien-van/vu-tru';

type Props = { params: Promise<{ duong?: string[] }> };

export function generateStaticParams() {
  return [{ duong: [] }, ...BOOKSHELF_COURSES.map((k) => ({ duong: [k.slug] }))];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { duong = [] } = await params;
  const ten = BOOKSHELF_COURSES.find((k) => k.slug === duong[0])?.title;
  return {
    title: ten ? `${ten} · Vũ trụ khoá học` : 'Vũ trụ khoá học',
    // Tầng chòm và sao chỉ là cách nhìn khác của danh mục; nhánh cờ tắt thì cả đài không được lập chỉ mục.
    ...(DAI_LA_TRANG_CHU && duong.length < 2 ? {} : { robots: { index: false } }),
  };
}

export default async function VuTruPage({ params }: Props) {
  const { duong = [] } = await params;
  const he = dungHe();
  if (!docViTri(duong, he)) notFound();
  return <VuTru he={he} duongDai={DAI_LA_TRANG_CHU ? '/' : '/dai-thien-van'} />;
}
