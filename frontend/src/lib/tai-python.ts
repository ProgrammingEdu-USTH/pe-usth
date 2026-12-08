// Phần phía trang của việc tải Python: tiến trình cho lượt Chạy đầu, và khi nào KHÔNG tự tải.
// Không import gì để `node --test` chạy được thẳng.

export const SU_KIEN_TAI = 'pe:tai-python';
export type TaiPython = { phanTram: number; mb: number };

// Byte SAU giải nén (đúng thứ worker đếm) theo public/pyodide/v314.0.7; tai-python.test.mjs đối chiếu với tệp thật.
const RUNTIME = 12_262_932;
const THEM: Record<string, number> = { numpy: 2_960_568, pandas: 4_929_180, matplotlib: 10_306_361, tzdata: 348_521 };

export function byteCanTai(goi: readonly string[]): number {
  const can = new Set(goi);
  if (can.has('pandas') || can.has('matplotlib')) can.add('numpy');
  return [...can].reduce((tong, ten) => tong + (THEM[ten] ?? 0), RUNTIME);
}

export function tienTrinh(daTai: number, goi: readonly string[]): TaiPython {
  const can = byteCanTai(goi);
  // MB đi qua mạng: runtime nén còn ~6 MB, wheel vốn đã nén sẵn.
  return { phanTram: Math.min(99, Math.floor((daTai / can) * 100)), mb: Math.round(6 + (can - RUNTIME) / 1e6) };
}

/** `null` = ẩn thanh (code bắt đầu chạy, hoặc lượt chạy kết thúc). */
export function baoTai(tai: TaiPython | null): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SU_KIEN_TAI, { detail: tai }));
}

/** Tiết kiệm dữ liệu hoặc mạng 2G/3G: đừng TỰ tải cả chục MB. Bấm Chạy thì vẫn tải. Trình duyệt không cho biết thì coi là khoẻ. */
export function mangYeu(
  mang = (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection,
): boolean {
  return Boolean(mang && (mang.saveData || ['slow-2g', '2g', '3g'].includes(mang.effectiveType ?? '')));
}
