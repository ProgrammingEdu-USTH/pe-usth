import { createHash, randomBytes, randomUUID } from 'crypto';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import { isGuestUser } from './khach';

function parseDuration(value: string | undefined, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const m = /^(\d+)\s*(ms|s|m|h|d)$/i.exec(value.trim());
  if (!m) return fallbackMs;
  const n = Number(m[1]);
  switch (m[2].toLowerCase()) {
    case 'ms':
      return n;
    case 's':
      return n * 1000;
    case 'm':
      return n * 60_000;
    case 'h':
      return n * 3_600_000;
    case 'd':
      return n * 86_400_000;
    default:
      return fallbackMs;
  }
}

const REUSE_GRACE_MS = 30_000;

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export interface RotatedRefreshToken {
  userId: number;
  refreshToken: string;
  refreshExpiresInMs: number;
}

export const HAU_TO_KHACH = '@guest.local';

@Injectable()
export class RefreshTokenService implements OnModuleInit, OnModuleDestroy {
  readonly lifetimeMs: number;

  readonly guestLifetimeMs: number;

  private readonly logger = new Logger(RefreshTokenService.name);
  private pruneTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.lifetimeMs = parseDuration(
      config.get<string>('jwt.refreshExpires'),
      8 * 3_600_000,
    );
    this.guestLifetimeMs = parseDuration(
      config.get<string>('jwt.guestRefreshExpires'),
      30 * 24 * 3_600_000,
    );
  }

  lifetimeMsFor(email: string | null | undefined): number {
    return email?.toLowerCase().endsWith(HAU_TO_KHACH)
      ? this.guestLifetimeMs
      : this.lifetimeMs;
  }

  async issue(
    userId: number,
    familyId: string = randomUUID(),
    lifetimeMs: number = this.lifetimeMs,
  ): Promise<string> {
    const rawToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + lifetimeMs);

    await this.prisma.authSession.create({
      data: {
        userId,
        token: hashToken(rawToken),
        familyId,
        expiresAt,
      },
    });

    return rawToken;
  }

  async rotateAndBlacklist(oldToken: string): Promise<RotatedRefreshToken> {
    const session = await this.prisma.authSession.findFirst({
      where: { token: hashToken(oldToken) },
      include: {
        user: { select: { email: true, password: true, oauthProvider: true } },
      },
    });

    if (!session) {
      throw new UnauthorizedException();
    }

    if (isGuestUser(session.user)) {
      await this.revokeAllForUser(session.userId);
      throw new UnauthorizedException();
    }

    if (session.revokedAt) {
      const revokedAgoMs = Date.now() - session.revokedAt.getTime();
      if (revokedAgoMs > REUSE_GRACE_MS) {
        await this.revokeFamily(session.id, session.familyId);
        this.logger.warn(
          `Phát hiện dùng lại refresh token đã thu hồi (user ${session.userId}) — đã thu hồi cả chuỗi phiên`,
        );
      }
      throw new UnauthorizedException();
    }

    if (!session.expiresAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException();
    }

    const refreshExpiresInMs = this.lifetimeMsFor(session.user.email);

    const moi = await this.issue(
      session.userId,
      session.familyId ?? randomUUID(),
      refreshExpiresInMs,
    );
    const revoked = await this.prisma.authSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0) {
      await this.prisma.authSession.updateMany({
        where: { token: hashToken(moi), revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException();
    }

    return { userId: session.userId, refreshToken: moi, refreshExpiresInMs };
  }

  async revoke(rawToken: string): Promise<void> {
    const session = await this.prisma.authSession.findFirst({
      where: { token: hashToken(rawToken) },
      select: { id: true, familyId: true },
    });
    if (session) await this.revokeFamily(session.id, session.familyId);
  }

  async revokeAllForUser(userId: number): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async revokeFamily(
    sessionId: number,
    familyId: string | null,
  ): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: familyId
        ? { familyId, revokedAt: null }
        : { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  onModuleInit(): void {
    this.pruneTimer = setInterval(() => {
      this.pruneExpired()
        .then(
          (n) => n > 0 && this.logger.log(`Đã dọn ${n} phiên refresh hết hạn`),
        )
        .catch((e) => this.logger.warn(`Dọn phiên refresh thất bại: ${e}`));
    }, 3_600_000);
    this.pruneTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.pruneTimer) clearInterval(this.pruneTimer);
  }

  async pruneExpired(): Promise<number> {
    const cutoff = new Date(Date.now() - 86_400_000);
    const res = await this.prisma.authSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: cutoff } }, { revokedAt: { lt: cutoff } }],
      },
    });
    return res.count;
  }
}
