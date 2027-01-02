import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { Prisma, User } from 'src/generated/prisma';
import { extractFields } from 'src/common/filters/prisma-exception/prisma-exception.filter';
import { LoginAttemptLimiter } from './login-attempt-limiter';
import { PrismaService } from 'src/prisma/prisma.service';
import { checkPassword } from 'src/common/security/check-password';
import { WerkzeugScryptHasher } from 'src/common/security/werkzeug-scrypt-hasher';
import { CachedUserService } from './cached-user.service';
import { LoginDto } from './dto/login.dto';
import { PHONE_REGEX, RegisterDto } from './dto/register.dto';
import { RefreshTokenService } from './refresh-token.service';
import { hasSurveyed } from 'src/user/has-surveyed';

const DEFAULT_ROLE = 'Học viên';

function normalizeEmail(email?: string | null): string | undefined {
  const v = email?.trim().toLowerCase();
  return v ? v : undefined;
}

export function isGuestUser(
  u: Pick<User, 'password' | 'email' | 'oauthProvider'>,
): boolean {
  return (
    u.password === '' && u.email.endsWith('@guest.local') && !u.oauthProvider
  );
}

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

  async guest() {
    if ((process.env.GUEST_LOGIN ?? 'on').toLowerCase() === 'off') {
      throw new ForbiddenException('Chế độ khách đã tắt');
    }
    const id = randomUUID();
    const user = await this.prisma.user.create({
      data: {
        name: `Khách ${id.slice(0, 4).toUpperCase()}`,
        email: `guest_${id}@guest.local`,
        password: '',
        role: DEFAULT_ROLE,
        questionnaireCompleted: true,
      },
    });
    const tokens = await this.issueTokens(user);
    return { ok: true, guest: true, needs_questionnaire: false, ...tokens };
  }

  async upgrade(userId: number, dto: RegisterDto, oldRefresh?: string) {
    const guest = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!guest || !isGuestUser(guest)) {
      throw new ForbiddenException('Chỉ tài khoản khách mới nâng cấp được');
    }
    const email = normalizeEmail(dto.email);
    await this.assertFree(email, dto.phone);

    const res = await this.createOr409(async () =>
      this.prisma.user.updateMany({
        where: { id: userId, password: '', email: guest.email },
        data: {
          name: dto.name,
          email: email ?? `${dto.phone}@phone.local`,
          phone: dto.phone ?? null,
          password: await WerkzeugScryptHasher.encode(dto.password),
        },
      }),
    );
    if (res.count === 0) {
      throw new ForbiddenException('Chỉ tài khoản khách mới nâng cấp được');
    }
    this.cachedUsers.invalidate(userId);

    if (oldRefresh) await this.refreshTokenService.revoke(oldRefresh);
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return {
      ok: true,
      upgraded: true,
      needs_questionnaire: !(await hasSurveyed(this.prisma, user.id)),
      ...(await this.issueTokens(user)),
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

    return {
      access: await this.signAccessToken(user),
      refresh: newRefresh,
      refreshExpiresInMs,
    };
  }

  async guestIdFromRefresh(token?: string): Promise<number | undefined> {
    if (!token) return undefined;
    return (await this.refreshTokenService.peekUserId(token)) ?? undefined;
  }

  async validateOAuthLogin(
    profile: OAuthProfile,
    currentUserId?: number,
  ): Promise<User> {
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

    if (currentUserId !== undefined) {
      const guest = await this.prisma.user.findUnique({
        where: { id: currentUserId },
      });
      if (guest && isGuestUser(guest)) {
        const res = await this.createOr409(() =>
          this.prisma.user.updateMany({
            where: {
              id: guest.id,
              password: '',
              email: guest.email,
              oauthProvider: null,
            },
            data,
          }),
        );
        if (res.count === 1) {
          this.cachedUsers.invalidate(guest.id);
          await this.refreshTokenService.revokeAllForUser(guest.id);
          return this.prisma.user.findUniqueOrThrow({
            where: { id: guest.id },
          });
        }
      }
    }

    return this.prisma.user.create({
      data: { ...data, password: '', role: DEFAULT_ROLE },
    });
  }

  async issueTokens(user: User): Promise<TokenPair> {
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
