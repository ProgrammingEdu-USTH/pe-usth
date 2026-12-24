import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { WerkzeugScryptHasher } from 'src/common/security/werkzeug-scrypt-hasher';
import { PrismaService } from 'src/prisma/prisma.service';
import { CachedUserService } from './cached-user.service';
import { MailService } from './mail.service';
import { RefreshTokenService } from './refresh-token.service';

export const RESET_TTL_MS = 30 * 60_000;
export const RESET_COOLDOWN_MS = 2 * 60_000;
export const RESET_INVALID =
  'Liên kết đặt lại không hợp lệ hoặc đã hết hạn. Hãy yêu cầu liên kết mới.';

const EMAIL_GIA = /@(guest|phone|oauth)\.local$/;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly lastSent = new Map<number, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly cachedUsers: CachedUserService,
  ) {}

  async request(rawEmail: string, now = Date.now()): Promise<void> {
    if (!this.mail.enabled) {
      throw new ServiceUnavailableException(
        'Chức năng quên mật khẩu chưa được bật.',
      );
    }
    const email = rawEmail.trim().toLowerCase();
    if (EMAIL_GIA.test(email)) return;
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) return;
    const last = this.lastSent.get(user.id);
    if (last !== undefined && now - last < RESET_COOLDOWN_MS) return;
    this.lastSent.set(user.id, now);

    const token = this.sign(user.id, now + RESET_TTL_MS, user.password);
    const base = this.config.getOrThrow<string>('app.frontendUrl');
    const link = `${base.replace(/\/$/, '')}/reset-password#token=${token}`;
    void this.mail
      .send(
        email,
        'Đặt lại mật khẩu Programming EDU',
        `Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu.\n\nMở liên kết này trong 30 phút để đặt mật khẩu mới:\n${link}\n\nNếu không phải bạn, cứ bỏ qua thư này — mật khẩu không đổi.`,
      )
      .catch((e: unknown) =>
        this.logger.warn(
          `Không gửi được thư đặt lại mật khẩu: ${e instanceof Error ? e.message : 'lỗi'}`,
        ),
      );
  }

  async confirm(token: string, password: string, now = Date.now()) {
    const [idText, expText, sig, ...rest] = token.split('.');
    const userId = Number(idText);
    const exp = Number(expText);
    if (!sig || rest.length || !Number.isInteger(userId) || !(exp > now)) {
      throw new BadRequestException(RESET_INVALID);
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const expected = user?.password
      ? this.sign(userId, exp, user.password)
      : '';
    const a = Buffer.from(token);
    const b = Buffer.from(expected);
    if (!user || a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException(RESET_INVALID);
    }
    const res = await this.prisma.user.updateMany({
      where: { id: userId, password: user.password },
      data: { password: await WerkzeugScryptHasher.encode(password) },
    });
    if (res.count !== 1) throw new BadRequestException(RESET_INVALID);
    this.cachedUsers.invalidate(userId);
    await this.refreshTokens.revokeAllForUser(userId);
  }

  private sign(userId: number, exp: number, passwordHash: string): string {
    const sig = createHmac(
      'sha256',
      this.config.getOrThrow<string>('jwt.accessSecret'),
    )
      .update(`pe:reset-password:v1|${userId}|${exp}|${passwordHash}`)
      .digest('base64url');
    return `${userId}.${exp}.${sig}`;
  }
}
