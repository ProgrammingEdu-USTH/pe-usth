'use client';

import { use, useEffect } from 'react';

const LESSON_URLS: Record<string, string> = { cpp: '/interface' };

export default function LessonDispatchPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = use(params);

  useEffect(() => {
    window.location.replace(LESSON_URLS[courseId] || '/bookshelf');
  }, [courseId]);

  return null;
}
