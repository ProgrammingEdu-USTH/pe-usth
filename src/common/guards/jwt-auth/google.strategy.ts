import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';
import { AuthService, OAuthProfile } from 'src/auth/auth.service';
import { createOAuthStateStore } from 'src/auth/oauth-state';
import { readRefreshCookie } from 'src/auth/refresh-cookie';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      clientID: configService.getOrThrow<string>('oauth.google.clientId'),
      clientSecret: configService.getOrThrow<string>(
        'oauth.google.clientSecret',
      ),
      callbackURL: configService.getOrThrow<string>('oauth.google.callbackUrl'),
      scope: ['openid', 'email', 'profile'],
      passReqToCallback: true,
      store: createOAuthStateStore(
        'google',
        configService.getOrThrow<string>('jwt.accessSecret'),
      ),
    });
  }

  async validate(
    req: Request,
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      const primary = profile.emails?.[0];

      const emailVerified =
        (primary as { verified?: boolean | string } | undefined)?.verified ===
          true ||
        (primary as { verified?: boolean | string } | undefined)?.verified ===
          'true' ||
        (profile._json as { email_verified?: boolean } | undefined)
          ?.email_verified === true;

      const mapped: OAuthProfile = {
        provider: 'google',
        providerId: profile.id,
        email: emailVerified ? primary?.value?.trim().toLowerCase() : undefined,
        emailVerified,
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
