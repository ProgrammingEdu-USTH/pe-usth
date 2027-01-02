export type TienDoLam = { code: string | null; xong: string[] };

export const TIEN_TO_KHOA = 'pe-du-an:';
export const TRAN_CODE = 20000;

type Kho = Pick<Storage, 'getItem' | 'setItem'>;
type Mo = { id: string; phienBan: number; chang: ReadonlyArray<{ id: string }> };

function khoMay(): Kho | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const khoaLuu = (id: string) => `${TIEN_TO_KHOA}${id}`;

export function docTienDoLam(du: Mo, kho: Kho | null = khoMay()): TienDoLam {
  const trong: TienDoLam = { code: null, xong: [] };
  try {
    const tho: unknown = JSON.parse(kho?.getItem(khoaLuu(du.id)) ?? 'null');
    if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return trong;
    const o = tho as Record<string, unknown>;
    if (o.v !== du.phienBan) return trong;
    const biet = new Set(du.chang.map((c) => c.id));
    const xong = Array.isArray(o.xong) ? [...new Set(o.xong.filter((x): x is string => typeof x === 'string' && biet.has(x)))] : [];
    const code = typeof o.code === 'string' && o.code.length <= TRAN_CODE ? o.code : null;
    return { code, xong };
  } catch {
    return trong;
  }
}

export function ghiTienDoLam(du: Mo, t: TienDoLam, kho: Kho | null = khoMay()): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoaLuu(du.id), JSON.stringify({ v: du.phienBan, code: t.code?.slice(0, TRAN_CODE) ?? null, xong: t.xong }));
    return true;
  } catch {
    return false;
  }
}

export function changTiep(du: Mo, xong: readonly string[]): number {
  const i = du.chang.findIndex((c) => !xong.includes(c.id));
  return i < 0 ? du.chang.length - 1 : i;
}
