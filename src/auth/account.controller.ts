import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, seconds } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public.decorators';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';
import { MailService } from './mail.service';
import { PasswordResetService } from './password-reset.service';

/**
 * Route tài khoản MỚI — nằm dưới `/api/auth/*` (gateway chỉ để ở gốc các path auth kế thừa từ Django).
 * `providers` nói cho trang đăng nhập biết nút nào bật được, để không bao giờ có nút chết.
 */
@Controller('auth')
@Public()
export class AccountController {
  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Get('providers')
  providers() {
    return {
      ok: true,
      google: this.oauthReady('google'),
      facebook: this.oauthReady('facebook'),
      ghiNho: true,
      quenMatKhau: this.mail.enabled,
    };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ ip_hour: { limit: 5, ttl: seconds(3600) } })
  async forgot(@Body() dto: ForgotPasswordDto) {
    await this.passwordReset.request(dto.email);
    return {
      ok: true,
      message:
        'Nếu email này có tài khoản, liên kết đặt lại mật khẩu đã được gửi. Xem cả hộp thư rác.',
    };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ ip_hour: { limit: 10, ttl: seconds(3600) } })
  async reset(@Body() dto: ResetPasswordDto) {
    await this.passwordReset.confirm(dto.token, dto.password);
    return { ok: true };
  }

  /** Đủ khoá VÀ (ở production) địa chỉ callback không còn là localhost mặc định. */
  private oauthReady(provider: 'google' | 'facebook'): boolean {
    const c = (k: string) => this.config.get<string>(`oauth.${provider}.${k}`);
    if (!c('clientId') || !c('clientSecret')) return false;
    return !(
      process.env.NODE_ENV === 'production' &&
      (c('callbackUrl') ?? '').includes('localhost')
    );
  }
}
