export const SU_KIEN_TAI = 'pe:tai-python';
export type TaiPython = { phanTram: number; mb: number };

const RUNTIME = 12_262_932;
const THEM: Record<string, number> = { numpy: 2_960_568, pandas: 4_929_180, matplotlib: 10_306_361, tzdata: 348_521 };

export function byteCanTai(goi: readonly string[]): number {
  const can = new Set(goi);
  if (can.has('pandas') || can.has('matplotlib')) can.add('numpy');
  return [...can].reduce((tong, ten) => tong + (THEM[ten] ?? 0), RUNTIME);
}

export function tienTrinh(daTai: number, goi: readonly string[]): TaiPython {
  const can = byteCanTai(goi);
  return { phanTram: Math.min(99, Math.floor((daTai / can) * 100)), mb: Math.round(6 + (can - RUNTIME) / 1e6) };
}

export function baoTai(tai: TaiPython | null): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SU_KIEN_TAI, { detail: tai }));
}

export function mangYeu(
  mang = (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection,
): boolean {
  return Boolean(mang && (mang.saveData || ['slow-2g', '2g', '3g'].includes(mang.effectiveType ?? '')));
}
