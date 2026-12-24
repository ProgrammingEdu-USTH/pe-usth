import CURRICULA_JSON from '../curricula.json' with { type: 'json' };
import DOC_COURSES from '../doc-courses.json' with { type: 'json' };
import { baiPython } from '../lo-trinh/bai-hoc.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';
import { khoaBai, type BaiRef, type KhoaBai } from './kieu.ts';

export type ThongTinBai = { ten: string; no: number; href: string; phut: number | null };

const THEO_BAI = new Map<KhoaBai, ThongTinBai>();
const them = (khoa: KhoaTong, ma: string, no: number, ten: string, phut: number | null) =>
  THEO_BAI.set(khoaBai(khoa, ma), { ten, no, href: `/lesson/${khoa}?lesson=${no - 1}`, phut });

const python = (CURRICULA_JSON as unknown as { CURRICULA: Record<string, { modules: { lessons: string[] }[] }> }).CURRICULA.python_advanced;
for (const b of baiPython(python.modules)) them('python_advanced', b.code, b.no, b.ten, null);
for (const [khoa, c] of Object.entries(DOC_COURSES) as [KhoaTong, { modules: { lessons: { code: string; no: number; title: string; minutes: number }[] }[] }][]) {
  for (const l of c.modules.flatMap((m) => m.lessons)) them(khoa, l.code, l.no, l.title, l.minutes || null);
}

export const thongTinBai = (b: BaiRef): ThongTinBai | null => THEO_BAI.get(khoaBai(b.khoa, b.ma)) ?? null;
export const tenBai = (b: BaiRef): string => `“${thongTinBai(b)?.ten ?? b.ma}”`;
