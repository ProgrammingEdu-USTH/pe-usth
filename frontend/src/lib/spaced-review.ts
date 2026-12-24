export type CauOn = {
  maBai: string;
  lessonNo: number;
  key: string;
  question: string;
  options: { text: string; detail?: string; correct?: boolean }[];
  luc: number;
  lan?: number;
  han?: number;
};

export type CauOnMoi = Omit<CauOn, 'luc'> & { luc?: number };

export const TIEN_TO_ON = 'pe-on-gian-cach-v1';

export function khoaOn(courseId: string): string {
  return `${TIEN_TO_ON}:${courseId}`;
}

export const HAN_CHO_MS = 30 * 60 * 1000;

export const BAC_GIAN_CACH_MS = [HAN_CHO_MS, 24 * 60 * 60 * 1000, 3 * 24 * 60 * 60 * 1000] as const;
export const TRAN_LAN_ON = BAC_GIAN_CACH_MS.length;

export const TRAN_HANG_CHO = 40;

type Kho = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function khoCucBo(): Kho | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function docHangCho(courseId: string, kho: Kho | null = khoCucBo()): CauOn[] {
  try {
    const raw = kho?.getItem(khoaOn(courseId));
    if (!raw) return [];
    const ds: unknown = JSON.parse(raw);
    if (!Array.isArray(ds)) return [];
    return ds.filter(
      (x): x is CauOn =>
        Boolean(x) &&
        typeof (x as CauOn).question === 'string' &&
        Array.isArray((x as CauOn).options) &&
        typeof (x as CauOn).key === 'string',
    );
  } catch {
    return [];
  }
}

function ghi(courseId: string, ds: CauOn[], kho: Kho | null): void {
  try {
    kho?.setItem(khoaOn(courseId), JSON.stringify(ds));
  } catch {
  }
}

export function themCauSai(
  courseId: string,
  cau: CauOnMoi,
  kho: Kho | null = khoCucBo(),
  bayGio: number = Date.now(),
): void {
  const ds = docHangCho(courseId, kho);
  if (ds.some((x) => x.key === cau.key)) return;
  ds.push({ ...cau, luc: cau.luc ?? bayGio });
  ghi(courseId, ds.slice(Math.max(0, ds.length - TRAN_HANG_CHO)), kho);
}

export function layCauOn(
  courseId: string,
  lessonNo: number,
  bayGio: number = Date.now(),
  kho: Kho | null = khoCucBo(),
): CauOn | null {
  const duocHoi = docHangCho(courseId, kho)
    .filter((x) => x.lessonNo !== lessonNo && bayGio - x.luc >= (x.han ?? HAN_CHO_MS))
    .sort((a, b) => a.luc - b.luc);
  return duocHoi[0] ?? null;
}

export function datLaiCauOn(
  courseId: string,
  key: string,
  kho: Kho | null = khoCucBo(),
  bayGio: number = Date.now(),
): void {
  const ds = docHangCho(courseId, kho);
  const x = ds.find((y) => y.key === key);
  if (!x) return;
  const lan = (x.lan ?? 0) + 1;
  if (lan >= TRAN_LAN_ON) {
    ghi(courseId, ds.filter((y) => y.key !== key), kho);
    return;
  }
  x.lan = lan;
  x.luc = bayGio;
  x.han = BAC_GIAN_CACH_MS[lan];
  ghi(courseId, ds, kho);
}

export function xoaCauOn(
  courseId: string,
  key: string,
  kho: Kho | null = khoCucBo(),
): void {
  ghi(courseId, docHangCho(courseId, kho).filter((x) => x.key !== key), kho);
}
