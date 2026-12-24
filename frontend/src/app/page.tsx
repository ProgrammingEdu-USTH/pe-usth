import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';

import DanhThucMayChu from '@/components/DanhThucMayChu';
import StudyRoom from '@/components/goc-hoc/StudyRoom';
import ManChao from '@/components/man-chao/ManChao';
import PageStyles from '@/components/PageStyles';
import { COURSES } from '@/lib/catalog';
import CURRICULA_JSON from '@/lib/curricula.json';
import { feedbackFormHref } from '@/lib/feedback-link';
import type { LessonMetaRow, ModuleRow } from '@/lib/goc-hoc';
import { baiDauKhoa, SCRIPT_MAN_CHAO } from '@/lib/man-chao';

const COURSE_ID = 'python_advanced';

const SR_ONLY: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

export const metadata: Metadata = {
  title: 'Programming EDU — Góc học',
};

export default function HomePage() {
  const course = COURSES.find((c) => c.id === COURSE_ID);
  const curricula = CURRICULA_JSON as unknown as {
    CURRICULA: Record<string, { modules?: ModuleRow[] }>;
    LESSON_META?: Record<string, LessonMetaRow[]>;
  };
  const modules = curricula.CURRICULA[COURSE_ID]?.modules ?? [];
  const meta = curricula.LESSON_META?.[COURSE_ID] ?? [];
  const lessonUrl = course?.lessonUrl ?? `/lesson/${COURSE_ID}`;

  return (
    <>
      <PageStyles hrefs={[]} />
      <nav aria-label="Điều hướng chính" style={SR_ONLY}>
        <h2>{course?.title ?? 'Python cho Data Analyst'}</h2>
        <p>{course?.description ?? ''}</p>
        <ul>
          <li>
            <Link tabIndex={-1} href="/bookshelf/python">
              Khoá học
            </Link>
          </li>
        </ul>
        <h3>Các học phần</h3>
        <ol>
          {modules.map((m) => (
            <li key={m.title}>{m.title}</li>
          ))}
        </ol>
      </nav>
      <DanhThucMayChu />
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_MAN_CHAO }} />
      <StudyRoom
        courseId={COURSE_ID}
        courseName={course?.title ?? 'Python cho Data Analyst'}
        lessonUrl={lessonUrl}
        modules={modules}
        meta={meta}
        feedbackUrl={feedbackFormHref()}
      />
      <ManChao bai={baiDauKhoa(modules, meta, lessonUrl)} />
    </>
  );
}
