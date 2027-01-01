import { isValidElement, type ReactNode } from 'react';

export function khoangDauDong(nut: ReactNode): number {
  let dem = 0;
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
