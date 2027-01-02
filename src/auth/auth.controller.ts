import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, seconds } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { Public } from 'src/common/decorators/public.decorators';
import {
  FacebookCallbackGuard,
  FacebookStartGuard,
  GoogleCallbackGuard,
  GoogleStartGuard,
  type OAuthErrorRequest,
} from 'src/common/guards/jwt-auth/oauth-callback.guard';
import type { User } from 'src/generated/prisma';
import {
  AuthService,
  OAUTH_EMAIL_HAS_PASSWORD,
  OAUTH_EMAIL_UNVERIFIED,
  type TokenPair,
} from './auth.service';
import { OAUTH_STATE_ERROR } from './oauth-state';
import {
  clearRefreshCookie,
  isSessionOnly,
  readRefreshCookie,
  setRefreshCookie,
  setSessionOnlyFlag,
} from './refresh-cookie';
import { RefreshTokenService } from './refresh-token.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LogoutDto, RefreshDto } from './dto/token.dto';

export function oauthReason(message?: string): string {
  if (message === OAUTH_STATE_ERROR) return 'het_han';
  if (message === OAUTH_EMAIL_HAS_PASSWORD) return 'co_mat_khau';
  if (message === OAUTH_EMAIL_UNVERIFIED) return 'chua_xac_minh';
  return 'khac';
}

@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  private moveRefreshToCookie<T extends TokenPair>(
    res: Response,
    result: T,
    sessionOnly = false,
  ): Omit<T, 'refresh' | 'refreshExpiresInMs'> & { refreshExpiresIn: number } {
    const { refresh, refreshExpiresInMs, ...rest } = result;
    setRefreshCookie(res, refresh, sessionOnly ? null : refreshExpiresInMs);
    setSessionOnlyFlag(res, sessionOnly);
    return {
      ...rest,
      refreshExpiresIn: Math.floor(refreshExpiresInMs / 1000),
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 20),
      ttl: seconds(Number(process.env.THROTTLE_LOGIN_TTL_SECONDS ?? 60)),
    },
  })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.moveRefreshToCookie(
      res,
      await this.authService.login(dto),
      dto.remember === false,
    );
  }

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_REGISTER_LIMIT ?? 10),
      ttl: seconds(Number(process.env.THROTTLE_REGISTER_TTL_SECONDS ?? 60)),
    },
  })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.moveRefreshToCookie(res, await this.authService.register(dto));
  }

  @Post('guest')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_GUEST_LIMIT ?? 120),
      ttl: seconds(Number(process.env.THROTTLE_GUEST_TTL_SECONDS ?? 3600)),
    },
  })
  async guest(@Res({ passthrough: true }) res: Response) {
    return this.moveRefreshToCookie(res, await this.authService.guest());
  }

  @Post('upgrade')
  @Public(false)
  @HttpCode(HttpStatus.OK)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_REGISTER_LIMIT ?? 10),
      ttl: seconds(Number(process.env.THROTTLE_REGISTER_TTL_SECONDS ?? 60)),
    },
  })
  async upgrade(
    @CurrentUserId() userId: number,
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.moveRefreshToCookie(
      res,
      await this.authService.upgrade(userId, dto, readRefreshCookie(req)),
    );
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logoutPost(
    @Body() dto: LogoutDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    clearRefreshCookie(res);
    return this.authService.logout(readRefreshCookie(req) ?? dto?.refresh);
  }

  @Get('logout')
  @HttpCode(HttpStatus.OK)
  logoutGet() {
    return { ok: true };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = readRefreshCookie(req) ?? dto.refresh;
    if (!token) throw new UnauthorizedException();
    try {
      return this.moveRefreshToCookie(
        res,
        await this.authService.refresh(token),
        isSessionOnly(req),
      );
    } catch (err) {
      if (err instanceof UnauthorizedException) clearRefreshCookie(res);
      throw err;
    }
  }

  @Get('google')
  @UseGuards(GoogleStartGuard)
  googleAuth(@Res() res: Response): void {
    this.redirectOAuthUnavailable(res, 'oauth_failed');
  }

  @Get('google/callback')
  @UseGuards(GoogleCallbackGuard)
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl =
      this.configService.getOrThrow<string>('app.frontendUrl');

    const user = req.user as User | undefined;
    if (!user) {
      const params = new URLSearchParams({ error: 'oauth_failed' });
      const message = (req as OAuthErrorRequest).oauthError;
      if (message) params.set('message', message);
      params.set('reason', oauthReason(message));
      res.redirect(`${frontendUrl}/auth/callback#${params.toString()}`);
      return;
    }

    const { access } = this.moveRefreshToCookie(
      res,
      await this.authService.issueTokens(user),
    );

    const fragment = new URLSearchParams({ access }).toString();

    res.redirect(`${frontendUrl}/auth/callback#${fragment}`);
  }

  @Get('facebook')
  @UseGuards(FacebookStartGuard)
  facebookAuth(@Res() res: Response): void {
    this.redirectOAuthUnavailable(res, 'facebook_failed');
  }

  private redirectOAuthUnavailable(res: Response, error: string): void {
    const frontendUrl =
      this.configService.getOrThrow<string>('app.frontendUrl');
    const params = new URLSearchParams({ error, reason: 'khac' });
    res.redirect(`${frontendUrl}/login?${params.toString()}`);
  }

  @Get('facebook/callback')
  @UseGuards(FacebookCallbackGuard)
  async facebookCallback(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl =
      this.configService.getOrThrow<string>('app.frontendUrl');

    const user = req.user as User | undefined;
    if (!user) {
      const params = new URLSearchParams({ error: 'facebook_failed' });
      const message = (req as OAuthErrorRequest).oauthError;
      if (message) params.set('message', message);
      params.set('reason', oauthReason(message));
      res.redirect(`${frontendUrl}/login?${params.toString()}`);
      return;
    }

    const { access } = this.moveRefreshToCookie(
      res,
      await this.authService.issueTokens(user),
    );
    const fragment = new URLSearchParams({ access }).toString();

    res.redirect(`${frontendUrl}/auth/callback#${fragment}`);
  }
}
