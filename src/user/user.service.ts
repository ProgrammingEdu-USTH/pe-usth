import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { checkPassword } from 'src/common/security/check-password';
import { WerkzeugScryptHasher } from 'src/common/security/werkzeug-scrypt-hasher';
import { CachedUserService } from 'src/auth/cached-user.service';
import { ChangePasswordDto, SurveyDto, UpdateProfileDto } from './dto/user.dto';
import { hasSurveyed } from './has-surveyed';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cachedUsers: CachedUserService,
  ) {}

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const { password: _password, ...safe } = user;
    const needs = !(await hasSurveyed(this.prisma, userId));
    return { ...safe, needs_questionnaire: needs, first_login: needs };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    if (dto.email !== undefined) {
      dto = { ...dto, email: dto.email?.trim().toLowerCase() };
    }
    if (dto.email || dto.phone) {
      const me = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (me?.email?.endsWith('@guest.local')) {
        throw new ForbiddenException(
          'Tài khoản khách không đổi được email hay số điện thoại. Hãy tạo tài khoản.',
        );
      }
    }
    if (dto.email) {
      const taken = await this.prisma.user.findFirst({
        where: { email: dto.email, id: { not: userId } },
        select: { id: true },
      });
      if (taken) throw new BadRequestException('Email đã được sử dụng');
    }

    if (dto.phone) {
      const taken = await this.prisma.user.findFirst({
        where: { phone: dto.phone, id: { not: userId } },
        select: { id: true },
      });
      if (taken) {
        throw new BadRequestException('Số điện thoại đã được sử dụng');
      }
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.birthday !== undefined) {
      data.birthday = dto.birthday ? new Date(dto.birthday) : null;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
    });
    this.cachedUsers.invalidate(userId);

    const { password: _password, ...safe } = updated;
    return { ok: true, user: safe };
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    if (!(await checkPassword(user.password, dto.current))) {
      throw new UnauthorizedException('Mật khẩu hiện tại không đúng');
    }

    const hashed = await WerkzeugScryptHasher.encode(dto.new);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { password: hashed },
      });
      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    this.cachedUsers.invalidate(userId);

    return {
      ok: true,
      sessions_revoked: true,
    };
  }

  async followUser(followerId: number, followeeId: number) {
    if (followerId === followeeId) {
      throw new BadRequestException('Không thể tự theo dõi chính mình');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: followeeId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Không tìm thấy người dùng');

    const existed = await this.prisma.userFollow.findUnique({
      where: { followerId_followeeId: { followerId, followeeId } },
    });
    if (!existed) {
      await this.prisma.userFollow.create({ data: { followerId, followeeId } });
    }

    return { ok: true };
  }

  async unfollowUser(followerId: number, followeeId: number) {
    await this.prisma.userFollow.deleteMany({
      where: { followerId, followeeId },
    });
    return { ok: true };
  }

  async getFollowing(userId: number) {
    const rows = await this.prisma.userFollow.findMany({
      where: { followerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        followee: {
          select: {
            id: true,
            name: true,
            avatar: true,
            xp: true,
            streak: true,
          },
        },
      },
    });

    return {
      ok: true,
      following: rows.map((r) => ({
        id: r.followee.id,
        name: r.followee.name,
        avatar: r.followee.avatar,
        xp: r.followee.xp,
        streak: r.followee.streak,
        followedAt: r.createdAt,
      })),
    };
  }

  async submitSurvey(userId: number, dto: SurveyDto) {
    const skipped = dto.skipped === true;
    await this.prisma.$transaction(async (tx) => {
      await tx.survey.create({
        data: { userId, dataJson: { ...dto } },
      });
      if (!skipped) {
        await tx.user.update({
          where: { id: userId },
          data: { questionnaireCompleted: true },
        });
      }
    });

    this.cachedUsers.invalidate(userId);
    return { ok: true, skipped };
  }

  async getSurvey(userId: number) {
    const row = await this.prisma.survey.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { dataJson: true, createdAt: true },
    });
    return {
      ok: true,
      survey: row?.dataJson ?? null,
      created_at: row?.createdAt ?? null,
    };
  }
}
