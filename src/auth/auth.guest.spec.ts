import {
  ArgumentsHost,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AllExceptionsFilter } from 'src/common/filters/all-exceptions/all-exceptions.filter';
import { LOAI_NGUOI_DUNG } from 'src/common/security/loai-phien';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// Từ 21/12/2026 KHÔNG còn tài khoản khách (quyết định sản phẩm): ai chưa đăng nhập tài khoản thật đều là khách, và
// khách không được lưu gì vào DB hay cache. Các ca dưới đây giữ ba điều:
//  (1) không còn đường nào TẠO hay NÂNG khách — mọi ca dùng một Prisma mà chạm vào là ném;
//  (2) không còn đường nào CẤP token cho một hàng khách cũ nằm sẵn trong DB (đăng nhập, refresh, OAuth);
//  (3) access token của người thật mang khoá vai trò `loai` — cái JwtStrategy đòi (xem jwt.strategy.spec.ts).

const GIO = 3_600_000;

/** Prisma mà MỌI lần chạm đều là lỗi: chứng minh một đường không ghi/đọc DB nào. */
const prismaCam = new Proxy(
  {},
  {
    get(_t, prop) {
      throw new Error(`chạm vào prisma.${String(prop)}`);
    },
  },
);

const khachCu = {
  id: 7,
  email: 'guest_0f0e0f0e-0000-4000-8000-000000000001@guest.local',
  password: '',
  oauthProvider: null,
  name: 'Khách 0F0E',
  role: 'Học viên',
  questionnaireCompleted: true,
};

const nguoiThat = {
  id: 9,
  email: 'that@example.com',
  password: 'scrypt:khong-quan-trong',
  oauthProvider: null,
  name: 'Người thật',
  role: 'Học viên',
  questionnaireCompleted: true,
};

function dung(prisma: unknown = prismaCam) {
  const jwt = { signAsync: jest.fn(() => Promise.resolve('access-token')) };
  const refresh = {
    issue: jest.fn(() => Promise.resolve('refresh-token')),
    lifetimeMsFor: jest.fn(() => 8 * GIO),
    rotateAndBlacklist: jest.fn(),
    revokeAllForUser: jest.fn(() => Promise.resolve()),
  };
  const cached = { findById: jest.fn(), invalidate: jest.fn() };
  const service = new AuthService(
    prisma as never,
    jwt as never,
    refresh as never,
    cached as never,
  );
  const controller = new AuthController(
    service,
    new ConfigService({}),
    refresh as never,
  );
  return { service, controller, jwt, refresh, cached };
}

describe('POST /auth/guest và /auth/upgrade — đã bỏ', () => {
  it('/auth/guest luôn 403 GUEST_DISABLED và không chạm DB (kể cả GUEST_LOGIN=on)', () => {
    process.env.GUEST_LOGIN = 'on';
    try {
      const { controller } = dung();
      let loi: unknown;
      try {
        controller.guest();
      } catch (e) {
        loi = e;
      }
      expect(loi).toBeInstanceOf(ForbiddenException);
      expect((loi as ForbiddenException).getResponse()).toMatchObject({
        code: 'GUEST_DISABLED',
      });
    } finally {
      delete process.env.GUEST_LOGIN;
    }
  });

  it('/auth/upgrade cũng 403 GUEST_DISABLED, không nâng, không chạm DB', () => {
    const { controller } = dung();
    expect(() => controller.upgrade()).toThrow(ForbiddenException);
    try {
      controller.upgrade();
    } catch (e) {
      expect((e as ForbiddenException).getResponse()).toMatchObject({
        code: 'GUEST_DISABLED',
      });
    }
  });

  it('filter của gateway trả 403 kèm mã máy đọc `GUEST_DISABLED` để frontend rẽ nhánh', () => {
    const json = jest.fn<void, [unknown]>();
    const response = { status: jest.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ requestId: 'r-1' }),
      }),
    } as unknown as ArgumentsHost;
    const { controller } = dung();
    try {
      controller.guest();
    } catch (e) {
      new AllExceptionsFilter().catch(e, host);
    }
    expect(response.status).toHaveBeenCalledWith(403);
    expect(json.mock.calls[0][0]).toMatchObject({
      error: { status: 403, code: 'GUEST_DISABLED' },
    });
  });
});

describe('không cấp token cho hàng khách cũ', () => {
  it('đăng nhập vào hàng khách bằng mật khẩu nào cũng 401', async () => {
    const prisma = {
      user: { findUnique: jest.fn(() => Promise.resolve(khachCu)) },
    };
    const { service, jwt } = dung(prisma);
    for (const doan of ['', '!', 'guest', 'admin']) {
      await expect(
        service.login({ email: khachCu.email, password: doan }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('issueTokens từ chối hàng khách (OAuth, đăng ký… đều đi qua đây): 403, không ký, không ghi refresh', async () => {
    const { service, jwt, refresh } = dung();
    await expect(service.issueTokens(khachCu as never)).rejects.toMatchObject({
      status: 403,
      response: { code: 'GUEST_DISABLED' },
    });
    expect(jwt.signAsync).not.toHaveBeenCalled();
    expect(refresh.issue).not.toHaveBeenCalled();
  });

  it('refresh: hàng khách lọt tới AuthService thì 401 và thu hồi MỌI phiên của nó, không ký access', async () => {
    const { service, jwt, refresh, cached } = dung();
    refresh.rotateAndBlacklist.mockResolvedValue({
      userId: khachCu.id,
      refreshToken: 'moi',
      refreshExpiresInMs: 30 * 24 * GIO,
    });
    cached.findById.mockResolvedValue(khachCu);
    await expect(service.refresh('cu')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(refresh.revokeAllForUser).toHaveBeenCalledWith(khachCu.id);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
});

describe('khoá vai trò `loai` trong access token', () => {
  it('đăng nhập/cấp token cho người thật ký kèm loai = "nguoi-dung"', async () => {
    const { service, jwt } = dung();
    const kq = await service.issueTokens(nguoiThat as never);
    expect(kq.access).toBe('access-token');
    const payload = (jwt.signAsync.mock.calls as unknown as unknown[][])[0][0];
    expect(payload).toMatchObject({
      sub: nguoiThat.id,
      email: nguoiThat.email,
      loai: 'nguoi-dung',
    });
    // Tên claim và giá trị là HỢP ĐỒNG với JwtStrategy: đổi một bên là mọi token bị 401.
    expect(LOAI_NGUOI_DUNG).toBe('nguoi-dung');
  });

  it('refresh cũng ký claim đó — nếu không, người thật vừa refresh xong lại bị 401', async () => {
    const { service, jwt, refresh, cached } = dung();
    refresh.rotateAndBlacklist.mockResolvedValue({
      userId: nguoiThat.id,
      refreshToken: 'moi',
      refreshExpiresInMs: 8 * GIO,
    });
    cached.findById.mockResolvedValue(nguoiThat);
    const kq = await service.refresh('cu');
    expect(kq.refresh).toBe('moi');
    expect(
      (jwt.signAsync.mock.calls as unknown as unknown[][])[0][0],
    ).toMatchObject({ loai: LOAI_NGUOI_DUNG });
  });
});
