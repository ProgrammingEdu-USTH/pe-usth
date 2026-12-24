import type { Metadata } from 'next';

import PageStyles from '@/components/PageStyles';
import StudioLesson from '@/components/python-studio/StudioLesson';
import { findCourse } from '@/lib/catalog';
import { soBaiTuTruyVan } from '@/lib/nhap-bai';

export const metadata: Metadata = {
  title: 'Bài học Python cho Data Analyst – Programming EDU',
  description:
    `Python cho Data Analyst: ${findCourse('python_advanced')?.lessons ?? 179} bài từ phép cộng đầu tiên tới NumPy, pandas `
    + 'và trực quan hoá — đọc lời giảng, xem code kèm kết quả rồi chạy lại ngay '
    + 'trong trình duyệt.',
};

const STUDIO_CSS = [
  '/static/css/edu-theme.css',
  '/static/css/studio-tokens.css',
  '/static/css/goc-hoc-lesson.css',
];

export default async function LessonPythonAdvancedPage({
  searchParams,
}: {
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { lesson } = await searchParams;
  const sortOrder = soBaiTuTruyVan(lesson);
  return (
    <>
      <PageStyles hrefs={STUDIO_CSS} />
      <StudioLesson
        courseId="python_advanced"
        courseName={findCourse('python_advanced')?.title ?? 'Python cho Data Analyst'}
        lessonNo={sortOrder}
      />
    </>
  );
}
