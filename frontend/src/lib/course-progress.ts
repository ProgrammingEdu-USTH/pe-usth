import { quenDaHoi } from './da-hoi-dong-y.ts';

export const LS_ACCESS = 'pe_access';
export const LS_LEGACY_REFRESH = 'pe_refresh';

export function hasStoredSession(input: {
  access?: string | null;
  legacyRefresh?: string | null;
  cookie?: string | null;
}): boolean {
  const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  if (nonEmpty(input.access) || nonEmpty(input.legacyRefresh)) return true;
  return typeof input.cookie === 'string' && input.cookie.includes('pe_has_session=1');
}

export const PHIEN_TAM = 'pe_tam';

export function donPhienTam(
  kho: Pick<Storage, 'getItem' | 'removeItem'>,
  doc: { cookie: string },
): boolean {
  if (kho.getItem(PHIEN_TAM) !== '1') return false;
  if (doc.cookie.split(';').some((c) => c.trim() === `${PHIEN_TAM}=1`)) return false;
  for (const k of [LS_ACCESS, LS_LEGACY_REFRESH, PHIEN_TAM]) kho.removeItem(k);
  quenDaHoi(doc);
  doc.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax';
  return true;
}

try {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    donPhienTam(window.localStorage, document);
  }
} catch {
}

export function completedLessonSet(raw: unknown, total: number): Set<number> {
  const out = new Set<number>();
  if (!Array.isArray(raw) || !Number.isInteger(total) || total <= 0) return out;
  for (const item of raw) {
    const n = typeof item === 'number' ? item : Number(item);
    if (Number.isInteger(n) && n >= 1 && n <= total) out.add(n);
  }
  return out;
}
