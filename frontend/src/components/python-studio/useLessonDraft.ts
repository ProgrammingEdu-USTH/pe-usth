'use client';

import { useCallback, useEffect, useState } from 'react';

import { khoaNhap } from '@/lib/nhap-bai';
import { doiNhapCu, phimCua } from '@/lib/phim';
import {
  buildPlainScreens,
  buildScreens,
  buocTheoLink,
  EMPTY_SCORE,
  initialLessonDraft,
  type LessonDraft,
  type StudioLesson as Lesson,
} from '@/lib/studio-lesson';

export type LessonDraftState = {
  draft: LessonDraft;
  setDraft: React.Dispatch<React.SetStateAction<LessonDraft>>;
  update: (changes: Partial<LessonDraft>) => void;
  saveStatus: string;
  restore: (lesson: Lesson, userId: number, screenCount: number) => void;
};

export function useLessonDraft({
  courseId,
  lessonNo,
}: {
  courseId: string;
  lessonNo: number;
}): LessonDraftState {
  const [draft, setDraft] = useState<LessonDraft>(() => initialLessonDraft({}));
  const [saveStatus, setSaveStatus] = useState('');
  const [owner, setOwner] = useState<number | null>(null);
  const key = owner ? khoaNhap(owner, courseId, lessonNo) : null;

  const update = useCallback(
    (changes: Partial<LessonDraft>) => setDraft((prev) => ({ ...prev, ...changes })),
    [],
  );

  const restore = useCallback(
    (lesson: Lesson, user: number, screenCount: number) => {
      let restored = initialLessonDraft(lesson);
      try {
        const stored = JSON.parse(
          localStorage.getItem(khoaNhap(user, courseId, lessonNo)) || 'null',
        );
        if (stored && typeof stored.code === 'string' && stored.revision === lesson.revision) {
          const phimCu = stored.phim ? null : phimCua(lesson);
          const plain = phimCu ? buildPlainScreens(lesson) : [];
          restored = {
            ...restored,
            ...stored,
            step: Math.min(phimCu ? plain.length : screenCount, Math.max(1, Number(stored.step) || 1)),
            done: stored.done && typeof stored.done === 'object' ? stored.done : {},
            games: stored.games && typeof stored.games === 'object' ? stored.games : {},
            score:
              stored.score && typeof stored.score === 'object'
                ? { ...EMPTY_SCORE, ...stored.score }
                : EMPTY_SCORE,
            code: String(stored.code).slice(0, 15000),
          };
          if (phimCu)
            restored = doiNhapCu(restored, plain, buildScreens(lesson), phimCu, lesson.step_4?.starterCode ?? '');
        }
      } catch {
      }
      const url = new URL(window.location.href);
      const man = url.searchParams.get('man');
      if (man) {
        restored = { ...restored, step: buocTheoLink(buildScreens(lesson), restored, man) };
        url.searchParams.delete('man');
        window.history.replaceState(window.history.state, '', url);
      }
      setDraft(restored);
      setOwner(user);
    },
    [courseId, lessonNo],
  );

  useEffect(() => {
    if (!key) return;
    const save = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(draft));
        setSaveStatus('Đã lưu bản nháp trên máy');
      } catch {
        setSaveStatus('Không lưu được bản nháp trên trình duyệt này');
      }
    }, 400);
    return () => clearTimeout(save);
  }, [draft, key]);

  return { draft, setDraft, update, saveStatus, restore };
}
