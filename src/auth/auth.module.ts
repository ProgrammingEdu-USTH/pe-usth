import { Module, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FacebookStrategy } from 'src/common/guards/jwt-auth/facebook.strategy';
import { GoogleStrategy } from 'src/common/guards/jwt-auth/google.strategy';
import { AccountController } from './account.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CachedUserService } from './cached-user.service';
import { MailService } from './mail.service';
import { PasswordResetService } from './password-reset.service';
import { RefreshTokenService } from './refresh-token.service';

const googleStrategyProvider = {
  provide: GoogleStrategy,
  inject: [ConfigService, AuthService],
  useFactory: (config: ConfigService, authService: AuthService) => {
    const clientId = config.get<string>('oauth.google.clientId');
    const clientSecret = config.get<string>('oauth.google.clientSecret');

    if (!clientId || !clientSecret) {
      new Logger('AuthModule').warn(
        'Thiếu GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET — bỏ qua đăng nhập Google.',
      );
      return null;
    }
    return new GoogleStrategy(config, authService);
  },
};

const facebookStrategyProvider = {
  provide: FacebookStrategy,
  inject: [ConfigService, AuthService],
  useFactory: (config: ConfigService, authService: AuthService) => {
    const clientId = config.get<string>('oauth.facebook.clientId');
    const clientSecret = config.get<string>('oauth.facebook.clientSecret');

    if (!clientId || !clientSecret) {
      new Logger('AuthModule').warn(
        'Thiếu FACEBOOK_CLIENT_ID/FACEBOOK_CLIENT_SECRET — bỏ qua đăng nhập Facebook.',
      );
      return null;
    }
    return new FacebookStrategy(config, authService);
  },
};

@Module({
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    RefreshTokenService,
    CachedUserService,
    MailService,
    PasswordResetService,
    googleStrategyProvider,
    facebookStrategyProvider,
  ],
  exports: [AuthService, RefreshTokenService, CachedUserService],
})
export class AuthModule {}
