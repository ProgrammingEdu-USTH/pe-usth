import type { LessonDraft, LessonScreen, StudioLesson } from '../studio-lesson.ts';
import type { Dem } from './chu-dem.ts';
import { GIA } from './nhip.ts';
import { PY01 } from './py01.ts';

export type Phim = typeof PY01;
export const MAN_PHIM = 's1-phim';
export const MAN_VIET = 's4-sandbox';

export function phimCua(lesson: StudioLesson | null | undefined): Phim | null {
  const four = lesson?.step_4;
  if (lesson?.title?.split('·')[0].trim() !== PY01.ma || !four) return null;
  const c = four.contract;
  if (c?.mode !== 'script' || c.inputVariable !== 'cups' || c.resultVariable !== 'revenue') return null;
  const ca = demCua(lesson);
  if (ca.length < 2 || ca.some((d) => d.that !== d.coc * GIA)) return null;
  return lesson.step_1?.read?.length === 4 ? PY01 : null;
}

export function demCua(lesson: StudioLesson): { ten: string; coc: number; that: number }[] {
  return (lesson.step_4?.tests ?? []).flatMap((t) => {
    const { name, input, expected } = t as { name?: string; input?: unknown; expected?: unknown };
    return typeof input === 'number' && typeof expected === 'number' ? [{ ten: name ?? '', coc: input, that: expected }] : [];
  });
}

export function sapTheoPhim(cu: LessonScreen[], phim: Phim): LessonScreen[] {
  const viet = cu.filter((x) => x.key === MAN_VIET);
  const bo: readonly string[] = [...phim.boMan, MAN_VIET];
  return [{ key: MAN_PHIM, kind: 'phim', origin: 1, label: cu[0].label }, ...viet, ...cu.filter((x) => !bo.includes(x.key))];
}

export function doiNhapCu(d: LessonDraft, cu: LessonScreen[], moi: LessonScreen[], phim: Phim, starter: string): LessonDraft {
  const key = cu[d.step - 1]?.key;
  const i = moi.findIndex((x) => x.key === key);
  const chuaViet = !d.submitted && d.code.trim() === starter.trim();
  return { ...d, step: Math.max(1, i + 1), code: chuaViet ? phim.maDau : d.code, phim: { canh: 0 } };
}

const boChuThich = (code: string) => code.replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, "''").replace(/#.*$/gm, '');

export const nhinCups = (code: string) => /\bcups\b(?!\s*=(?!=))/.test(boChuThich(code));

export function soCuaMay(ct: string | undefined): string | null {
  const m = /^Đạt: ([\s\S]*)$/.exec(ct ?? '') ?? /^Cần có [\s\S]* nhưng nhận ([\s\S]*)$/.exec(ct ?? '');
  return m ? (m[1] === 'null' ? 'None' : m[1]) : null;
}

export type KetDem = Dem & { ten: string };

export function ketCacDem(
  lesson: StudioLesson,
  code: string,
  tests: { passed: boolean; detail?: string }[],
): { dem: KetDem[]; hong: string | null } {
  const nhin = nhinCups(code);
  const dem: KetDem[] = [];
  const cac = demCua(lesson);
  for (const [i, c] of cac.entries()) {
    const t = tests[i];
    const may = soCuaMay(t?.detail);
    if (!t || may === null) return { dem, hong: t?.detail ?? '' };
    dem.push({ ...c, may, nhinCups: nhin, khop: t.passed });
    if (!t.passed) break;
  }
  return { dem, hong: null };
}

export function nhanXet(ket: KetDem[], tongDem: number, tests: { detail?: string }[], hong: string | null = null): string {
  const cuoi = ket[ket.length - 1];
  if (!cuoi) return '';
  if (cuoi.khop)
    return ket.length === tongDem
      ? 'Đêm nào phần mềm cũng khớp ngăn kéo.'
      : `${ket.length} đêm đầu khớp, sang đêm ${ket.length + 1} thì phần mềm không ra con số nào. ${hong ?? ''}`.trim();
  const so = new Set(tests.map((t) => soCuaMay(t.detail)));
  const lech = `Đêm bán ${cuoi.coc} cốc, phần mềm báo ${cuoi.may} mà ngăn kéo có ${cuoi.that}.`;
  if (/^['"]/.test(cuoi.may)) return `${lech} Có dấu nháy thì Python coi là chữ, không phải số để tính. Bỏ dấu nháy hoặc str() đi.`;
  if (cuoi.may === 'None') return `${lech} None nghĩa là không có gì: print() chỉ in ra chứ không đưa lại con số nào để cất vào hộp.`;
  if (Number(cuoi.may) === cuoi.that * 1000) return `${lech} Phần mềm này tính bằng nghìn đồng, nên một cốc là 15 chứ không phải 15000.`;
  if (so.size === 1 && tests.length > 1)
    return cuoi.nhinCups
      ? `${lech} Đêm nào nó cũng ra ${cuoi.may}: thử xem số cốc của từng đêm có còn được dùng không.`
      : `${lech} Đêm nào nó cũng báo ${cuoi.may}, vì dòng của bạn chưa nhắc tới hộp cups.`;
  return `${lech} Từ ${cuoi.coc} cốc phải tính thế nào để ra ${cuoi.that}?`;
}
