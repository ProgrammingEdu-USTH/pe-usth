import { isValidElement, type ReactNode } from 'react';

/** Số khoảng trắng đầu dòng. Dòng đã tô màu là một cây nút, nên đi tới chữ đầu tiên rồi mới đếm. */
export function khoangDauDong(nut: ReactNode): number {
  let dem = 0;
  // Trả về true khi đã gặp ký tự khác khoảng trắng.
  const di = (n: ReactNode): boolean => {
    if (typeof n === 'string') {
      const trang = n.length - n.trimStart().length;
      dem += trang;
      return trang < n.length;
    }
    if (typeof n === 'number') return true;
    if (Array.isArray(n)) return n.some(di);
    if (isValidElement<{ children?: ReactNode }>(n)) return di(n.props.children);
    return false;
  };
  di(nut);
  return dem;
}
