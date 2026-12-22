// `/dai-thien-van/phong` — PHÒNG QUAN TRẮC trong nhà của giao diện "Đài thiên văn". Giáo trình đọc TĨNH ở máy chủ (khách vãng lai thấy đủ
// mà không một lời gọi mạng); số của người học lấy ở client và chỉ khi máy đã có phiên (xem PhongQuanTrac.tsx).
// Khi đợt 2 còn khoá, đường này trả 404 cho máy không mang cookie xem trước (next.config.ts, beforeFiles).
import type { Metadata } from 'next';

import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';
import PhongQuanTrac from '@/components/dai-thien-van/PhongQuanTrac';
import DanhThucMayChu from '@/components/DanhThucMayChu';
import { COURSES } from '@/lib/catalog';
import CURRICULA_JSON from '@/lib/curricula.json';
import { PHONG_LOFI } from '@/lib/dai-thien-van/cau-hinh';
import type { BaiTrongKhoa } from '@/lib/dai-thien-van/quan-trac';
import SO_BAI from '@/lib/dai-thien-van/so-bai.json';
import { GOC_VU_TRU } from '@/lib/dai-thien-van/vu-tru';
import { feedbackFormHref } from '@/lib/feedback-link';
import { splitLessonTitle, type ModuleRow } from '@/lib/goc-hoc';

const COURSE_ID = 'python_advanced';

/** Lối từ phòng sang các khoá: Vũ trụ khoá học (cửa sổ, ống kính và một mục trong sổ cùng dẫn tới đó). */
const LOI_RA = { ten: 'Vũ trụ khoá học', href: GOC_VU_TRU };

export const metadata: Metadata = {
  title: 'Phòng quan trắc · Programming EDU',
  // Đứng cạnh Boong quan sát thì đừng cho máy tìm kiếm coi là trang chủ thứ hai.
  robots: { index: false },
};

export default function PhongQuanTracPage() {
  const khoa = COURSES.find((c) => c.id === COURSE_ID);
  const modules =
    (CURRICULA_JSON as unknown as { CURRICULA: Record<string, { modules?: ModuleRow[] }> }).CURRICULA[COURSE_ID]
      ?.modules ?? [];
  const so = SO_BAI as unknown as Record<string, [number, number]>;
  const bai: BaiTrongKhoa[] = modules
    .flatMap((m) => m.lessons)
    .map((tieuDe) => {
      const { code, title } = splitLessonTitle(tieuDe);
      const [ca, man] = so[code] ?? [null, null];
      return { code, title, ca, man };
    });

  return (
    <>
      <DanhThucMayChu />
      <PhongQuanTrac
        courseId={COURSE_ID}
        lessonUrl={khoa?.lessonUrl ?? `/lesson/${COURSE_ID}`}
        bai={bai}
        soKhoa={BOOKSHELF_COURSES.length}
        tongBai={BOOKSHELF_COURSES.reduce((s, c) => s + c.lessonCount, 0)}
        feedbackUrl={feedbackFormHref()}
        phongCu={PHONG_LOFI}
        duongDai="/dai-thien-van/phong"
        loiRa={LOI_RA}
      />
    </>
  );
}
