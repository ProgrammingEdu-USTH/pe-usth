export const ARCHIVED_SORT_ORDER = 1000;

export const ACTIVE_LESSON_SORT_ORDER = {
  gte: 1,
  lt: ARCHIVED_SORT_ORDER,
} as const;

export const activeLessonSql = (alias: string) =>
  `${alias}.sort_order >= ${ACTIVE_LESSON_SORT_ORDER.gte} AND ${alias}.sort_order < ${ACTIVE_LESSON_SORT_ORDER.lt}`;

export type CourseLessonCountRow = {
  id: string;
  lessonCount: number;
  activeSortOrders: number[];
};

export type CourseLessonCountUpdate = {
  id: string;
  before: number;
  after: number;
};

export type CourseLessonCountPlan = {
  updates: CourseLessonCountUpdate[];
  gaps: { courseId: string; missing: number[] }[];
};

export function planCourseLessonCount(
  rows: CourseLessonCountRow[],
): CourseLessonCountPlan {
  const updates: CourseLessonCountUpdate[] = [];
  const gaps: CourseLessonCountPlan['gaps'] = [];

  for (const row of rows) {
    const present = new Set(row.activeSortOrders);
    const count = present.size;
    const missing: number[] = [];
    for (let sortOrder = 1; sortOrder <= count; sortOrder++) {
      if (!present.has(sortOrder)) missing.push(sortOrder);
    }
    if (missing.length) gaps.push({ courseId: row.id, missing });
    if (row.lessonCount !== count) {
      updates.push({ id: row.id, before: row.lessonCount, after: count });
    }
  }
  return { updates, gaps };
}
