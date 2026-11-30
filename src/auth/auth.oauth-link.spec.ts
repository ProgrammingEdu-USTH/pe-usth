import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

/** Chỉ cần `prisma` và `cachedUsers`: nhánh liên kết không đụng gì khác. */
function setup(sameEmail: Record<string, unknown>) {
  const user = {
    findFirst: jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sameEmail),
    update: jest.fn().mockResolvedValue({ id: 1 }),
    create: jest.fn(),
  };
  const service = Object.create(AuthService.prototype) as AuthService;
  Object.assign(service as object, {
    prisma: { user },
    cachedUsers: { invalidate: jest.fn() },
  });
  return { service, user };
}

const google = {
  provider: 'google',
  providerId: 'g-1',
  email: 'victim@x.com',
  emailVerified: true,
  name: 'V',
};

describe('liên kết đăng nhập Google vào tài khoản trùng email', () => {
  it('không liên kết vào tài khoản chưa xác minh dù mật khẩu rỗng (tài khoản khách)', async () => {
    const { service, user } = setup({
      id: 1,
      password: '',
      isVerified: false,
    });
    await expect(service.validateOAuthLogin(google)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(user.update).not.toHaveBeenCalled();
    expect(user.create).not.toHaveBeenCalled();
  });

  it('vẫn liên kết khi email đã xác minh và không có mật khẩu', async () => {
    const { service, user } = setup({ id: 1, password: '', isVerified: true });
    await service.validateOAuthLogin(google);
    expect(user.update).toHaveBeenCalledTimes(1);
  });
});
