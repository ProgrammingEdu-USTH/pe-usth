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
import { AuthGuard } from '@nestjs/passport';
import { Throttle, seconds } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from 'src/common/decorators/public.decorators';
import {
  FacebookCallbackGuard,
  GoogleCallbackGuard,
  type OAuthErrorRequest,
} from 'src/common/guards/jwt-auth/oauth-callback.guard';
import type { User } from 'src/generated/prisma';
import {
  AuthService,
  guestDisabled,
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

/** Mã lý do đăng nhập mạng xã hội thất bại — frontend giữ câu chữ cho từng mã. */
export function oauthReason(message?: string): string {
  if (message === OAUTH_STATE_ERROR) return 'het_han';
  if (message === OAUTH_EMAIL_HAS_PASSWORD) return 'co_mat_khau';
  if (message === OAUTH_EMAIL_UNVERIFIED) return 'chua_xac_minh';
  return 'khac';
}

// Toàn bộ route auth phải @Public(): JwtAuthGuard là APP_GUARD toàn cục, không
// loại trừ thì không ai đăng nhập được (chicken-and-egg).
@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  /**
   * Chuyển refresh token từ body sang cookie httpOnly; body chỉ còn access.
   *
   * `refreshExpiresIn` (giây) đi kèm vì frontend cần biết phiên sống bao lâu
   * mà KHÔNG đọc được cookie httpOnly. Trước đây nó tự đoán 8 giờ, ghi cứng
   * `max-age=28800` ở bốn chỗ — trong khi production đặt
   * `JWT_REFRESH_EXPIRES=24h` và đo được `Set-Cookie: … Max-Age=86400`. Lệch
   * 3 lần: từ giờ thứ 8 tới giờ thứ 24, cookie mốc `pe_has_session` đã hết
   * trong khi phiên còn nguyên, nên trang công khai hiện "chưa đăng nhập" và
   * badge "Tiếp tục ở bài X" biến mất dù tiến độ vẫn còn.
   *
   * Nói ra con số THẬT là cách duy nhất hết lệch: đổi `JWT_REFRESH_EXPIRES` thì
   * client đi theo, không phải sửa thêm chỗ nào.
   */
  private moveRefreshToCookie<T extends TokenPair>(
    res: Response,
    result: T,
    sessionOnly = false,
  ): Omit<T, 'refresh' | 'refreshExpiresInMs'> & { refreshExpiresIn: number } {
    const { refresh, refreshExpiresInMs, ...rest } = result;
    // CẢ HAI lấy từ `refreshExpiresInMs` của chính lần cấp này, không từ một
    // hằng toàn cục: hạn nay khác nhau giữa khách (30 ngày) và tài khoản thật
    // (8 giờ). Đọc hằng ở đây là tái tạo đúng lỗi lệch 8h/24h đã sửa 25/10,
    // chỉ khác là lần này lệch theo LOẠI TÀI KHOẢN nên còn khó thấy hơn.
    setRefreshCookie(res, refresh, sessionOnly ? null : refreshExpiresInMs);
    setSessionOnlyFlag(res, sessionOnly);
    return {
      ...rest,
      refreshExpiresIn: Math.floor(refreshExpiresInMs / 1000),
    };
  }

  // Throttle override: đè tier 'ip_hour' RIÊNG cho route này.
  // CustomThrottlerGuard sinh key theo `${controller}.${route}:${ip}:${name}` nên
  // quota này không dùng chung với các route khác.
  // Ngưỡng đọc từ env (mặc định giữ nguyên 20 req/60s) — @Throttle là decorator
  // nên giá trị phải tính được lúc nạp class, đọc trực tiếp process.env.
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

  // TÀI KHOẢN KHÁCH ĐÃ BỎ (21/12/2026, quyết định sản phẩm): ai chưa đăng nhập tài khoản thật đều là khách, và
  // khách không được lưu gì vào DB hay cache — nên không còn hàng `users` nào để tạo. Route GIỮ LẠI chứ không xoá:
  // frontend/bản cũ còn trong tay người học vẫn gọi nó, và một 404 trơ trọi không nói được vì sao. 403 có mã
  // `GUEST_DISABLED` là câu trả lời; frontend rẽ sang học thử (GET /api/hoc-thu/...) hoặc đăng ký (/auth/register).
  // Công khai, không throttle riêng: không ghi gì, không tốn gì, quota chung của gateway là đủ.
  @Post('guest')
  @HttpCode(HttpStatus.OK)
  guest(): never {
    throw guestDisabled();
  }

  // /auth/upgrade (nâng khách → tài khoản thật giữ tiến độ) đã bỏ cùng lúc: không còn khách có tiến độ để giữ.
  // Cũng công khai: khách cũ không còn token hợp lệ, nên đòi JWT ở đây chỉ cho họ 401 thay vì câu trả lời đúng.
  @Post('upgrade')
  @HttpCode(HttpStatus.OK)
  upgrade(): never {
    throw guestDisabled();
  }

  // Spec yêu cầu hỗ trợ CẢ GET và POST /auth/logout.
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

  // GET KHÔNG nhận refresh token qua query string: token trong URL lọt vào
  // access log, browser history và header Referer. Muốn thu hồi token phải
  // dùng POST với body {refresh}; GET chỉ còn trả ok để không phá client cũ.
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
      // Cookie chết (hết hạn/đã thu hồi) -> xoá để trình duyệt khỏi gửi lại.
      if (err instanceof UnauthorizedException) clearRefreshCookie(res);
      throw err;
    }
  }

  // ---------- Task 59 ----------
  // Không có thân hàm: AuthGuard('google') tự redirect sang trang consent của Google.
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleAuth(): void {
    /* passport lo phần redirect */
  }

  // ---------- Task 60 ----------
  // GoogleCallbackGuard (không phải AuthGuard('google') trần): lỗi từ
  // strategy/service không được ném thành trang JSON 401 mà lưu vào
  // req.oauthError để redirect về frontend kèm thông báo.
  @Get('google/callback')
  @UseGuards(GoogleCallbackGuard)
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl =
      this.configService.getOrThrow<string>('app.frontendUrl');

    // GoogleStrategy.validate() đã gán user (qua done(null, user)).
    const user = req.user as User | undefined;
    if (!user) {
      const params = new URLSearchParams({ error: 'oauth_failed' });
      const message = (req as OAuthErrorRequest).oauthError;
      if (message) params.set('message', message);
      // Frontend hiện câu theo MÃ `reason`, không hiện `message` lấy từ URL (ai cũng dựng được link mang chữ tuỳ ý).
      params.set('reason', oauthReason(message));
      res.redirect(`${frontendUrl}/auth/callback#${params.toString()}`);
      return;
    }

    const { access } = this.moveRefreshToCookie(
      res,
      await this.authService.issueTokens(user),
    );

    // Sheet 3: PHẢI dùng fragment (#), KHÔNG dùng query string (?).
    // Fragment không được trình duyệt gửi lên server, không lọt vào access log
    // hay header Referer của các request sau -> tránh rò rỉ JWT. Chỉ access
    // token đi qua fragment; refresh token đã nằm trong cookie httpOnly.
    const fragment = new URLSearchParams({ access }).toString();

    res.redirect(`${frontendUrl}/auth/callback#${fragment}`);
  }

  // ---------- Task 61-62: Facebook OAuth ----------
  @Get('facebook')
  @UseGuards(AuthGuard('facebook'))
  facebookAuth(): void {
    /* passport lo phần redirect sang trang consent của Facebook */
  }

  // Spec sheet 1 (API #7): giống Google nhưng KHÁC target redirect khi thất bại
  // — dùng mã lỗi riêng facebook_oauth_failed để FE phân biệt provider.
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
