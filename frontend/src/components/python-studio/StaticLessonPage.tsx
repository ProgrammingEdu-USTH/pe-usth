import PageStyles from '@/components/PageStyles';
import { soBaiTuTruyVan } from '@/lib/nhap-bai';
import { STATIC_COURSES, type StaticCourseId } from '@/lib/static-courses';

import StudioLesson from './StudioLesson';

const STUDIO_CSS = [
  '/static/css/edu-theme.css',
  '/static/css/studio-tokens.css',
  '/static/css/goc-hoc-lesson.css',
];

export default async function StaticLessonPage({
  courseId,
  searchParams,
}: {
  courseId: StaticCourseId;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { lesson } = await searchParams;
  const lessonNo = soBaiTuTruyVan(lesson);
  return (
    <>
      <PageStyles hrefs={STUDIO_CSS} />
      <StudioLesson
        key={lessonNo}
        courseId={courseId}
        courseName={STATIC_COURSES[courseId].title}
        lessonNo={lessonNo}
      />
    </>
  );
}
