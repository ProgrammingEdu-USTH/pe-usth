import { LS_ACCESS, LS_LEGACY_REFRESH } from './course-progress.ts';
import { splitLessonTitle, type LessonMetaRow, type ModuleRow } from './goc-hoc.ts';

export const KHOA_DA_CHAO = 'pe-da-chao';

export const THUOC_TINH_CHAO = 'data-chao';

export const SU_KIEN_BAT_DEN = 'pe:bat-den';

export const SCRIPT_MAN_CHAO =
  '(function(){try{var l=localStorage,' +
  `co=function(k){return (l.getItem(k)||'').trim()!==''},` +
  `phien=co(${JSON.stringify(LS_ACCESS)})||co(${JSON.stringify(LS_LEGACY_REFRESH)})||document.cookie.indexOf('pe_has_session=1')>-1;` +
  `if(/[?&]chao=1(?=&|$)/.test(location.search)||(!phien&&location.pathname==='/'&&!location.hash&&!co(${JSON.stringify(KHOA_DA_CHAO)})))` +
  `document.documentElement.setAttribute(${JSON.stringify(THUOC_TINH_CHAO)},'toi');` +
  `if(phien)l.setItem(${JSON.stringify(KHOA_DA_CHAO)},'1');` +
  '}catch(e){}})()';

export const TEN_MAC_DINH = 'tân sinh viên';
export const TEN_DAI_NHAT = 40;

export function lamSachTen(tho: string): string {
  return [...tho.normalize('NFC').replace(/["\\\p{Cc}]/gu, '')].slice(0, TEN_DAI_NHAT).join('');
}

export const DONG_1 = ['ten = "', '"'] as const;
export const DONG_SAU = ['print("Xin chào,", ten)', 'print("Số ký tự:", len(ten))'] as const;

export function maChay(ten: string): string {
  return [`${DONG_1[0]}${lamSachTen(ten)}${DONG_1[1]}`, ...DONG_SAU].join('\n');
}

export type BaiDau = { no: number; title: string; minutes: number; href: string };

export function baiDauKhoa(modules: ModuleRow[], meta: LessonMetaRow[], lessonUrl: string, n = 3): BaiDau[] {
  const phut = new Map(meta.map((m) => [m.code, m.minutes ?? 0]));
  return modules
    .flatMap((m) => m.lessons)
    .slice(0, n)
    .map((tho, i) => {
      const { code, title } = splitLessonTitle(tho);
      return { no: i + 1, title, minutes: phut.get(code) ?? 0, href: `${lessonUrl}?lesson=${i}` };
    });
}
