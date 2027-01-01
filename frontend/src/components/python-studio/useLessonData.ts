'use client';

import { useCallback, useEffect, useState } from 'react';

import { apiFetch, asList, findEnrollment } from '@/lib/api';
import { daHoi } from '@/lib/da-hoi-dong-y';
import { la403ChuaGhiDanh } from '@/lib/lesson-load';
import {
  batDauGhi,
  datBoiCanhBai,
  ghiSuKien,
  type BoiCanhBai,
} from '@/lib/learning-events';
import {
  guiQuyetDinhDongY,
  napTrangThaiDongY,
  type TrangThaiDongY,
} from '@/lib/log-consent';
import { buildScreens, type StudioLesson as Lesson } from '@/lib/studio-lesson';
import docCourses from '@/lib/doc-courses.json';
import {
  isStaticCourse,
  lessonBundleUrl,
  LOCAL_LEARNER,
  markDone,
  readDone,
  STATIC_COURSES,
} from '@/lib/static-courses';
import { chuLoi } from '@/lib/loi-mang';

function moiTruongCua(lesson: Lesson): BoiCanhBai['env'] {
  const four = lesson.step_4;
  if (four?.procedure?.length && !four?.tests?.length) return 'local';
  if (four?.env) return 'mixed';
  return 'browser';
}

export type Award = { name?: string | null; description?: string | null; icon?: string | null };
export type LessonUser = { id: number; name: string; xp: number; role?: string };
export type LessonMeta = { title: string; xpReward: number };

export type LessonData = {
  lesson: Lesson | null;
  meta: LessonMeta | null;
  user: LessonUser | null;
  streak: number;
  totalLessons: number;
  enrolled: boolean;
  completed: boolean;
  loading: boolean;
  loadError: string;
  empty: boolean;
  busy: boolean;
  message: string;
  setMessage: (text: string) => void;
  xpGained: number | null;
  awards: Award[];
  setAwards: (awards: Award[]) => void;
  reload: () => Promise<void>;
  enroll: () => Promise<void>;
  complete: (quizScore: number) => Promise<void>;
  consent: TrangThaiDongY | null;
  decideConsent: (granted: boolean) => Promise<boolean>;
  consentBox: 'asked' | 'opened' | null;
  toggleConsentBox: () => void;
};

export function useLessonData({
  courseId,
  lessonNo,
  onDraftReady,
}: {
  courseId: string;
  lessonNo: number;
  onDraftReady?: (lesson: Lesson, userId: number, screenCount: number) => void;
}): LessonData {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [meta, setMeta] = useState<LessonMeta | null>(null);
  const [user, setUser] = useState<LessonUser | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalLessons, setTotalLessons] = useState(0);
  const [enrolled, setEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [empty, setEmpty] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [awards, setAwards] = useState<Award[]>([]);
  const [consent, setConsent] = useState<TrangThaiDongY | null>(null);
  const [consentBox, setConsentBox] = useState<LessonData['consentBox']>(null);
  const [xpGained, setXpGained] = useState<number | null>(null);

  const json = useCallback(
    async (path: string, options?: RequestInit) => {
      const response = await apiFetch(path, options);
      if (response.status === 401)
        throw new Error('Bài học này cần phiên đăng nhập hợp lệ từ API.');
      const body = await response.json().catch(() => ({}));
      if (!response.ok || body.ok === false)
        throw new Error(
          Array.isArray(body.message)
            ? body.message.join(', ')
            : body.message ||
                (typeof body.error === 'object' ? body.error?.message : body.error) ||
                `Không thể kết nối (${response.status}).`,
        );
      return body;
    },
    [],
  );

  const jsonChoPhep403 = useCallback(
    async (path: string): Promise<Record<string, unknown> | null> => {
      try {
        return (await json(path)) as Record<string, unknown>;
      } catch (e) {
        if (la403ChuaGhiDanh(e)) return null;
        throw e;
      }
    },
    [json],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setEmpty(false);
    const duongContent = `/api/courses/${encodeURIComponent(courseId)}/lessons/${lessonNo}/content`;
    try {
      if (isStaticCourse(courseId)) {
        const response = await fetch(lessonBundleUrl(courseId, lessonNo));
        setEnrolled(true);
        setTotalLessons(docCourses[courseId].lessons);
        if (response.status === 404) {
          setMeta({ title: `Bài ${lessonNo}`, xpReward: 0 });
          setEmpty(true);
          return;
        }
        if (!response.ok) throw new Error(`Không tải được bài học (${response.status}).`);
        const bundle = (await response.json()) as { title: string; contentJson: Lesson };
        setMeta({ title: bundle.title, xpReward: 0 });
        setCompleted(readDone(courseId).includes(lessonNo));
        const list = buildScreens(bundle.contentJson);
        if (!list.length) {
          setEmpty(true);
          return;
        }
        setLesson(bundle.contentJson);
        onDraftReady?.(bundle.contentJson, LOCAL_LEARNER, list.length);
        return;
      }
      const [profile, enrolledBody, contentDau, dongY] = await Promise.all([
        json('/api/user'),
        json('/api/enrolled'),
        jsonChoPhep403(duongContent),
        napTrangThaiDongY(),
      ]);
      setConsent(dongY);
      if (dongY.shouldAsk && !daHoi(dongY.version)) setConsentBox('asked');
      let enrollment = findEnrollment(asList(enrolledBody, 'enrolled'), courseId);
      let noiDung = contentDau;
      if (!enrollment && profile.role !== 'admin') {
        try {
          await json(`/api/courses/${encodeURIComponent(courseId)}/enroll`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          });
          const [danhSach, content] = await Promise.all([
            json('/api/enrolled'),
            noiDung ?? json(duongContent).catch(() => null),
          ]);
          noiDung = content;
          enrollment = findEnrollment(asList(danhSach, 'enrolled'), courseId);
        } catch {
        }
      }
      setUser(profile);
      setEnrolled(Boolean(enrollment));
      setTotalLessons(Number(enrollment?.totalLessons) || 0);
      void apiFetch('/api/stats')
        .then((r) => (r.ok ? r.json() : null))
        .then((stats) => setStreak(Number(stats?.streak) || 0))
        .catch(() => undefined);

      if (!enrollment && profile.role !== 'admin') {
        setLoading(false);
        return;
      }

      const payload = noiDung ?? (await json(duongContent));
      const content = payload.lesson?.contentJson as Lesson | null;
      setMeta({
        title: payload.lesson?.title || `Bài ${lessonNo}`,
        xpReward: payload.lesson?.xpReward || 0,
      });
      setCompleted(Boolean(payload.completed));

      const list = content ? buildScreens(content) : [];
      if (!content || !list.length) {
        setEmpty(true);
        setLoading(false);
        return;
      }
      setLesson(content);
      datBoiCanhBai({
        courseId,
        lessonNo,
        env: moiTruongCua(content),
      });
      batDauGhi();
      ghiSuKien('X-Lesson.Open', {
        payload: { screens: list.length, completed: Boolean(payload.completed) },
      });
      onDraftReady?.(content, Number(profile.id), list.length);
    } catch (error) {
      setLoadError(chuLoi(error));
    } finally {
      setLoading(false);
    }
  }, [courseId, json, jsonChoPhep403, lessonNo, onDraftReady]);

  useEffect(() => {
    const init = setTimeout(() => void load(), 0);
    return () => clearTimeout(init);
  }, [courseId, lessonNo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const studio = isStaticCourse(courseId) ? STATIC_COURSES[courseId].title : 'Python Studio';
    document.title = meta?.title
      ? `${meta.title} · ${studio} | Programming Edu`
      : `${studio} | Programming Edu`;
  }, [courseId, meta?.title]);

  const decideConsent = useCallback(async (granted: boolean) => {
    const tt = await guiQuyetDinhDongY(granted);
    if (!tt) return false;
    setConsent(tt);
    setConsentBox(null);
    return true;
  }, []);

  const toggleConsentBox = useCallback(() => setConsentBox((cu) => (cu ? null : 'opened')), []);

  const enroll = useCallback(async () => {
    setBusy(true);
    try {
      await json(`/api/courses/${encodeURIComponent(courseId)}/enroll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      await load();
    } catch (error) {
      setMessage(chuLoi(error));
    } finally {
      setBusy(false);
    }
  }, [courseId, json, load]);

  const complete = useCallback(
    async (quizScore: number) => {
      if (isStaticCourse(courseId)) {
        setCompleted(true);
        setMessage(
          markDone(courseId, lessonNo)
            ? 'Đã đánh dấu hoàn thành trên máy này.'
            : 'Trình duyệt này không cho lưu, nên dấu hoàn thành sẽ mất khi tải lại trang.',
        );
        return;
      }
      setBusy(true);
      try {
        const body = await json(`/api/lessons/${lessonNo}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courseId,
            lessonTitle: meta?.title,
            xpEarned: meta?.xpReward || undefined,
            quizScore,
          }),
        });
        setCompleted(true);
        if (lesson?.step_4?.solutionWithheld) {
          try {
            const fresh = await json(
              `/api/courses/${encodeURIComponent(courseId)}/lessons/${lessonNo}/content`,
            );
            const content = fresh.lesson?.contentJson as Lesson | null;
            if (content?.step_4?.solutionCode) setLesson(content);
          } catch {
          }
        }
        if (typeof body.xpGained === 'number') setXpGained(body.xpGained);
        if (typeof body.streak === 'number') setStreak(body.streak);
        if (Array.isArray(body.newAchievements) && body.newAchievements.length)
          setAwards(body.newAchievements as Award[]);
        setMessage(
          body.alreadyCompleted
            ? 'Bài này đã hoàn thành trước đó — không cộng XP lần hai.'
            : 'Đã lưu hoàn thành bài học.',
        );
      } catch (error) {
        setMessage(`Chưa lưu được tiến độ: ${chuLoi(error)}`);
      } finally {
        setBusy(false);
      }
    },
    [courseId, json, lesson, lessonNo, meta],
  );

  return {
    lesson,
    meta,
    user,
    streak,
    totalLessons,
    enrolled,
    completed,
    loading,
    loadError,
    empty,
    busy,
    message,
    setMessage,
    xpGained,
    awards,
    setAwards,
    reload: load,
    enroll,
    complete,
    consent,
    decideConsent,
    consentBox,
    toggleConsentBox,
  };
}
