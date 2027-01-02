export type MepKhuat = 'trai' | 'phai' | 'hai' | undefined;

export function mepKhuat(khung: { scrollLeft: number; clientWidth: number; scrollWidth: number }): MepKhuat {
  const trai = khung.scrollLeft > 4;
  const phai = khung.scrollLeft + khung.clientWidth < khung.scrollWidth - 4;
  return trai && phai ? 'hai' : trai ? 'trai' : phai ? 'phai' : undefined;
}
