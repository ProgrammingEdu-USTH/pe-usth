import type { Metadata } from 'next';

import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';
import PhongQuanTrac from '@/components/dai-thien-van/PhongQuanTrac';
import DanhThucMayChu from '@/components/DanhThucMayChu';
import { COURSES } from '@/lib/catalog';
import CURRICULA_JSON from '@/lib/curricula.json';
import { DAI_LA_TRANG_CHU, PHONG_LOFI } from '@/lib/dai-thien-van/cau-hinh';
import type { BaiTrongKhoa } from '@/lib/dai-thien-van/quan-trac';
import SO_BAI from '@/lib/dai-thien-van/so-bai.json';
import { GOC_VU_TRU } from '@/lib/dai-thien-van/vu-tru';
import { feedbackFormHref } from '@/lib/feedback-link';
import { splitLessonTitle, type ModuleRow } from '@/lib/goc-hoc';

const COURSE_ID = 'python_advanced';

const LOI_RA = { ten: 'Vũ trụ khoá học', href: GOC_VU_TRU };

export const metadata: Metadata = {
  title: 'Programming EDU — Đài thiên văn',
  ...(DAI_LA_TRANG_CHU ? {} : { robots: { index: false } }),
};

export default function DaiThienVanPage() {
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
        duongDai={DAI_LA_TRANG_CHU ? '/' : '/dai-thien-van'}
        loiRa={LOI_RA}
      />
    </>
  );
}
