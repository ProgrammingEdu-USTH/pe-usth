import type { Cup } from './cup.ts';

export type ModuleRow = { title: string; lessons: string[] };

export type LessonMetaRow = { code: string; minutes?: number; xp?: number };

export type LessonState = '' | 'done' | 'cur';

export type RoomLesson = {
  no: number;
  code: string;
  title: string;
  minutes: number;
  xp: number;
  state: LessonState;
};

export type RoomModule = {
  shelfKey: 'book' | 'pb' | 'tb' | null;
  focus: string | null;
  name: string;
  short: string;
  lessons: RoomLesson[];
};

export type RoomContent = {
  course: { id: string; name: string; total: number; lessonUrl: string };
  modules: RoomModule[];
};

export const SHELF_SLOTS: Array<{ key: 'book' | 'pb' | 'tb'; slots: number; focus: string }> = [
  { key: 'book', slots: 9, focus: 'book' },
  { key: 'pb', slots: 11, focus: 'pb' },
  { key: 'tb', slots: 8, focus: 'tb' },
];

export function splitLessonTitle(raw: string): { code: string; title: string } {
  const at = raw.indexOf(' · ');
  if (at < 0) return { code: '', title: raw.trim() };
  return { code: raw.slice(0, at).trim(), title: raw.slice(at + 3).trim() };
}

export function shortModuleName(title: string): string {
  const at = title.indexOf(' · ');
  return at < 0 ? title : title.slice(0, at);
}

export function buildContent(input: {
  courseId: string;
  courseName: string;
  lessonUrl: string;
  modules: ModuleRow[];
  meta?: LessonMetaRow[];
  completed?: Set<number>;
}): RoomContent {
  const metaByCode = new Map<string, LessonMetaRow>();
  for (const row of input.meta ?? []) metaByCode.set(row.code, row);

  const completed = input.completed ?? new Set<number>();
  const total = input.modules.reduce((s, m) => s + m.lessons.length, 0);
  let curNo = 0;
  if (completed.size > 0) {
    for (let n = 1; n <= total; n += 1) {
      if (!completed.has(n)) {
        curNo = n;
        break;
      }
    }
  }

  let no = 0;
  const modules: RoomModule[] = input.modules.map((mod, i) => {
    const shelf = SHELF_SLOTS[i];
    return {
      shelfKey: shelf ? shelf.key : null,
      focus: shelf ? shelf.focus : null,
      name: mod.title,
      short: shortModuleName(mod.title),
      lessons: mod.lessons.map((raw) => {
        no += 1;
        const { code, title } = splitLessonTitle(raw);
        const m = metaByCode.get(code);
        const state: LessonState = completed.has(no) ? 'done' : no === curNo ? 'cur' : '';
        return { no, code, title, minutes: m?.minutes ?? 0, xp: m?.xp ?? 0, state };
      }),
    };
  });

  return {
    course: { id: input.courseId, name: input.courseName, total, lessonUrl: input.lessonUrl },
    modules,
  };
}

export type RoomUser = {
  signedIn: boolean;
  taiKhoan: 'khong' | 'khach' | 'that';
  name: string | null;
  xp: number | null;
  lessonsDone: number | null;
  rank: { rank: number; value: number } | null;
  cups: Cup[] | null;
  board: Array<{ rank: number; name: string; value: number; isMe: boolean }> | null;
};

export const EMPTY_USER: RoomUser = {
  signedIn: false,
  taiKhoan: 'khong',
  name: null,
  xp: null,
  lessonsDone: null,
  rank: null,
  cups: null,
  board: null,
};

