export const STATIC_COURSES = {
  database: { title: 'Database', slug: 'sql' },
  database_advanced: { title: 'Database Advanced', slug: 'database-advanced' },
  machine_learning: { title: 'Machine Learning', slug: 'machine-learning' },
} as const;

export type StaticCourseId = keyof typeof STATIC_COURSES;

export function isStaticCourse(courseId: string): courseId is StaticCourseId {
  return Object.hasOwn(STATIC_COURSES, courseId);
}

export function lessonBundleUrl(courseId: StaticCourseId, lessonNo: number): string {
  return `/static/courses/${courseId}/lessons/${lessonNo}.json`;
}

export const LOCAL_LEARNER = -1;

export function doneKey(courseId: StaticCourseId): string {
  return `pe-doc-done:${courseId}`;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function thisBrowser(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readDone(courseId: StaticCourseId, store: Store | null = thisBrowser()): number[] {
  try {
    const raw: unknown = JSON.parse(store?.getItem(doneKey(courseId)) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const numbers = raw.filter((n): n is number => Number.isInteger(n) && (n as number) > 0);
    return [...new Set(numbers)].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function markDone(
  courseId: StaticCourseId,
  lessonNo: number,
  store: Store | null = thisBrowser(),
): boolean {
  if (!store) return false;
  try {
    const next = [...new Set([...readDone(courseId, store), lessonNo])].sort((a, b) => a - b);
    store.setItem(doneKey(courseId), JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
