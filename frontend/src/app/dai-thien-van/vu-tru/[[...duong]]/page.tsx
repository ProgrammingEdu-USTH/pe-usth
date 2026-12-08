// `/dai-thien-van/vu-tru[/<khoá>[/<chặng>[/<mã bài>]]]` — bốn tầng của Vũ trụ khoá học. Máy chủ dựng sẵn đúng tầng
// được hỏi (gửi link được, đọc được khi chưa chạy JS); đổi tầng trong trang do `VuTru` làm bằng history.pushState.
// Danh mục lấy TỪ TỦ SÁCH nên hai nơi không thể kể hai danh sách bài khác nhau.
// Khi đợt 2 còn khoá, đường này trả 404 cho máy không mang cookie xem trước (next.config.ts, beforeFiles).
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';
import { buildLessonHref } from '@/components/bookshelf/bookshelf-progress';
import VuTru from '@/components/dai-thien-van/VuTru';
import { DAI_LA_TRANG_CHU } from '@/lib/dai-thien-van/cau-hinh';
import { moTaBai } from '@/lib/dai-thien-van/quan-trac';
import SO_BAI from '@/lib/dai-thien-van/so-bai.json';
import { docViTri, type HeVT } from '@/lib/dai-thien-van/vu-tru';

type Props = { params: Promise<{ duong?: string[] }> };

function dungHe(): HeVT[] {
  const so = SO_BAI as unknown as Record<string, [number, number]>;
  return BOOKSHELF_COURSES.map((k) => ({
    slug: k.slug,
    courseId: k.courseId,
    ten: k.title,
    gioiThieu: k.tagline,
    chom: k.stages.map((c) => ({
      ten: c.subtitle,
      sao: c.lessons.map((b) => {
        // Số ca và số màn chỉ có thật cho khoá Python; khoá đọc có số phút (khi giáo trình khai).
        const dem = k.courseId === 'python_advanced' ? so[b.code] : undefined;
        return {
          no: b.no,
          ma: b.code,
          ten: b.title,
          href: buildLessonHref(k.lessonBaseHref, b),
          moTa: dem
            ? moTaBai({ code: b.code, title: b.title, ca: dem[0], man: dem[1] })
            : k.courseId !== 'python_advanced' && b.minutes > 0
              ? `khoảng ${b.minutes} phút`
              : '',
        };
      }),
    })),
  }));
}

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
