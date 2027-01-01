const KHOA_PHIEN = 'pe-da-danh-thuc-may-chu';

export interface PhuThuoc {
  fetch?: typeof fetch;
  luuTru?: Pick<Storage, 'getItem' | 'setItem'>;
  origin: string;
}

export function taoBoDanhThuc(dep: PhuThuoc): () => boolean {
  let daBan = false;
  return () => {
    if (daBan) return false;
    const goi = dep.fetch ?? (typeof fetch === 'function' ? fetch : undefined);
    if (!goi) return false;
    let luu: PhuThuoc['luuTru'];
    try {
      luu = dep.luuTru ?? globalThis.sessionStorage;
    } catch {
      luu = undefined;
    }
    try {
      if (luu?.getItem(KHOA_PHIEN)) {
        daBan = true;
        return false;
      }
      luu?.setItem(KHOA_PHIEN, '1');
    } catch {
    }
    daBan = true;
    try {
      const rao = goi(`${dep.origin.replace(/\/+$/, '')}/health`, {
        mode: 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
        keepalive: true,
      });
      void Promise.resolve(rao).catch(() => {});
    } catch {
    }
    return true;
  };
}
