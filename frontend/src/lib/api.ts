import { hasStoredSession, PHIEN_TAM } from './course-progress.ts';
import { vaiTroTuToken } from './phien-token.ts';
import { KHOA_CHUP } from './ho-so/kieu.ts';

const LS_ACCESS = 'pe_access';
const LS_LEGACY_REFRESH = 'pe_refresh';

function origin(): string {
  const w = window as unknown as { __PE_API_ORIGIN?: string };
  return w.__PE_API_ORIGIN || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
}

export { origin as apiOrigin };

function ls(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function coPhienLuu(): boolean {
  return hasStoredSession({
    access: ls(LS_ACCESS),
    legacyRefresh: ls(LS_LEGACY_REFRESH),
    cookie: typeof document === 'undefined' ? null : document.cookie,
  });
}

export function lanLuot<T>(viec: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? (locks.request('pe-phien', viec) as Promise<T>) : viec();
}

export const hanGiuKhoa = (): AbortSignal | undefined => AbortSignal.timeout?.(30_000);

const MOC_DANG_XUAT = 'pe_dang_xuat';
export function ghiMocDangXuat(): void {
  try {
    localStorage.setItem(MOC_DANG_XUAT, `${Date.now()}.${Math.random()}`);
  } catch {
  }
}

function chuPhien(access: string | null): string | null {
  try {
    const payload = access?.split('.')[1];
    if (!payload) return null;
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return sub == null ? null : String(sub);
  } catch {
    return null;
  }
}

function khacNguoi(a: string | null, b: string | null): boolean {
  const x = chuPhien(a);
  const y = chuPhien(b);
  return x !== null && y !== null && x !== y;
}

export function laDoiNguoi(e: { key: string | null; oldValue: string | null; newValue: string | null }): boolean {
  if (e.key !== LS_ACCESS) return false;
  const cu = chuPhien(e.oldValue);
  return cu !== null && cu !== chuPhien(e.newValue);
}

if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', (e: StorageEvent) => {
    if (laDoiNguoi(e)) window.location.reload();
  });
}

let refreshing: Promise<string | null> | null = null;

function callRefresh(): Promise<Response> {
  const legacy = ls(LS_LEGACY_REFRESH);
  return fetch(`${origin()}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(legacy ? { refresh: legacy } : {}),
    signal: hanGiuKhoa(),
  });
}
export const HAN_DU_PHONG_GIAY = 8 * 3600;

export function danhDauPhien(giay?: unknown): void {
  const n = typeof giay === 'number' && Number.isFinite(giay) && giay > 0
    ? Math.floor(giay)
    : HAN_DU_PHONG_GIAY;
  try {
    const han = ls(PHIEN_TAM) === '1' ? '' : ` max-age=${n};`;
    document.cookie = `pe_has_session=1; path=/;${han} SameSite=Lax`;
  } catch {
  }
}

export function datPhienTam(tam: boolean): void {
  try {
    if (tam) localStorage.setItem(PHIEN_TAM, '1');
    else localStorage.removeItem(PHIEN_TAM);
    document.cookie = tam
      ? `${PHIEN_TAM}=1; path=/; SameSite=Lax`
      : `${PHIEN_TAM}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
  }
}

export function luuPhienMoi(d: unknown): boolean {
  const access = (d as { access?: unknown } | null)?.access;
  if (typeof access !== 'string' || !access) return false;
  try {
    localStorage.removeItem(KHOA_CHUP);
    localStorage.setItem(LS_ACCESS, access);
  } catch {
  }
  danhDauPhien((d as { refreshExpiresIn?: unknown }).refreshExpiresIn);
  return true;
}

export function xoaPhien(): void {
  try {
    localStorage.removeItem(LS_ACCESS);
    localStorage.removeItem(LS_LEGACY_REFRESH);
    localStorage.removeItem(KHOA_CHUP);
  } catch {
  }
  datPhienTam(false);
  try {
    document.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax';
  } catch {
  }
}

export function accessDangLuu(): string | null {
  return ls(LS_ACCESS);
}

export function boPhienKhachCu(): void {
  const access = ls(LS_ACCESS);
  if (access && vaiTroTuToken(access) === 'khach') xoaPhien();
}
if (typeof window !== 'undefined') boPhienKhachCu();

function refreshAccess(): Promise<string | null> {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __PE_refreshAccess?: () => Promise<string | null> };
    if (typeof w.__PE_refreshAccess === 'function') return w.__PE_refreshAccess();
  }
  if (refreshing) return refreshing;
  if (!coPhienLuu()) return Promise.resolve(null);
  const truoc = ls(LS_ACCESS);
  refreshing = lanLuot(async () => {
    if (ls(LS_ACCESS) !== truoc) return ls(LS_ACCESS);
    let rr = await callRefresh();
    if (rr.status === 401) {
      await new Promise((ok) => setTimeout(ok, 400));
      rr = await callRefresh();
    }
    const d = rr.ok ? await rr.json().catch(() => null) : null;
    if (ls(LS_ACCESS) !== truoc || !coPhienLuu()) return ls(LS_ACCESS);
    if (rr.status === 401 || rr.status === 403) {
      xoaPhien();
      return null;
    }
    if (!d?.access) return null;
    try {
      localStorage.setItem(LS_ACCESS, d.access);
      localStorage.removeItem(LS_LEGACY_REFRESH);
    } catch {
    }
    danhDauPhien(d.refreshExpiresIn);
    return d.access as string;
  }).catch(() => null);
  refreshing.then(
    () => { refreshing = null; },
    () => { refreshing = null; },
  );
  return refreshing;
}

export async function apiFetch(path: string, opts: RequestInit = {}): Promise<Response> {
  const base = origin();
  const send = (access: string | null) => {
    const headers = new Headers(opts.headers || {});
    if (access && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${access}`);
    return fetch(base + path, { ...opts, headers });
  };

  boPhienKhachCu();
  const dung = ls(LS_ACCESS);
  const moc = ls(MOC_DANG_XUAT);
  let res = await send(dung);
  if (res.status === 401) {
    const daDangXuat = () => ls(MOC_DANG_XUAT) !== moc;
    const boLuot = () => daDangXuat() || khacNguoi(dung, ls(LS_ACCESS));
    if (boLuot()) return res;
    const access = await refreshAccess();
    if (boLuot()) return res;
    if (access && !daDangXuat()) res = await send(access);
  }
  return res;
}

export function asList<T = Record<string, unknown>>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const value = (data as Record<string, unknown>)[key];
    if (Array.isArray(value)) return value as T[];
  }
  return [];
}

export function findEnrollment(
  enrolledList: Array<Record<string, unknown>>,
  courseId: string,
): Record<string, unknown> | null {
  return (
    enrolledList.find((e) => e.id === courseId || e.courseId === courseId) ?? null
  );
}
