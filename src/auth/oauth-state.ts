import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { CookieOptions, Request, Response } from 'express';
import { readCookie } from './refresh-cookie';

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export const OAUTH_STATE_ERROR =
  'Yêu cầu đăng nhập mạng xã hội không hợp lệ hoặc đã hết hạn, vui lòng thử lại.';

const COOKIE_PATH = '/auth';

export function oauthStateCookieName(provider: string): string {
  return `pe_oauth_state_${provider}`;
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: COOKIE_PATH,
  };
}

function sign(secret: string, provider: string, payload: string): string {
  return createHmac('sha256', secret)
    .update(`pe:oauth-state:v1|${provider}|${payload}`)
    .digest('base64url');
}

function equalsConstantTime(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function issueOAuthState(
  res: Response,
  provider: string,
  secret: string,
  now: number = Date.now(),
): string {
  const nonce = randomBytes(32).toString('base64url');
  const payload = `${nonce}.${now + OAUTH_STATE_TTL_MS}`;

  res.cookie(oauthStateCookieName(provider), nonce, {
    ...cookieOptions(),
    maxAge: OAUTH_STATE_TTL_MS,
  });

  return `${payload}.${sign(secret, provider, payload)}`;
}

export function verifyOAuthState(
  req: Request,
  res: Response | undefined,
  provider: string,
  secret: string,
  state: unknown,
  now: number = Date.now(),
): boolean {
  const cookieName = oauthStateCookieName(provider);
  const fromCookie = readCookie(req, cookieName);
  if (res) res.clearCookie(cookieName, cookieOptions());

  if (typeof state !== 'string' || !state || !fromCookie) return false;

  const parts = state.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expRaw, sig] = parts;

  if (!equalsConstantTime(sig, sign(secret, provider, `${nonce}.${expRaw}`)))
    return false;

  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp <= now) return false;

  return equalsConstantTime(nonce, fromCookie);
}

type StoreCallback = (err: Error | null, state?: string) => void;
type VerifyStoreCallback = (
  err: Error | null,
  ok: boolean,
  info?: { message: string },
) => void;
type OAuthStateMeta = {
  authorizationURL: string;
  tokenURL: string;
  clientID: string;
};

export type OAuthStateStore = {
  store(req: Request, callback: StoreCallback): void;
  store(req: Request, meta: OAuthStateMeta, callback: StoreCallback): void;

  verify(req: Request, state: string, callback: VerifyStoreCallback): void;
  verify(
    req: Request,
    state: string,
    meta: OAuthStateMeta,
    callback: VerifyStoreCallback,
  ): void;
};

export function createOAuthStateStore(
  provider: string,
  secret: string,
): OAuthStateStore {
  const store = {
    store(req: Request, _meta: OAuthStateMeta, callback: StoreCallback) {
      const res = req.res;
      if (!res) {
        callback(new Error('Không có response để đặt cookie state của OAuth'));
        return;
      }
      callback(null, issueOAuthState(res, provider, secret));
    },

    verify(
      req: Request,
      state: string,
      _meta: OAuthStateMeta,
      callback: VerifyStoreCallback,
    ) {
      if (!verifyOAuthState(req, req.res, provider, secret, state)) {
        callback(null, false, { message: OAUTH_STATE_ERROR });
        return;
      }
      callback(null, true);
    },
  };

  return store as unknown as OAuthStateStore;
}
