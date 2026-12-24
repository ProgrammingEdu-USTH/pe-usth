import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Profile, Strategy } from 'passport-facebook';
import { AuthService, OAuthProfile } from 'src/auth/auth.service';
import { createOAuthStateStore } from 'src/auth/oauth-state';
import { readRefreshCookie } from 'src/auth/refresh-cookie';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      clientID: configService.getOrThrow<string>('oauth.facebook.clientId'),
      clientSecret: configService.getOrThrow<string>(
        'oauth.facebook.clientSecret',
      ),
      callbackURL: configService.getOrThrow<string>(
        'oauth.facebook.callbackUrl',
      ),
      profileFields: ['id', 'displayName', 'emails', 'photos'],
      scope: ['email'],
      passReqToCallback: true,
      store: createOAuthStateStore(
        'facebook',
        configService.getOrThrow<string>('jwt.accessSecret'),
      ),
    });
  }

  async validate(
    req: Request,
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: (err: Error | null, user?: unknown) => void,
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value?.trim().toLowerCase();

      const mapped: OAuthProfile = {
        provider: 'facebook',
        providerId: profile.id,
        email: email || undefined,
        emailVerified: Boolean(email),
        name: profile.displayName,
        avatar: profile.photos?.[0]?.value,
      };

      const user = await this.authService.validateOAuthLogin(
        mapped,
        await this.authService.guestIdFromRefresh(readRefreshCookie(req)),
      );
      done(null, user);
    } catch (err) {
      done(err as Error, undefined);
    }
  }
}
