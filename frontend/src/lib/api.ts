import { hasStoredSession, PHIEN_TAM } from './course-progress.ts';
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

let refreshing: Promise<string | null> | null = null;

function callRefresh(): Promise<Response> {
  const legacy = ls(LS_LEGACY_REFRESH);
  return fetch(`${origin()}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(legacy ? { refresh: legacy } : {}),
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


function refreshAccess(): Promise<string | null> {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __PE_refreshAccess?: () => Promise<string | null> };
    if (typeof w.__PE_refreshAccess === 'function') return w.__PE_refreshAccess();
  }
  if (refreshing) return refreshing;
  if (!coPhienLuu()) return Promise.resolve(null);
  refreshing = callRefresh()
    .then((r) => (r.status === 401 ? new Promise((ok) => setTimeout(ok, 400)).then(callRefresh) : r))
    .then(async (rr) => {
      if (rr.status === 401 || rr.status === 403) {
        xoaPhien();
        return null;
      }
      if (!rr.ok) return null;
      const d = await rr.json().catch(() => null);
      if (!d?.access) return null;
      try {
        localStorage.setItem(LS_ACCESS, d.access);
        localStorage.removeItem(LS_LEGACY_REFRESH);
      } catch {
      }
      danhDauPhien(d.refreshExpiresIn);
      return d.access as string;
    })
    .catch(() => null);
  refreshing.then(
    () => { refreshing = null; },
    () => { refreshing = null; },
  );
  return refreshing;
}

let guesting: Promise<string | null> | null = null;

function ensureGuest(): Promise<string | null> {
  if (guesting) return guesting;
  guesting = fetch(`${origin()}/auth/guest`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
    .then(async (r) => {
      if (!r.ok) return null;
      const d = await r.json().catch(() => null);
      if (!d?.access) return null;
      try {
        localStorage.setItem(LS_ACCESS, d.access);
      } catch {
      }
      danhDauPhien(d.refreshExpiresIn);
      return d.access as string;
    })
    .catch(() => null)
    .finally(() => {
      guesting = null;
    });
  return guesting;
}

export async function apiFetch(path: string, opts: RequestInit = {}, { taoKhach = true } = {}): Promise<Response> {
  const base = origin();
  const send = (access: string | null) => {
    const headers = new Headers(opts.headers || {});
    if (access && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${access}`);
    return fetch(base + path, { ...opts, headers });
  };

  let res = await send(ls(LS_ACCESS));
  if (res.status === 401) {
    const access = (await refreshAccess()) ?? (!taoKhach || coPhienLuu() ? null : await ensureGuest());
    if (access) res = await send(access);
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
