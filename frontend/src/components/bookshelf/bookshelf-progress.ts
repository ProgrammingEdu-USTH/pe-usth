export type CourseProgressSnapshot = {
  completedNos: number[];
  currentLessonNo: number | null;
  source: 'api' | 'unknown';
};

export function buildProgressSnapshot(
  completedNos: number[],
  totalLessons: number,
  source: CourseProgressSnapshot['source'] = 'api',
): CourseProgressSnapshot {
  const validDone = Array.from(
    new Set(completedNos.filter((n) => Number.isInteger(n) && n >= 1 && n <= totalLessons)),
  ).sort((a, b) => a - b);

  const doneSet = new Set(validDone);
  let currentLessonNo: number | null = null;
  for (let n = 1; doneSet.size > 0 && n <= totalLessons; n += 1) {
    if (!doneSet.has(n)) {
      currentLessonNo = n;
      break;
    }
  }

  return { completedNos: validDone, currentLessonNo, source };
}

export function unknownProgress(totalLessons: number): CourseProgressSnapshot {
  return buildProgressSnapshot([], totalLessons, 'unknown');
}

export function progressFromEnrolled(
  data: unknown,
  courseId: string,
  totalLessons: number,
): CourseProgressSnapshot {
  const list = Array.isArray(data) ? data : (data as { enrolled?: unknown } | null)?.enrolled;
  if (!Array.isArray(list)) return unknownProgress(totalLessons);
  const row = (list as Array<Record<string, unknown> | null>).find(
    (e) => e?.id === courseId || e?.courseId === courseId,
  );
  if (!row) return buildProgressSnapshot([], totalLessons);
  const raw = row.completedLessonNumbers;
  if (!Array.isArray(raw)) return unknownProgress(totalLessons);
  return buildProgressSnapshot(raw.map(Number), totalLessons);
}

export function buildLessonHref(baseHref: string, lesson: { index: number }): string {
  return `${baseHref}?lesson=${lesson.index}`;
}

export function resolveDirectLessonHref(
  baseHref: string,
  lessons: Array<{ index: number; no: number }>,
  currentLessonNo: number | null,
): string | null {
  if (lessons.length === 0) return null;
  const target =
    (currentLessonNo !== null ? lessons.find((l) => l.no === currentLessonNo) : undefined) ??
    lessons[0];
  return buildLessonHref(baseHref, target);
}
