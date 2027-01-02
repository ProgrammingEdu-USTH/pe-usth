import { subHienTai } from './auth-session.ts';

export type KhoHoc = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const boNho = new Map<string, string>();

export const hauTo = (sub: string): string => `:u${sub}`;

const DA_TACH = /:u\d+$/;

function localStorageAnToan(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function khoaThat(khoa: string): string | null {
  const sub = subHienTai();
  return sub === null ? null : `${khoa}${hauTo(sub)}`;
}

export const khoHoc: KhoHoc = {
  getItem(khoa) {
    const that = khoaThat(khoa);
    if (that === null) return boNho.get(khoa) ?? null;
    return localStorageAnToan()?.getItem(that) ?? null;
  },
  setItem(khoa, giaTri) {
    const that = khoaThat(khoa);
    if (that === null) {
      boNho.set(khoa, String(giaTri));
      return;
    }
    const ls = localStorageAnToan();
    if (!ls) throw new Error('Không có localStorage');
    ls.setItem(that, giaTri);
  },
  removeItem(khoa) {
    const that = khoaThat(khoa);
    if (that === null) {
      boNho.delete(khoa);
      return;
    }
    localStorageAnToan()?.removeItem(that);
  },
};

const NGAN_KHACH = /^pe-(ho-so-v1|hoi-nhanh-v1|lo-trinh:cua-ban|dau-truong-v1|khao-sat-vua-lam|du-an:.+)$/;

const oBoNho = (khoa: string): boolean => !DA_TACH.test(khoa) && (subHienTai() === null || NGAN_KHACH.test(khoa));

export const khoHoSo: KhoHoc & Pick<Storage, 'key' | 'length'> = {
  get length() {
    return subHienTai() === null ? boNho.size : (localStorageAnToan()?.length ?? 0);
  },
  key(i) {
    return subHienTai() === null ? ([...boNho.keys()][i] ?? null) : (localStorageAnToan()?.key(i) ?? null);
  },
  getItem(khoa) {
    return oBoNho(khoa) ? (boNho.get(khoa) ?? null) : (localStorageAnToan()?.getItem(khoa) ?? null);
  },
  setItem(khoa, giaTri) {
    if (oBoNho(khoa)) {
      boNho.set(khoa, String(giaTri));
      return;
    }
    const ls = localStorageAnToan();
    if (!ls) throw new Error('Không có localStorage');
    ls.setItem(khoa, giaTri);
  },
  removeItem(khoa) {
    if (oBoNho(khoa)) boNho.delete(khoa);
    else localStorageAnToan()?.removeItem(khoa);
  },
};

export function lietKeKhoa(tienTo: string): string[] {
  const sub = subHienTai();
  if (sub === null) return [...boNho.keys()].filter((k) => k.startsWith(tienTo));
  const ls = localStorageAnToan();
  if (!ls) return [];
  const duoi = hauTo(sub);
  const ra: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith(tienTo) && k.endsWith(duoi)) ra.push(k.slice(0, -duoi.length));
  }
  return ra;
}

export function xoaBoNhoKhach(): void {
  boNho.clear();
}

export const KHOA_CU_CHINH_XAC: readonly string[] = [
  'pe_ide_code',
  'pe-laptop-proj-v1',
  'pe-lo-trinh:backend',
  'pe_goc_hoc_ten',
  'pe-ho-so-v1',
  'pe-hoi-nhanh-v1',
  'pe-lo-trinh:cua-ban',
  'pe-dau-truong-v1',
];

export const KHOA_CU_TIEN_TO: readonly string[] = [
  'pe-on-gian-cach-v1:',
  'pe-du-an:',
  'pe-studio-lesson-v1:-1:',
  'pe-doc-done:',
  'pe-review-quiz-v1:',
];

export function khoaCuConDu(): string[] {
  const ls = localStorageAnToan();
  if (!ls) return [];
  const ra: string[] = [];
  try {
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!k || DA_TACH.test(k)) continue;
      if (KHOA_CU_CHINH_XAC.includes(k) || KHOA_CU_TIEN_TO.some((t) => k.startsWith(t))) ra.push(k);
    }
  } catch {
  }
  return ra;
}

export type KetQuaNhan = { chuyen: number; giuCaHai: number };

export function nhanKhoaCu(sub: string): KetQuaNhan {
  const ls = localStorageAnToan();
  const kq: KetQuaNhan = { chuyen: 0, giuCaHai: 0 };
  if (!ls) return kq;
  for (const k of khoaCuConDu()) {
    const dich = `${k}${hauTo(sub)}`;
    try {
      const giaTri = ls.getItem(k);
      if (giaTri === null) continue;
      if (ls.getItem(dich) !== null) {
        kq.giuCaHai++;
        continue;
      }
      ls.setItem(dich, giaTri);
      ls.removeItem(k);
      kq.chuyen++;
    } catch {
      kq.giuCaHai++;
    }
  }
  return kq;
}

export const KHOA_BO_QUA_HOI = 'pe-kho-cu-bo-qua';
