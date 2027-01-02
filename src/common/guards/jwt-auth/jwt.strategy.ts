import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CachedUserService } from 'src/auth/cached-user.service';
import { isGuestUser } from 'src/auth/khach';
import { LOAI_NGUOI_DUNG } from 'src/common/security/loai-phien';

export interface JwtPayload {
  sub: number;
  email?: string;
  role?: string;
  loai?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly cachedUsers: CachedUserService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.accessSecret'),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload?.sub) {
      throw new UnauthorizedException();
    }

    if (payload.loai !== LOAI_NGUOI_DUNG) {
      throw new UnauthorizedException(
        'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại',
      );
    }

    const user = await this.cachedUsers.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException(
        'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại',
      );
    }

    if (isGuestUser(user)) {
      throw new UnauthorizedException(
        'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại',
      );
    }

    return { sub: payload.sub, email: user.email, role: user.role };
  }
}
