type PrewarmLesson = { step_4?: unknown };

export function shouldPrewarm(lesson: PrewarmLesson | null, waitForContent = false): boolean {
  if (lesson === null) return !waitForContent;
  return Boolean(lesson.step_4);
}
