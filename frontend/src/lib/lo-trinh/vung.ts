export type VungNut = {
  daVung: boolean;
  luot: number;
  tot: { diem: number; tong: number } | null;
  soCau: number;
  coDe: boolean;
  diemDat: number;
};

const soNguyen = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : null);
const banGhi = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : null);

export function docVung(raw: unknown): Record<string, VungNut> | null {
  const x = banGhi(raw);
  if (!x || !Array.isArray(x.units)) return null;
  const ra: Record<string, VungNut> = {};
  for (const item of x.units) {
    const u = banGhi(item);
    const id = typeof u?.unit === 'string' ? u.unit : null;
    const soCau = soNguyen(u?.question_count);
    const diemDat = soNguyen(u?.pass_mark);
    if (!u || !id || soCau === null || diemDat === null) continue;
    const diem = soNguyen(u.best_score), tong = soNguyen(u.best_total);
    ra[id] = {
      daVung: u.mastered === true,
      luot: soNguyen(u.attempts) ?? 0,
      tot: diem !== null && tong !== null ? { diem, tong } : null,
      soCau,
      coDe: u.can_take === true,
      diemDat,
    };
  }
  return ra;
}
