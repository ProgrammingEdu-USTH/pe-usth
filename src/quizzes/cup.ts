import { toStudyDate } from 'src/common/streak/streak.service';
import { SO_CAU_DE, diemDat, laDat } from './module-test';

export const TIEN_TO_CUP = 'cup_check:';

export const SO_NGAY_CUP = 7;

export const SO_CAU_CUP_TOI_THIEU = 8;

const MOT_NGAY_MS = 86_400_000;

export const nhanCup = (phan: string): string => `${TIEN_TO_CUP}${phan}`;

export function phanTuNhanCup(kind: string | null | undefined): string | null {
  return typeof kind === 'string' && kind.startsWith(TIEN_TO_CUP)
    ? kind.slice(TIEN_TO_CUP.length)
    : null;
}

export interface LuotNop {
  score: number;
  total: number;
  submittedAt: Date;
}
export interface LuotCup extends LuotNop {
  issuedAt: Date;
}

export interface LanDat {
  score: number;
  total: number;
  on: string;
}

export interface TrangThaiCup {
  state: 'none' | 'waiting' | 'open' | 'earned' | 'unavailable';
  opens_on: string | null;
  question_count: number;
  pass_mark: number;
  first: LanDat | null;
  second: LanDat | null;
  attempts: number;
}

const soNgay = (d: Date): number => toStudyDate(d).getTime() / MOT_NGAY_MS;
const chuNgay = (n: number): string =>
  new Date(n * MOT_NGAY_MS).toISOString().slice(0, 10);
const lanDat = (l: LuotNop): LanDat => ({
  score: l.score,
  total: l.total,
  on: chuNgay(soNgay(l.submittedAt)),
});

function soCauNgay(ngay: number, lan2: LuotCup[], soBai: number): number {
  const daLo = lan2
    .filter((l) => ngay - soNgay(l.submittedAt) < SO_NGAY_CUP)
    .reduce((s, l) => s + l.total, 0);
  return Math.min(SO_CAU_DE, Math.max(0, soBai - daLo));
}

export function xetCup(
  lan1: LuotNop[],
  lan2: LuotCup[],
  soBai: number,
  bayGio: Date = new Date(),
): TrangThaiCup {
  const theoGio = (a: LuotNop, b: LuotNop) =>
    a.submittedAt.getTime() - b.submittedAt.getTime();
  const dau = lan1.filter((l) => laDat(l.score, l.total)).sort(theoGio)[0];
  const sau = [...lan2].sort(theoGio);

  const chung = {
    opens_on: null,
    first: dau ? lanDat(dau) : null,
    second: null,
    attempts: sau.length,
  };
  const de = (n: number) => ({ question_count: n, pass_mark: diemDat(n) });

  if (dau) {
    const mo = soNgay(dau.submittedAt) + SO_NGAY_CUP;
    const cup = sau.find(
      (l, i) =>
        l.total >= SO_CAU_CUP_TOI_THIEU &&
        laDat(l.score, l.total) &&
        soNgay(l.submittedAt) >= mo &&
        (i === 0 || sau[i - 1].submittedAt < l.issuedAt),
    );
    if (cup) {
      return {
        ...chung,
        ...de(cup.total),
        state: 'earned',
        second: lanDat(cup),
      };
    }
  }

  if (soBai < SO_CAU_CUP_TOI_THIEU) {
    return { ...chung, ...de(0), state: 'unavailable' };
  }
  if (!dau) {
    return { ...chung, ...de(Math.min(SO_CAU_DE, soBai)), state: 'none' };
  }

  const homNay = soNgay(bayGio);
  let ngay = Math.max(homNay, soNgay(dau.submittedAt) + SO_NGAY_CUP);
  if (sau.length > 0) {
    ngay = Math.max(ngay, soNgay(sau[sau.length - 1].submittedAt) + 1);
  }
  while (soCauNgay(ngay, sau, soBai) < SO_CAU_CUP_TOI_THIEU) ngay += 1;

  return {
    ...chung,
    ...de(soCauNgay(ngay, sau, soBai)),
    state: ngay <= homNay ? 'open' : 'waiting',
    opens_on: ngay <= homNay ? null : chuNgay(ngay),
  };
}
