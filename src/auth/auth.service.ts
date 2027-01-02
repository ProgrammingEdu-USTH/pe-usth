import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from 'src/generated/prisma';
import { extractFields } from 'src/common/filters/prisma-exception/prisma-exception.filter';
import { LoginAttemptLimiter } from './login-attempt-limiter';
import { PrismaService } from 'src/prisma/prisma.service';
import { checkPassword } from 'src/common/security/check-password';
import { LOAI_NGUOI_DUNG } from 'src/common/security/loai-phien';
import { WerkzeugScryptHasher } from 'src/common/security/werkzeug-scrypt-hasher';
import { CachedUserService } from './cached-user.service';
import { isGuestUser } from './khach';
import { LoginDto } from './dto/login.dto';
import { PHONE_REGEX, RegisterDto } from './dto/register.dto';
import { RefreshTokenService } from './refresh-token.service';
import { hasSurveyed } from 'src/user/has-surveyed';

const DEFAULT_ROLE = 'Học viên';

function normalizeEmail(email?: string | null): string | undefined {
  const v = email?.trim().toLowerCase();
  return v ? v : undefined;
}

export const guestDisabled = () =>
  new ForbiddenException({
    code: 'GUEST_DISABLED',
    message:
      'Không còn tài khoản khách. Hãy đăng ký hoặc đăng nhập để học đầy đủ; chưa đăng nhập thì chỉ học thử được vài bài đầu.',
  });

const emailTaken = () =>
  new ConflictException(
    'Email đã được sử dụng. Hãy đăng nhập bằng tài khoản đó.',
  );
const phoneTaken = () =>
  new ConflictException(
    'Số điện thoại đã được sử dụng. Hãy đăng nhập bằng tài khoản đó.',
  );

export const OAUTH_EMAIL_HAS_PASSWORD =
  'Email này đã được đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng mật khẩu của bạn.';
export const OAUTH_EMAIL_UNVERIFIED =
  'Email này đã được dùng ở một tài khoản chưa xác minh. Vui lòng liên hệ nhóm phát triển.';

export interface OAuthProfile {
  provider: string;
  providerId: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  avatar?: string;
}

export interface TokenPair {
  access: string;
  refresh: string;
  refreshExpiresInMs: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly cachedUsers: CachedUserService,
  ) {}

  private readonly loginLimiter = new LoginAttemptLimiter();

  async login(dto: LoginDto) {
    const typed = dto.email?.trim();
    const byPhone = typed ? PHONE_REGEX.test(typed) : true;
    const identifier = byPhone
      ? (typed ?? dto.phone?.trim())
      : normalizeEmail(typed);

    const limitKey = identifier ?? '';
    const lockedFor = this.loginLimiter.lockedForSeconds(limitKey);
    if (lockedFor > 0) {
      throw new HttpException(
        `Đăng nhập sai quá nhiều lần, vui lòng thử lại sau ${Math.ceil(lockedFor / 60)} phút`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = !identifier
      ? null
      : byPhone
        ? await this.prisma.user.findFirst({
            where: { phone: identifier },
            orderBy: { id: 'asc' },
          })
        : await this.prisma.user.findUnique({ where: { email: identifier } });

    if (!user || !(await checkPassword(user.password, dto.password))) {
      this.loginLimiter.recordFailure(limitKey);
      throw new UnauthorizedException(
        'Email/số điện thoại hoặc mật khẩu không đúng',
      );
    }
    this.loginLimiter.clear(limitKey);

    const tokens = await this.issueTokens(user);
    return {
      ok: true,
      name: user.name,
      needs_questionnaire: !(await hasSurveyed(this.prisma, user.id)),
      ...tokens,
    };
  }

  async register(dto: RegisterDto) {
    const email = normalizeEmail(dto.email);
    await this.assertFree(email, dto.phone);

    const user = await this.createOr409(async () =>
      this.prisma.user.create({
        data: {
          name: dto.name,
          email: email ?? `${dto.phone}@phone.local`,
          phone: dto.phone ?? null,
          password: await WerkzeugScryptHasher.encode(dto.password),
          role: DEFAULT_ROLE,
        },
      }),
    );

    const tokens = await this.issueTokens(user);
    return {
      ok: true,
      needs_questionnaire: !(await hasSurveyed(this.prisma, user.id)),
      ...tokens,
    };
  }

  async logout(refresh?: string) {
    if (refresh) {
      await this.refreshTokenService.revoke(refresh);
    }
    return { ok: true };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const {
      userId,
      refreshToken: newRefresh,
      refreshExpiresInMs,
    } = await this.refreshTokenService.rotateAndBlacklist(refreshToken);

    const user = await this.cachedUsers.findById(userId);
    if (!user) throw new UnauthorizedException();
    if (isGuestUser(user)) {
      await this.refreshTokenService.revokeAllForUser(userId);
      throw new UnauthorizedException();
    }

    return {
      access: await this.signAccessToken(user),
      refresh: newRefresh,
      refreshExpiresInMs,
    };
  }

  async validateOAuthLogin(profile: OAuthProfile): Promise<User> {
    const linked = await this.prisma.user.findFirst({
      where: {
        oauthProvider: profile.provider,
        oauthProviderId: profile.providerId,
      },
    });
    if (linked) return linked;

    if (profile.email && profile.emailVerified === true) {
      const sameEmail = await this.prisma.user.findFirst({
        where: { email: profile.email, oauthProvider: null },
      });
      if (sameEmail) {
        if (sameEmail.password !== '') {
          throw new UnauthorizedException(OAUTH_EMAIL_HAS_PASSWORD);
        }
        if (!sameEmail.isVerified) {
          throw new UnauthorizedException(OAUTH_EMAIL_UNVERIFIED);
        }
        const updated = await this.prisma.user.update({
          where: { id: sameEmail.id },
          data: {
            oauthProvider: profile.provider,
            oauthProviderId: profile.providerId,
            avatar: sameEmail.avatar ?? profile.avatar ?? null,
          },
        });
        this.cachedUsers.invalidate(updated.id);
        return updated;
      }
    }

    const data = {
      name: profile.name?.trim() || 'Người dùng',
      email:
        profile.email ??
        `${profile.provider}_${profile.providerId}@oauth.local`,
      oauthProvider: profile.provider,
      oauthProviderId: profile.providerId,
      avatar: profile.avatar ?? null,
      isVerified: true,
    };

    return this.prisma.user.create({
      data: { ...data, password: '', role: DEFAULT_ROLE },
    });
  }

  async issueTokens(user: User): Promise<TokenPair> {
    if (isGuestUser(user)) throw guestDisabled();
    const refreshExpiresInMs = this.refreshTokenService.lifetimeMsFor(
      user.email,
    );
    return {
      access: await this.signAccessToken(user),
      refresh: await this.refreshTokenService.issue(
        user.id,
        undefined,
        refreshExpiresInMs,
      ),
      refreshExpiresInMs,
    };
  }

  private async signAccessToken(user: User): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      loai: LOAI_NGUOI_DUNG,
    });
  }

  private async assertFree(email?: string, phone?: string): Promise<void> {
    const or: Prisma.UserWhereInput[] = [];
    if (email) or.push({ email });
    if (phone) or.push({ phone });
    if (!or.length) return;
    const rows = await this.prisma.user.findMany({
      where: { OR: or },
      select: { email: true, phone: true },
    });
    if (email && rows.some((r) => r.email === email)) throw emailTaken();
    if (phone && rows.some((r) => r.phone === phone)) throw phoneTaken();
  }

  private async createOr409<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const fields = extractFields(e);
        if (fields.includes('phone')) throw phoneTaken();
        if (fields.includes('email')) throw emailTaken();
      }
      throw e;
    }
  }
}
