import type { CookieOptions, Request, Response } from 'express';

export const REFRESH_COOKIE = 'pe_refresh';
const COOKIE_PATH = '/auth';

type SameSite = 'lax' | 'strict' | 'none';

function sameSite(): SameSite {
  const v = process.env.REFRESH_COOKIE_SAMESITE?.toLowerCase();
  return v === 'strict' || v === 'none' ? v : 'lax';
}

function baseOptions(): CookieOptions {
  const site = sameSite();
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || site === 'none',
    sameSite: site,
    path: COOKIE_PATH,
  };
}

export const SESSION_ONLY_COOKIE = 'pe_phien_tam';

export function setRefreshCookie(
  res: Response,
  token: string,
  maxAgeMs: number | null,
): void {
  const options =
    maxAgeMs === null ? baseOptions() : { ...baseOptions(), maxAge: maxAgeMs };
  res.cookie(REFRESH_COOKIE, token, options);
}

export function setSessionOnlyFlag(res: Response, on: boolean): void {
  if (on) res.cookie(SESSION_ONLY_COOKIE, '1', baseOptions());
  else res.clearCookie(SESSION_ONLY_COOKIE, baseOptions());
}

export function isSessionOnly(req: Request): boolean {
  return readCookie(req, SESSION_ONLY_COOKIE) === '1';
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, baseOptions());
  res.clearCookie(SESSION_ONLY_COOKIE, baseOptions());
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      const value = decodeURIComponent(part.slice(eq + 1).trim());
      return value || undefined;
    }
  }
  return undefined;
}

export function readRefreshCookie(req: Request): string | undefined {
  return readCookie(req, REFRESH_COOKIE);
}
