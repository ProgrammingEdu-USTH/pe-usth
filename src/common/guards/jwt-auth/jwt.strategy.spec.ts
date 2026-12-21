import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from 'src/auth/auth.service';
import { LOAI_NGUOI_DUNG } from 'src/common/security/loai-phien';
import { JwtStrategy } from './jwt.strategy';

// Khoá vai trò độc lập (21/12/2026): chỉ access token mang `loai: "nguoi-dung"` — do AuthService ký cho TÀI KHOẢN THẬT
// — mới qua được cổng. Token cũ của người thật hết hiệu lực trong ≤ 30 phút (frontend tự refresh); token của khách cũ
// bị từ chối hẳn. Hai bên (ký và kiểm) nằm ở hai file, nên ca cuối nối chúng bằng JWT THẬT chứ không bằng mock.

const SECRET = 'k'.repeat(40);

const nguoiThat = {
  id: 9,
  email: 'that@example.com',
  password: 'scrypt:khong-quan-trong',
  oauthProvider: null,
  role: 'Học viên',
};
const khachCu = {
  id: 7,
  email: 'guest_0f0e@guest.local',
  password: '',
  oauthProvider: null,
  role: 'Học viên',
};

function dung(user: unknown = nguoiThat) {
  const cached = { findById: jest.fn(() => Promise.resolve(user)) };
  const strategy = new JwtStrategy(
    new ConfigService({ jwt: { accessSecret: SECRET } }),
    cached as never,
  );
  return { strategy, cached };
}

describe('JwtStrategy — khoá `loai`', () => {
  it('token THIẾU claim bị 401, và bị chặn TRƯỚC khi tra cache/DB', async () => {
    const { strategy, cached } = dung();
    await expect(
      strategy.validate({
        sub: 9,
        email: 'that@example.com',
        role: 'Học viên',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(cached.findById).not.toHaveBeenCalled();
  });

  it('token mang loai KHÁC "nguoi-dung" cũng 401', async () => {
    const { strategy } = dung();
    for (const loai of ['khach', 'admin', '', 'NGUOI-DUNG']) {
      await expect(strategy.validate({ sub: 9, loai })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }
  });

  it('token có claim + tài khoản thật thì qua, trả user TƯƠI từ DB', async () => {
    const { strategy } = dung();
    await expect(
      strategy.validate({ sub: 9, role: 'cũ', loai: LOAI_NGUOI_DUNG }),
    ).resolves.toEqual({
      sub: 9,
      email: 'that@example.com',
      role: 'Học viên',
    });
  });

  it('token có claim nhưng hàng là KHÁCH cũ thì vẫn 401 (đai thứ hai)', async () => {
    const { strategy } = dung(khachCu);
    await expect(
      strategy.validate({ sub: 7, loai: LOAI_NGUOI_DUNG }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('nối hai đầu bằng JWT thật: token do AuthService ký thì qua; token cũ ký không có `loai` thì bị 401', async () => {
    const jwt = new JwtService({ secret: SECRET });
    const refresh = {
      issue: jest.fn(() => Promise.resolve('r')),
      lifetimeMsFor: jest.fn(() => 1),
    };
    const auth = new AuthService(
      {} as never,
      jwt,
      refresh as never,
      {} as never,
    );
    const { strategy } = dung();

    const { access } = await auth.issueTokens(nguoiThat as never);
    const moi = await jwt.verifyAsync<Record<string, unknown>>(access);
    expect(moi.loai).toBe('nguoi-dung');
    await expect(strategy.validate(moi as never)).resolves.toMatchObject({
      sub: 9,
    });

    // Token đúng khuôn trước 21/12/2026: cùng chữ ký, cùng sub, không có `loai`.
    const cu = await jwt.verifyAsync<Record<string, unknown>>(
      await jwt.signAsync({ sub: 9, email: nguoiThat.email, role: 'Học viên' }),
    );
    await expect(strategy.validate(cu as never)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
