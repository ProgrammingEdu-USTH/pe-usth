import { ExecutionContext, Injectable, Type } from '@nestjs/common';
import { AuthGuard, IAuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

export type OAuthErrorRequest = Request & { oauthError?: string };

function messageOf(info: unknown): string | undefined {
  if (typeof info === 'string') return info || undefined;
  if (info && typeof info === 'object') {
    const message = (info as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return undefined;
}

function createOAuthCallbackGuard(provider: string): Type<IAuthGuard> {
  @Injectable()
  class OAuthCallbackGuard extends AuthGuard(provider) {
    override async canActivate(context: ExecutionContext): Promise<boolean> {
      try {
        return (await super.canActivate(context)) as boolean;
      } catch (err) {
        if (
          !(err instanceof Error) ||
          !err.message.startsWith('Unknown authentication strategy')
        ) {
          throw err;
        }
        const req = context.switchToHttp().getRequest<OAuthErrorRequest>();
        req.oauthError = 'Cách đăng nhập này chưa được bật trên máy chủ.';
        return true;
      }
    }

    handleRequest<TUser = unknown>(
      err: unknown,
      user: unknown,
      info: unknown,
      context: ExecutionContext,
    ): TUser {
      const message =
        err instanceof Error ? err.message : user ? undefined : messageOf(info);
      if (message) {
        const req = context.switchToHttp().getRequest<OAuthErrorRequest>();
        req.oauthError = message;
      }
      return (user || undefined) as TUser;
    }
  }
  return OAuthCallbackGuard;
}

export class GoogleCallbackGuard extends createOAuthCallbackGuard('google') {}
export class FacebookCallbackGuard extends createOAuthCallbackGuard(
  'facebook',
) {}

export class GoogleStartGuard extends createOAuthCallbackGuard('google') {}
export class FacebookStartGuard extends createOAuthCallbackGuard('facebook') {}
